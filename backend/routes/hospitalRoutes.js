import express from "express";
import Hospital from "../models/Hospital.js";
import { escapeRegex, isValidObjectId, requireRoles, sanitizeText } from "../utils/security.js";

const router = express.Router();

router.get("/", async (req, res) => {
  try {
    const { city, verifiedOnly } = req.query;
    const filter = { active: true };
    if (verifiedOnly === "true") filter.verified = true;
    if (city) filter.city = { $regex: escapeRegex(city), $options: "i" };

    const hospitals = await Hospital.find(filter).sort({ verified: -1, createdAt: -1 }).limit(100);
    return res.json({ hospitals });
  } catch (e) {
    return res.status(500).json({ message: e.message || "Server error" });
  }
});

router.post("/", requireRoles("USER", "DONOR", "ADMIN"), async (req, res) => {
  try {
    const name = sanitizeText(req.body.name, 140);
    const city = sanitizeText(req.body.city, 80);
    if (!name || !city) {
      return res.status(400).json({ message: "Hospital name and city are required" });
    }

    const hospital = await Hospital.create({
      name,
      registrationNumber: sanitizeText(req.body.registrationNumber, 60),
      email: String(req.body.email || "").toLowerCase().trim(),
      phone: sanitizeText(req.body.phone, 20),
      address: sanitizeText(req.body.address, 250),
      city,
      district: sanitizeText(req.body.district, 80),
      state: sanitizeText(req.body.state, 80),
      pincode: sanitizeText(req.body.pincode, 12),
      bloodBankAvailable: req.body.bloodBankAvailable !== false,
      verified: req.auth.role === "ADMIN",
      verifiedAt: req.auth.role === "ADMIN" ? new Date() : null
    });

    return res.status(201).json({ message: "Hospital saved", hospital });
  } catch (e) {
    return res.status(500).json({ message: e.message || "Server error" });
  }
});

router.patch("/:id/verify", requireRoles("ADMIN"), async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid hospital id" });
    const hospital = await Hospital.findById(req.params.id);
    if (!hospital) return res.status(404).json({ message: "Hospital not found" });

    hospital.verified = req.body.verified !== undefined ? Boolean(req.body.verified) : !hospital.verified;
    hospital.verifiedAt = hospital.verified ? new Date() : null;
    if (hospital.verified && isValidObjectId(req.auth.id)) {
      hospital.verifiedBy = req.auth.id;
    }
    await hospital.save();

    return res.json({ message: "Hospital verification updated", hospital });
  } catch (e) {
    return res.status(500).json({ message: e.message || "Server error" });
  }
});

export default router;
