import express from "express";
import User from "../models/User.js";
import Donor from "../models/Donor.js";
import BloodRequest from "../models/BloodRequest.js";
import DonationHistory from "../models/DonationHistory.js";
import Notification from "../models/Notification.js";
import { rankMatchingDonors, VALID_COMPONENTS } from "../utils/matchingEngine.js";
import { isEmailConfigured, sendEmail } from "../utils/emailService.js";
import {
  isValidBloodGroup,
  isValidObjectId,
  requireAuth,
  requireRoles,
  sanitizeText,
  signDecisionToken,
  verifyAuthToken
} from "../utils/security.js";

function makeMaskId() {
  return "MASK-" + Math.random().toString(16).slice(2, 10).toUpperCase();
}

function makeRequestCode() {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const randPart = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `REQ-${datePart}-${randPart}`;
}

export default function createRequestRouter({ io, getAppUrl }) {
  const router = express.Router();

  async function persistAndEmitNotification({ recipientType, recipientId, requestId, type, title, message, metadata }) {
    const notif = await Notification.create({
      recipientType,
      recipientId,
      requestId: requestId || null,
      type,
      title,
      message,
      metadata: metadata || {}
    });

    if (io) {
      const room =
        recipientType === "DONOR"
          ? `donor:${recipientId}`
          : recipientType === "ADMIN"
            ? "admins"
            : `user:${recipientId}`;
      io.to(room).emit("notification:new", notif);
    }
    return notif;
  }

  router.post("/create", requireRoles("USER", "DONOR", "ADMIN"), async (req, res) => {
    try {
      const donorId = req.body.donorId || null;
      const hospitalName = sanitizeText(req.body.hospitalName, 140);
      const patientName = sanitizeText(req.body.patientName, 120);
      const bloodGroup = String(req.body.bloodGroup || "").toUpperCase().trim();
      const component = VALID_COMPONENTS.includes(String(req.body.component || "").toUpperCase())
        ? String(req.body.component).toUpperCase()
        : "WHOLE_BLOOD";
      const unitsRequired = Math.min(20, Math.max(1, Number.parseInt(req.body.unitsRequired, 10) || 1));
      const hospitalLocation = sanitizeText(req.body.hospitalLocation, 140);
      const city = sanitizeText(req.body.city || hospitalLocation, 80);
      const pincode = sanitizeText(req.body.pincode, 12);
      const urgency = ["CRITICAL", "URGENT", "ROUTINE"].includes(String(req.body.urgency || "").toUpperCase())
        ? String(req.body.urgency).toUpperCase()
        : "URGENT";
      const requiredDate = req.body.requiredDate ? new Date(req.body.requiredDate) : null;
      const contactName = sanitizeText(req.body.contactName, 100);
      const contactPhone = sanitizeText(req.body.contactPhone, 20);
      const notes = sanitizeText(req.body.notes, 500);
      const hospitalId = isValidObjectId(req.body.hospitalId) ? req.body.hospitalId : null;

      if (!hospitalName || !patientName || !bloodGroup) {
        return res.status(400).json({ message: "Hospital name, patient name, and blood group are required" });
      }
      if (!isValidBloodGroup(bloodGroup)) {
        return res.status(400).json({ message: "Invalid blood group" });
      }

      let requester = await User.findById(req.auth.id);
      if (!requester && req.auth.role === "DONOR") {
        // Allow logged-in donors who also request blood for a patient to attach a linked or placeholder User
        const donorAccount = await Donor.findById(req.auth.id);
        if (donorAccount) {
          requester = await User.findOneAndUpdate(
            { email: donorAccount.email },
            { name: donorAccount.name, phone: donorAccount.phone, email: donorAccount.email, verified: true },
            { upsert: true, new: true }
          );
        }
      }
      if (!requester) {
        return res.status(403).json({ message: "Authenticated user account required" });
      }

      let targetDonor = null;
      if (donorId) {
        if (!isValidObjectId(donorId)) return res.status(400).json({ message: "Invalid donor id" });
        targetDonor = await Donor.findById(donorId);
        if (!targetDonor) return res.status(404).json({ message: "Selected donor not found" });
      }

      // Run clinical matching engine for compatible available donors
      const activeDonors = await Donor.find({ active: true }).limit(500);
      const matchResult = rankMatchingDonors(activeDonors, {
        bloodGroup,
        component,
        city,
        pincode,
        location: hospitalLocation || city,
        onlyAvailable: true
      });

      const matchedIds = matchResult.candidates.slice(0, 20).map((d) => d._id);
      if (targetDonor && !matchedIds.some((id) => String(id) === String(targetDonor._id))) {
        matchedIds.unshift(targetDonor._id);
      }

      const request = await BloodRequest.create({
        requestCode: makeRequestCode(),
        userId: requester._id,
        donorId: targetDonor ? targetDonor._id : null,
        matchedDonorIds: matchedIds,
        hospitalId,
        hospitalName,
        hospitalLocation,
        city,
        pincode,
        patientName,
        bloodGroup,
        component,
        unitsRequired,
        urgency,
        requiredDate,
        contactName: contactName || requester.name,
        contactPhone: contactPhone || requester.phone,
        notes,
        status: "PENDING"
      });

      // Persist notifications & emit real-time Socket.IO events to consenting matched donors
      const notifyTargets = targetDonor
        ? [targetDonor]
        : activeDonors.filter(
            (d) =>
              d.notificationConsent !== false &&
              matchedIds.some((id) => String(id) === String(d._id))
          );

      for (const donor of notifyTargets) {
        if (donor.notificationConsent === false) continue;
        await persistAndEmitNotification({
          recipientType: "DONOR",
          recipientId: donor._id,
          requestId: request._id,
          type: "NEW_REQUEST",
          title: `${urgency} ${bloodGroup} Blood Request`,
          message: `${patientName} at ${hospitalName}${city ? ` (${city})` : ""} needs ${unitsRequired} unit(s) of ${bloodGroup} (${component.replace("_", " ")}).`,
          metadata: {
            requestCode: request.requestCode,
            bloodGroup,
            component,
            urgency,
            hospitalName,
            city
          }
        });
      }

      if (io) {
        io.to(`user:${requester._id}`).emit("request:created", request);
        io.to("admins").emit("request:created", request);
      }

      // Send email notification to targeted donor safely when webhook/Brevo is configured
      let emailStatus = "realtime_only";
      const appUrl = getAppUrl();
      if (targetDonor && appUrl && (process.env.MAIL_WEBHOOK_URL || process.env.BREVO_API_KEY || isEmailConfigured())) {
        const token = signDecisionToken({ rid: request._id });
        const acceptUrl = `${appUrl}/donor/decision?token=${token}&action=accept`;
        const rejectUrl = `${appUrl}/donor/decision?token=${token}&action=reject`;

        // Non-blocking email when SMTP isn't an HTTPS relay so request creation never hangs
        const sendPromise = sendEmail({
          to: targetDonor.email,
          subject: `Blood Request (${urgency}) - Action Needed`,
          html: `
            <div style="font-family:Arial;line-height:1.6">
              <h2 style="color:#0b3b82">Blood Donation Request (${request.requestCode})</h2>
              <p><b>Hospital:</b> ${hospitalName}${city ? `, ${city}` : ""}</p>
              <p><b>Patient:</b> ${patientName}</p>
              <p><b>Blood Group Needed:</b> ${bloodGroup} (${component.replace("_", " ")}) • ${unitsRequired} unit(s)</p>
              <p><b>Urgency:</b> ${urgency}</p>
              <div style="margin-top:14px">
                <a href="${acceptUrl}" style="background:#0b3b82;color:#fff;padding:10px 14px;border-radius:10px;text-decoration:none;margin-right:10px">Accept</a>
                <a href="${rejectUrl}" style="background:#a20b2a;color:#fff;padding:10px 14px;border-radius:10px;text-decoration:none">Reject</a>
              </div>
            </div>
          `
        });

        if (process.env.MAIL_WEBHOOK_URL || process.env.BREVO_API_KEY) {
          try {
            await sendPromise;
            emailStatus = "sent";
          } catch (err) {
            console.warn("Request email failed:", err.message);
            emailStatus = "failed";
          }
        } else {
          sendPromise.catch((err) => console.warn("Async request email skipped:", err.message));
        }
      }

      return res.status(201).json({
        message: "Blood request created and matching donors notified in real time",
        requestId: request._id,
        requestCode: request.requestCode,
        matchedCount: notifyTargets.length,
        emailStatus,
        request
      });
    } catch (e) {
      console.error("Request create error:", e.message);
      return res.status(500).json({ message: e.message || "Server error" });
    }
  });

  router.get("/my", requireAuth, async (req, res) => {
    try {
      const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
      const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
      const status = req.query.status ? String(req.query.status).toUpperCase() : "";

      const filter = { userId: req.auth.id };
      if (status && status !== "ALL") filter.status = status;

      const [requests, total] = await Promise.all([
        BloodRequest.find(filter)
          .populate("donorId", "name bloodGroup location city active verified")
          .populate("acceptedByDonors.donorId", "name bloodGroup location city verified")
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit),
        BloodRequest.countDocuments(filter)
      ]);

      return res.json({
        requests,
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }
      });
    } catch (e) {
      return res.status(500).json({ message: e.message || "Server error" });
    }
  });

  router.get("/incoming", requireRoles("DONOR"), async (req, res) => {
    try {
      const donor = await Donor.findById(req.auth.id);
      if (!donor) return res.status(404).json({ message: "Donor not found" });

      const requests = await BloodRequest.find({
        $or: [{ donorId: donor._id }, { matchedDonorIds: donor._id }],
        status: { $in: ["PENDING", "ACCEPTED", "ELIGIBLE", "COMPLETED"] }
      })
        .select("-contactPhone -patientName")
        .sort({ createdAt: -1 })
        .limit(50);

      return res.json({ requests });
    } catch (e) {
      return res.status(500).json({ message: e.message || "Server error" });
    }
  });

  router.get("/:id", requireAuth, async (req, res) => {
    try {
      const { id } = req.params;
      if (!isValidObjectId(id)) {
        return res.status(400).json({ message: "Invalid request id" });
      }

      const request = await BloodRequest.findById(id)
        .populate("donorId", "name bloodGroup location city active updatedAt verified")
        .populate("userId", "name");

      if (!request) return res.status(404).json({ message: "Request not found" });

      const isOwner = String(request.userId?._id) === String(req.auth.id);
      const isAssignedDonor =
        request.donorId && String(request.donorId._id) === String(req.auth.id);
      const isMatchedDonor = (request.matchedDonorIds || []).some(
        (m) => String(m) === String(req.auth.id)
      );
      const isAdmin = req.auth.role === "ADMIN";

      if (!isOwner && !isAssignedDonor && !isMatchedDonor && !isAdmin) {
        return res.status(403).json({ message: "Forbidden" });
      }

      return res.json({ request });
    } catch (e) {
      return res.status(500).json({ message: e.message || "Server error" });
    }
  });

  router.post("/:id/respond", requireRoles("DONOR"), async (req, res) => {
    try {
      const { id } = req.params;
      const action = String(req.body.action || "").toLowerCase();
      if (!isValidObjectId(id)) return res.status(400).json({ message: "Invalid request id" });
      if (!["accept", "reject"].includes(action)) {
        return res.status(400).json({ message: "Action must be accept or reject" });
      }

      const request = await BloodRequest.findById(id);
      if (!request) return res.status(404).json({ message: "Request not found" });

      const donor = await Donor.findById(req.auth.id);
      if (!donor) return res.status(404).json({ message: "Donor not found" });

      if (["CANCELLED", "COMPLETED"].includes(request.status)) {
        return res.status(400).json({ message: `Request is already ${request.status.toLowerCase()}` });
      }

      if (action === "reject") {
        if (request.donorId && String(request.donorId) === String(donor._id)) {
          request.status = "REJECTED";
          request.donorDecisionAt = new Date();
          await request.save();
        }
        await persistAndEmitNotification({
          recipientType: "USER",
          recipientId: request.userId,
          requestId: request._id,
          type: "REQUEST_REJECTED",
          title: "Donor Unavailable",
          message: `Donor ${donor.name} could not fulfill request ${request.requestCode || request._id}.`,
          metadata: { requestId: request._id, donorId: donor._id }
        });
        if (io) {
          io.to(`user:${request.userId}`).emit("request:updated", request);
          io.to("admins").emit("request:updated", request);
        }
        return res.json({ message: "Request declined", status: request.status, request });
      }

      const maskCallId = request.maskCallId || makeMaskId();
      request.donorId = request.donorId || donor._id;
      request.status = "ACCEPTED";
      request.donorDecisionAt = new Date();
      request.maskCallId = maskCallId;
      const alreadyAccepted = (request.acceptedByDonors || []).some(
        (entry) => String(entry.donorId) === String(donor._id)
      );
      if (!alreadyAccepted) {
        request.acceptedByDonors.push({ donorId: donor._id, acceptedAt: new Date(), maskCallId });
      }
      await request.save();

      await persistAndEmitNotification({
        recipientType: "USER",
        recipientId: request.userId,
        requestId: request._id,
        type: "REQUEST_ACCEPTED",
        title: "Donor Accepted Request!",
        message: `${donor.name} (${donor.bloodGroup}) accepted request ${request.requestCode || ""}. Mask Call ID: ${maskCallId}`,
        metadata: { requestId: request._id, donorId: donor._id, maskCallId }
      });

      if (io) {
        io.to(`user:${request.userId}`).emit("request:updated", request);
        io.to(`donor:${donor._id}`).emit("request:updated", request);
        io.to("admins").emit("request:updated", request);
      }

      return res.json({ message: "Request accepted", status: request.status, maskCallId, request });
    } catch (e) {
      return res.status(500).json({ message: e.message || "Server error" });
    }
  });

  router.post("/:id/cancel", requireAuth, async (req, res) => {
    try {
      const { id } = req.params;
      if (!isValidObjectId(id)) return res.status(400).json({ message: "Invalid request id" });

      const request = await BloodRequest.findById(id);
      if (!request) return res.status(404).json({ message: "Request not found" });

      if (String(request.userId) !== String(req.auth.id) && req.auth.role !== "ADMIN") {
        return res.status(403).json({ message: "Forbidden" });
      }
      if (request.status === "COMPLETED") {
        return res.status(400).json({ message: "Completed requests cannot be cancelled" });
      }

      request.status = "CANCELLED";
      request.cancelledAt = new Date();
      request.cancelReason = sanitizeText(req.body.reason, 200);
      await request.save();

      const donorNotifyIds = new Set(
        [
          ...(request.donorId ? [String(request.donorId)] : []),
          ...(request.acceptedByDonors || []).map((a) => String(a.donorId))
        ].filter(Boolean)
      );

      for (const did of donorNotifyIds) {
        await persistAndEmitNotification({
          recipientType: "DONOR",
          recipientId: did,
          requestId: request._id,
          type: "REQUEST_CANCELLED",
          title: "Blood Request Cancelled",
          message: `Request ${request.requestCode || request._id} for ${request.hospitalName} was cancelled.`,
          metadata: { requestId: request._id }
        });
      }

      if (io) {
        io.to(`user:${request.userId}`).emit("request:updated", request);
        io.to("admins").emit("request:updated", request);
      }

      return res.json({ message: "Request cancelled", request });
    } catch (e) {
      return res.status(500).json({ message: e.message || "Server error" });
    }
  });

  router.post("/:id/complete", requireAuth, async (req, res) => {
    try {
      const { id } = req.params;
      if (!isValidObjectId(id)) return res.status(400).json({ message: "Invalid request id" });

      const request = await BloodRequest.findById(id);
      if (!request) return res.status(404).json({ message: "Request not found" });

      if (String(request.userId) !== String(req.auth.id) && req.auth.role !== "ADMIN") {
        return res.status(403).json({ message: "Forbidden" });
      }

      request.status = "COMPLETED";
      request.completedAt = new Date();
      await request.save();

      const completedDonorId =
        request.donorId || (request.acceptedByDonors?.[0]?.donorId ?? null);

      if (completedDonorId) {
        const donor = await Donor.findById(completedDonorId);
        if (donor) {
          await DonationHistory.create({
            donorId: donor._id,
            requestId: request._id,
            hospitalId: request.hospitalId || null,
            hospitalName: request.hospitalName,
            city: request.city,
            bloodGroup: request.bloodGroup,
            component: request.component,
            unitsDonated: request.unitsRequired || 1,
            donatedAt: new Date(),
            notes: `Completed via request ${request.requestCode || request._id}`,
            verifiedByAdmin: req.auth.role === "ADMIN"
          });

          donor.lastDonationDate = new Date();
          donor.totalDonations = (donor.totalDonations || 0) + 1;
          await donor.save();

          await persistAndEmitNotification({
            recipientType: "DONOR",
            recipientId: donor._id,
            requestId: request._id,
            type: "REQUEST_COMPLETED",
            title: "Donation Completed — Thank You!",
            message: `Your donation for ${request.hospitalName} (${request.requestCode || ""}) has been marked completed.`,
            metadata: { requestId: request._id }
          });
        }
      }

      if (io) {
        io.to(`user:${request.userId}`).emit("request:updated", request);
        io.to("admins").emit("request:updated", request);
      }

      return res.json({ message: "Request marked as completed", request });
    } catch (e) {
      return res.status(500).json({ message: e.message || "Server error" });
    }
  });

  // Preserve email link decision endpoints
  router.post("/donor/decision", async (req, res) => {
    try {
      const { token, action } = req.body;
      if (!token || !action) return res.status(400).json({ message: "Missing decision" });

      let decoded;
      try {
        decoded = verifyAuthToken(token);
      } catch {
        return res.status(400).json({ message: "Invalid/expired link" });
      }

      const request = await BloodRequest.findById(decoded.rid).populate("userId").populate("donorId");
      if (!request) return res.status(404).json({ message: "Request not found" });

      if (request.status !== "PENDING") {
        return res.json({ message: "Already responded", status: request.status, requestId: request._id });
      }

      if (action === "reject") {
        request.status = "REJECTED";
        request.donorDecisionAt = new Date();
        await request.save();

        await persistAndEmitNotification({
          recipientType: "USER",
          recipientId: request.userId._id,
          requestId: request._id,
          type: "REQUEST_REJECTED",
          title: "Donor Rejected Request",
          message: `The donor was unavailable for ${request.hospitalName}.`,
          metadata: { requestId: request._id }
        });

        if (process.env.MAIL_WEBHOOK_URL || process.env.BREVO_API_KEY) {
          sendEmail({
            to: request.userId.email,
            subject: "Donor Not Available",
            html: `<p>The donor rejected your request. Please try another donor.</p>`
          }).catch(() => {});
        }

        return res.json({ message: "Rejected", status: request.status, requestId: request._id });
      }

      request.status = "ACCEPTED";
      request.donorDecisionAt = new Date();
      await request.save();

      await persistAndEmitNotification({
        recipientType: "USER",
        recipientId: request.userId._id,
        requestId: request._id,
        type: "REQUEST_ACCEPTED",
        title: "Donor Accepted Request",
        message: `Donor accepted your request at ${request.hospitalName}.`,
        metadata: { requestId: request._id }
      });

      if (io) {
        io.to(`user:${request.userId._id}`).emit("request:updated", request);
      }

      return res.json({ message: "Accepted", status: request.status, requestId: request._id });
    } catch (e) {
      return res.status(500).json({ message: e.message || "Server error" });
    }
  });

  router.post("/donor/eligibility", async (req, res) => {
    try {
      const { token, answers } = req.body;
      if (!token || !answers) return res.status(400).json({ message: "Missing data" });

      let decoded;
      try {
        decoded = verifyAuthToken(token);
      } catch {
        return res.status(400).json({ message: "Invalid/expired link" });
      }

      const request = await BloodRequest.findById(decoded.rid).populate("userId").populate("donorId");
      if (!request) return res.status(404).json({ message: "Request not found" });

      if (request.status !== "ACCEPTED") {
        return res.json({ message: "Already processed", status: request.status, requestId: request._id });
      }

      const allTrue = Object.values(answers).every(Boolean);
      request.eligibilityAnswers = answers;

      if (allTrue) {
        request.status = "ELIGIBLE";
        if (!request.maskCallId) request.maskCallId = makeMaskId();
        await request.save();

        await persistAndEmitNotification({
          recipientType: "USER",
          recipientId: request.userId._id,
          requestId: request._id,
          type: "DONOR_ELIGIBLE",
          title: "Donor Passed Pre-Screening",
          message: `${request.donorId?.name || "Donor"} passed the preliminary checklist. Mask Call ID: ${request.maskCallId}`,
          metadata: { requestId: request._id, maskCallId: request.maskCallId }
        });

        const appUrl = getAppUrl();
        if (appUrl && (process.env.MAIL_WEBHOOK_URL || process.env.BREVO_API_KEY)) {
          const callUrl = `${appUrl}/call/${request._id}`;
          sendEmail({
            to: request.userId.email,
            subject: "Donor Accepted – Call Now",
            html: `
              <h2>Donor Accepted ✅</h2>
              <p><b>Donor:</b> ${request.donorId?.name} (${request.donorId?.bloodGroup})</p>
              <p><b>Mask Call ID:</b> ${request.maskCallId}</p>
              <a href="${callUrl}" style="background:#0b3b82;color:white;padding:10px 14px;border-radius:10px;text-decoration:none">
                Open Call Page
              </a>
              <p style="margin-top:10px;color:#555">Login required.</p>
            `
          }).catch(() => {});
        }

        return res.json({ status: request.status, requestId: request._id, maskCallId: request.maskCallId });
      }

      request.status = "INELIGIBLE";
      await request.save();

      if (process.env.MAIL_WEBHOOK_URL || process.env.BREVO_API_KEY) {
        sendEmail({
          to: request.userId.email,
          subject: "Donor Not Eligible",
          html: `<p>Donor not eligible. Try another donor.</p>`
        }).catch(() => {});
      }

      return res.json({ status: request.status, requestId: request._id });
    } catch (e) {
      return res.status(500).json({ message: e.message || "Server error" });
    }
  });

  return router;
}
