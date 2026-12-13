import express from "express";
import Donor from "../models/Donor.js";
import BloodRequest from "../models/BloodRequest.js";
import { CLINICAL_DISCLAIMER, rankMatchingDonors } from "../utils/matchingEngine.js";
import {
  chatWithAssistant,
  explainDonorRecommendations,
  isGeminiConfigured,
  parseEmergencyRequest,
  parseSmartSearch,
  summarizeAnalytics
} from "../utils/geminiService.js";
import { aiLimiter, escapeRegex, isValidBloodGroup, requireAuth, requireRoles, sanitizeText } from "../utils/security.js";

const router = express.Router();

router.get("/status", (req, res) => {
  res.json({ configured: isGeminiConfigured(), model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite" });
});

router.post("/chat", aiLimiter, async (req, res) => {
  try {
    const message = sanitizeText(req.body.message, 800);
    if (!message) return res.status(400).json({ message: "Message is required" });

    const history = Array.isArray(req.body.history) ? req.body.history : [];
    const result = await chatWithAssistant({ message, history });
    return res.json(result);
  } catch (e) {
    return res.status(e.statusCode || 500).json({ message: e.message || "AI assistant error" });
  }
});

router.post("/parse-request", aiLimiter, requireAuth, async (req, res) => {
  try {
    const text = sanitizeText(req.body.text, 600);
    if (!text) return res.status(400).json({ message: "Request description is required" });

    const extracted = await parseEmergencyRequest(text);
    return res.json({ extracted, disclaimer: CLINICAL_DISCLAIMER });
  } catch (e) {
    return res.status(e.statusCode || 500).json({ message: e.message || "AI request extraction error" });
  }
});

router.post("/smart-search", aiLimiter, async (req, res) => {
  try {
    const queryText = sanitizeText(req.body.query, 400);
    if (!queryText) return res.status(400).json({ message: "Search query is required" });

    const filters = await parseSmartSearch(queryText);

    const dbQuery = {};
    if (filters.activeOnly) dbQuery.active = true;
    if (filters.bloodGroup && filters.bloodGroup !== "ALL") {
      dbQuery.bloodGroup = filters.bloodGroup;
    }
    if (filters.location) {
      const escaped = escapeRegex(filters.location);
      dbQuery.$or = [
        { location: { $regex: escaped, $options: "i" } },
        { city: { $regex: escaped, $options: "i" } },
        { district: { $regex: escaped, $options: "i" } }
      ];
    }

    const donors = await Donor.find(dbQuery)
      .select("-phone -email -address -passwordHash")
      .sort({ verified: -1, updatedAt: -1 })
      .limit(100);

    return res.json({
      filters,
      donors,
      total: donors.length
    });
  } catch (e) {
    return res.status(e.statusCode || 500).json({ message: e.message || "AI smart search error" });
  }
});

router.post("/recommend-donors", aiLimiter, requireAuth, async (req, res) => {
  try {
    const { bloodGroup, component = "WHOLE_BLOOD", city, pincode, location, urgency = "URGENT", coordinates } =
      req.body || {};

    if (!isValidBloodGroup(bloodGroup)) {
      return res.status(400).json({ message: "Valid blood group is required" });
    }

    const activeDonors = await Donor.find({ active: true })
      .select("-phone -email -address -passwordHash")
      .limit(500);

    const matchResult = rankMatchingDonors(activeDonors, {
      bloodGroup,
      component,
      city,
      pincode,
      location,
      coordinates,
      onlyAvailable: true
    });

    if (matchResult.candidates.length === 0) {
      return res.json({
        ...matchResult,
        aiSummary: "No compatible active donors matched the current database search.",
        aiConfigured: isGeminiConfigured()
      });
    }

    let aiSummary = null;
    if (isGeminiConfigured()) {
      const aiRes = await explainDonorRecommendations({
        requestDetails: { bloodGroup, component, urgency, city, hospitalLocation: location },
        candidates: matchResult.candidates,
        compatibleGroups: matchResult.compatibleGroups
      });
      aiSummary = aiRes.explanation;
    }

    return res.json({
      ...matchResult,
      aiSummary,
      aiConfigured: isGeminiConfigured()
    });
  } catch (e) {
    return res.status(e.statusCode || 500).json({ message: e.message || "AI recommendation error" });
  }
});

router.get("/analytics", aiLimiter, requireRoles("ADMIN"), async (req, res) => {
  try {
    const [
      totalDonors,
      activeDonors,
      totalRequests,
      completedRequests,
      pendingRequests,
      bloodGroupDistribution,
      districtDistribution,
      monthlyTrends
    ] = await Promise.all([
      Donor.countDocuments(),
      Donor.countDocuments({ active: true }),
      BloodRequest.countDocuments(),
      BloodRequest.countDocuments({ status: "COMPLETED" }),
      BloodRequest.countDocuments({ status: "PENDING" }),
      Donor.aggregate([
        { $group: { _id: "$bloodGroup", count: { $sum: 1 } } },
        { $sort: { count: -1 } }
      ]),
      Donor.aggregate([
        {
          $group: {
            _id: {
              $cond: [{ $ne: ["$district", ""] }, "$district", "$location"]
            },
            count: { $sum: 1 }
          }
        },
        { $sort: { count: -1 } },
        { $limit: 15 }
      ]),
      BloodRequest.aggregate([
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } },
            requests: { $sum: 1 },
            completed: {
              $sum: { $cond: [{ $eq: ["$status", "COMPLETED"] }, 1, 0] }
            }
          }
        },
        { $sort: { _id: 1 } }
      ])
    ]);

    const stats = {
      totalDonors,
      activeDonors,
      totalRequests,
      completedRequests,
      pendingRequests,
      bloodGroupDistribution: bloodGroupDistribution.map((b) => ({ bloodGroup: b._id, count: b.count })),
      districtDistribution: districtDistribution.map((d) => ({ district: d._id || "Unspecified", count: d.count })),
      monthlyTrends: monthlyTrends.map((m) => ({ month: m._id, requests: m.requests, completed: m.completed }))
    };

    let aiInsights = null;
    if (isGeminiConfigured()) {
      try {
        const aiRes = await summarizeAnalytics(stats);
        aiInsights = aiRes.summary;
      } catch (err) {
        console.warn("AI analytics summary skipped:", err.message);
      }
    }

    return res.json({
      stats,
      aiInsights,
      aiConfigured: isGeminiConfigured()
    });
  } catch (e) {
    return res.status(500).json({ message: e.message || "Analytics error" });
  }
});

export default router;
