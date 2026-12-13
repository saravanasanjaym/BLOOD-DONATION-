import express from "express";
import bcrypt from "bcryptjs";
import Admin from "../models/Admin.js";
import User from "../models/User.js";
import Donor from "../models/Donor.js";
import BloodRequest from "../models/BloodRequest.js";
import Hospital from "../models/Hospital.js";
import DonationHistory from "../models/DonationHistory.js";
import {
  authLimiter,
  isValidEmail,
  isValidObjectId,
  requireRoles,
  sanitizeText,
  signAuthToken
} from "../utils/security.js";

const router = express.Router();

router.post("/login", authLimiter, async (req, res) => {
  try {
    const adminKey = String(req.body.adminKey || "").trim();
    const email = String(req.body.email || "").toLowerCase().trim();
    const password = String(req.body.password || "");

    if (adminKey) {
      if (!process.env.ADMIN_KEY || adminKey !== process.env.ADMIN_KEY) {
        return res.status(403).json({ message: "Invalid admin key" });
      }
      const token = signAuthToken({ id: "env-admin", role: "ADMIN", email: "admin@blooddhaana.local" }, "12h");
      return res.json({
        message: "Admin authenticated",
        token,
        admin: { name: "System Admin", role: "ADMIN" }
      });
    }

    if (!email || !password) {
      return res.status(400).json({ message: "Admin key or email + password required" });
    }

    const admin = await Admin.findOne({ email, active: true }).select("+passwordHash");
    if (!admin) return res.status(403).json({ message: "Invalid admin credentials" });

    const ok = await bcrypt.compare(password, admin.passwordHash);
    if (!ok) return res.status(403).json({ message: "Invalid admin credentials" });

    admin.lastLoginAt = new Date();
    await admin.save();

    const token = signAuthToken({ id: admin._id, role: "ADMIN", email: admin.email }, "12h");
    return res.json({
      message: "Admin authenticated",
      token,
      admin: { id: admin._id, name: admin.name, email: admin.email, role: "ADMIN" }
    });
  } catch (e) {
    return res.status(500).json({ message: e.message || "Server error" });
  }
});

router.post("/register", requireRoles("ADMIN"), async (req, res) => {
  try {
    const name = sanitizeText(req.body.name, 100);
    const email = String(req.body.email || "").toLowerCase().trim();
    const password = String(req.body.password || "");
    if (!name || !isValidEmail(email) || password.length < 8) {
      return res.status(400).json({ message: "Valid name, email, and 8+ char password required" });
    }
    const existing = await Admin.findOne({ email });
    if (existing) return res.status(409).json({ message: "Admin email already exists" });

    const passwordHash = await bcrypt.hash(password, 10);
    const admin = await Admin.create({ name, email, passwordHash });
    return res.status(201).json({
      message: "Admin created",
      admin: { id: admin._id, name: admin.name, email: admin.email, role: admin.role }
    });
  } catch (e) {
    return res.status(500).json({ message: e.message || "Server error" });
  }
});

router.get("/summary", requireRoles("ADMIN"), async (req, res) => {
  try {
    const [users, donors, requests, hospitals, donations, lockedUsers] = await Promise.all([
      User.find().sort({ createdAt: -1 }).limit(200),
      Donor.find().select("-phone -email -address -passwordHash").sort({ createdAt: -1 }).limit(200),
      BloodRequest.find()
        .sort({ createdAt: -1 })
        .limit(200)
        .populate("userId", "name email")
        .populate("donorId", "name bloodGroup city location"),
      Hospital.find().sort({ createdAt: -1 }).limit(200),
      DonationHistory.find().sort({ donatedAt: -1 }).limit(100),
      User.find({ otpLockedUntil: { $gt: new Date() } }).select("name email otpLockedUntil")
    ]);

    const metrics = {
      totalUsers: await User.countDocuments(),
      totalDonors: await Donor.countDocuments(),
      activeDonors: await Donor.countDocuments({ active: true }),
      totalRequests: await BloodRequest.countDocuments(),
      activeRequests: await BloodRequest.countDocuments({ status: { $in: ["PENDING", "ACCEPTED", "ELIGIBLE"] } }),
      completedRequests: await BloodRequest.countDocuments({ status: "COMPLETED" }),
      totalHospitals: await Hospital.countDocuments(),
      verifiedHospitals: await Hospital.countDocuments({ verified: true }),
      totalDonationsRecorded: donations.length
    };

    const suspiciousActivity = [];
    for (const lu of lockedUsers) {
      suspiciousActivity.push({
        type: "OTP_LOCKOUT",
        severity: "MEDIUM",
        message: `Account ${lu.email} locked until ${new Date(lu.otpLockedUntil).toLocaleString()} due to failed OTP attempts`
      });
    }

    // Detect unverified hospitals with active requests
    const unverifiedHospitals = hospitals.filter((h) => !h.verified);
    if (unverifiedHospitals.length > 0) {
      suspiciousActivity.push({
        type: "UNVERIFIED_HOSPITALS",
        severity: "LOW",
        message: `${unverifiedHospitals.length} hospital(s) awaiting admin verification`
      });
    }

    return res.json({ users, donors, requests, hospitals, donations, metrics, suspiciousActivity });
  } catch (e) {
    return res.status(500).json({ message: e.message || "Server error" });
  }
});

router.patch("/donors/:id", requireRoles("ADMIN"), async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid donor id" });
    const donor = await Donor.findById(req.params.id);
    if (!donor) return res.status(404).json({ message: "Donor not found" });

    if (req.body.verified !== undefined) donor.verified = Boolean(req.body.verified);
    if (req.body.active !== undefined) donor.active = Boolean(req.body.active);
    await donor.save();

    return res.json({ message: "Donor updated", donor });
  } catch (e) {
    return res.status(500).json({ message: e.message || "Server error" });
  }
});

router.patch("/requests/:id", requireRoles("ADMIN"), async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid request id" });
    const request = await BloodRequest.findById(req.params.id);
    if (!request) return res.status(404).json({ message: "Request not found" });

    const allowed = ["PENDING", "ACCEPTED", "REJECTED", "ELIGIBLE", "INELIGIBLE", "CANCELLED", "COMPLETED"];
    const nextStatus = String(req.body.status || "").toUpperCase();
    if (!allowed.includes(nextStatus)) return res.status(400).json({ message: "Invalid status" });

    request.status = nextStatus;
    if (nextStatus === "COMPLETED") request.completedAt = new Date();
    if (nextStatus === "CANCELLED") request.cancelledAt = new Date();
    await request.save();

    return res.json({ message: "Request updated", request });
  } catch (e) {
    return res.status(500).json({ message: e.message || "Server error" });
  }
});

export default router;
