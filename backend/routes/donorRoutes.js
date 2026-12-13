import express from "express";
import bcrypt from "bcryptjs";
import Donor from "../models/Donor.js";
import DonationHistory from "../models/DonationHistory.js";
import { rankMatchingDonors } from "../utils/matchingEngine.js";
import {
  authLimiter,
  escapeRegex,
  isValidBloodGroup,
  isValidEmail,
  isValidPhone,
  maskPhone,
  requireRoles,
  sanitizeText,
  signAuthToken
} from "../utils/security.js";

export default function createDonorRouter({ io }) {
  const router = express.Router();

  router.post("/register", authLimiter, async (req, res) => {
    try {
      const name = sanitizeText(req.body.name, 100);
      const bloodGroup = String(req.body.bloodGroup || "").toUpperCase().trim();
      const email = String(req.body.email || "").toLowerCase().trim();
      const phone = sanitizeText(req.body.phone, 20);
      const password = req.body.password ? String(req.body.password) : "";
      const age = req.body.age !== undefined && req.body.age !== "" ? Number(req.body.age) : null;
      const gender = sanitizeText(req.body.gender, 30);
      const city = sanitizeText(req.body.city, 80);
      const district = sanitizeText(req.body.district, 80);
      const state = sanitizeText(req.body.state, 80);
      const pincode = sanitizeText(req.body.pincode, 12);
      const address = sanitizeText(req.body.address, 250);
      const location = sanitizeText(req.body.location || city || district, 120);
      const active = req.body.active !== undefined ? Boolean(req.body.active) : true;
      const notificationConsent =
        req.body.notificationConsent !== undefined ? Boolean(req.body.notificationConsent) : true;

      if (!name || !bloodGroup || !email || !phone || !location) {
        return res.status(400).json({ message: "Name, blood group, email, phone, and location are required" });
      }
      if (!isValidBloodGroup(bloodGroup)) {
        return res.status(400).json({ message: "Invalid blood group" });
      }
      if (!isValidEmail(email)) {
        return res.status(400).json({ message: "Valid email is required" });
      }
      if (!isValidPhone(phone)) {
        return res.status(400).json({ message: "Valid 10-15 digit phone number is required" });
      }
      if (age !== null && (Number.isNaN(age) || age < 18 || age > 65)) {
        return res.status(400).json({ message: "Donor age must be between 18 and 65" });
      }
      if (password && password.length < 6) {
        return res.status(400).json({ message: "Password must be at least 6 characters" });
      }

      const existingByEmail = await Donor.findOne({ email });
      if (existingByEmail) {
        return res.status(409).json({ message: "A donor with this email already exists. Please login." });
      }

      const existingByPhone = await Donor.findOne({ phone });
      if (existingByPhone) {
        return res.status(409).json({ message: "A donor with this phone number already exists." });
      }

      const passwordHash = password ? await bcrypt.hash(password, 10) : null;
      const coords =
        req.body.coordinates &&
        typeof req.body.coordinates.lat === "number" &&
        typeof req.body.coordinates.lng === "number"
          ? { lat: req.body.coordinates.lat, lng: req.body.coordinates.lng }
          : { lat: null, lng: null };

      const donor = await Donor.create({
        name,
        bloodGroup,
        email,
        phone,
        passwordHash,
        age,
        gender: ["Male", "Female", "Other", "Prefer not to say", ""].includes(gender) ? gender : "",
        location,
        city: city || location,
        district,
        state,
        pincode,
        address,
        coordinates: coords,
        active,
        verified: false,
        notificationConsent
      });

      const token = signAuthToken({ id: donor._id, role: "DONOR", email: donor.email });
      return res.status(201).json({
        message: "Donor registered successfully",
        token,
        donor: {
          _id: donor._id,
          name: donor.name,
          bloodGroup: donor.bloodGroup,
          location: donor.location,
          city: donor.city,
          district: donor.district,
          state: donor.state,
          pincode: donor.pincode,
          active: donor.active,
          verified: donor.verified,
          role: "DONOR"
        }
      });
    } catch (e) {
      console.error("Donor register error:", e.message);
      if (e.code === 11000) {
        return res.status(409).json({ message: "Email or phone number is already registered" });
      }
      return res.status(500).json({ message: e.message || "Server error" });
    }
  });

  router.post("/login", authLimiter, async (req, res) => {
    try {
      const email = String(req.body.email || "").toLowerCase().trim();
      const password = String(req.body.password || "");
      if (!email || !password) {
        return res.status(400).json({ message: "Email and password are required" });
      }

      const donor = await Donor.findOne({ email }).select("+passwordHash");
      if (!donor || !donor.passwordHash) {
        return res.status(401).json({ message: "Invalid donor credentials" });
      }

      const ok = await bcrypt.compare(password, donor.passwordHash);
      if (!ok) {
        return res.status(401).json({ message: "Invalid donor credentials" });
      }

      const token = signAuthToken({ id: donor._id, role: "DONOR", email: donor.email });
      return res.json({
        message: "Donor login successful",
        token,
        donor: {
          _id: donor._id,
          id: donor._id,
          name: donor.name,
          email: donor.email,
          bloodGroup: donor.bloodGroup,
          location: donor.location,
          city: donor.city,
          district: donor.district,
          state: donor.state,
          pincode: donor.pincode,
          active: donor.active,
          verified: donor.verified,
          role: "DONOR"
        }
      });
    } catch (e) {
      console.error("Donor login error:", e.message);
      return res.status(500).json({ message: e.message || "Server error" });
    }
  });

  router.get("/me", requireRoles("DONOR"), async (req, res) => {
    try {
      const donor = await Donor.findById(req.auth.id);
      if (!donor) return res.status(404).json({ message: "Donor not found" });

      const history = await DonationHistory.find({ donorId: donor._id })
        .sort({ donatedAt: -1 })
        .limit(50);

      return res.json({
        donor: {
          ...donor.toObject(),
          maskedPhone: maskPhone(donor.phone)
        },
        donationHistory: history
      });
    } catch (e) {
      return res.status(500).json({ message: e.message || "Server error" });
    }
  });

  router.patch("/me", requireRoles("DONOR"), async (req, res) => {
    try {
      const donor = await Donor.findById(req.auth.id);
      if (!donor) return res.status(404).json({ message: "Donor not found" });

      const updatable = ["name", "phone", "location", "city", "district", "state", "pincode", "address", "gender"];
      for (const field of updatable) {
        if (req.body[field] !== undefined) {
          const val = sanitizeText(req.body[field], field === "address" ? 250 : 120);
          if (field === "phone" && !isValidPhone(val)) {
            return res.status(400).json({ message: "Valid phone number required" });
          }
          donor[field] = val;
        }
      }

      if (req.body.bloodGroup !== undefined) {
        const bg = String(req.body.bloodGroup).toUpperCase().trim();
        if (!isValidBloodGroup(bg)) return res.status(400).json({ message: "Invalid blood group" });
        donor.bloodGroup = bg;
      }
      if (req.body.age !== undefined && req.body.age !== "") {
        const age = Number(req.body.age);
        if (Number.isNaN(age) || age < 18 || age > 65) {
          return res.status(400).json({ message: "Age must be between 18 and 65" });
        }
        donor.age = age;
      }
      if (req.body.active !== undefined) donor.active = Boolean(req.body.active);
      if (req.body.notificationConsent !== undefined) {
        donor.notificationConsent = Boolean(req.body.notificationConsent);
      }
      if (req.body.lastDonationDate !== undefined) {
        donor.lastDonationDate = req.body.lastDonationDate ? new Date(req.body.lastDonationDate) : null;
      }

      await donor.save();

      if (io) {
        io.emit("donor:availability", {
          donorId: donor._id,
          active: donor.active,
          bloodGroup: donor.bloodGroup,
          city: donor.city || donor.location
        });
      }

      return res.json({ message: "Profile updated", donor });
    } catch (e) {
      if (e.code === 11000) {
        return res.status(409).json({ message: "Phone number already in use" });
      }
      return res.status(500).json({ message: e.message || "Server error" });
    }
  });

  router.patch("/me/availability", requireRoles("DONOR"), async (req, res) => {
    try {
      const donor = await Donor.findById(req.auth.id);
      if (!donor) return res.status(404).json({ message: "Donor not found" });

      donor.active = req.body.active !== undefined ? Boolean(req.body.active) : !donor.active;
      await donor.save();

      if (io) {
        io.emit("donor:availability", {
          donorId: donor._id,
          active: donor.active,
          bloodGroup: donor.bloodGroup,
          city: donor.city || donor.location
        });
      }

      return res.json({ message: "Availability updated", active: donor.active });
    } catch (e) {
      return res.status(500).json({ message: e.message || "Server error" });
    }
  });

  router.get("/search", async (req, res) => {
    try {
      const { bloodGroup, location, city, district, pincode, availableOnly, page = 1, limit = 50 } = req.query;
      const query = {};

      if (availableOnly !== "false") {
        query.active = true;
      }
      if (bloodGroup && String(bloodGroup).toUpperCase() !== "ALL") {
        const bg = String(bloodGroup).toUpperCase().trim();
        if (!isValidBloodGroup(bg)) {
          return res.status(400).json({ message: "Invalid blood group filter" });
        }
        query.bloodGroup = bg;
      }

      const locFilter = location || city;
      if (locFilter) {
        const escaped = escapeRegex(locFilter);
        if (escaped) {
          query.$or = [
            { location: { $regex: escaped, $options: "i" } },
            { city: { $regex: escaped, $options: "i" } },
            { district: { $regex: escaped, $options: "i" } },
            { pincode: { $regex: escaped, $options: "i" } }
          ];
        }
      }
      if (district) {
        query.district = { $regex: escapeRegex(district), $options: "i" };
      }
      if (pincode) {
        query.pincode = { $regex: escapeRegex(pincode), $options: "i" };
      }

      const pageNum = Math.max(1, Number.parseInt(page, 10) || 1);
      const limitNum = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 50));

      const [donors, total] = await Promise.all([
        Donor.find(query)
          .select("-phone -email -address -passwordHash")
          .sort({ verified: -1, updatedAt: -1 })
          .skip((pageNum - 1) * limitNum)
          .limit(limitNum),
        Donor.countDocuments(query)
      ]);

      return res.json({
        donors,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total,
          totalPages: Math.ceil(total / limitNum)
        }
      });
    } catch (e) {
      return res.status(500).json({ message: e.message || "Failed to fetch donors" });
    }
  });

  router.post("/match", async (req, res) => {
    try {
      const { bloodGroup, component = "WHOLE_BLOOD", city, pincode, location, coordinates, maxDistanceKm } =
        req.body || {};

      if (!isValidBloodGroup(bloodGroup)) {
        return res.status(400).json({ message: "Valid blood group required" });
      }

      const allActive = await Donor.find({ active: true }).select("-phone -email -address -passwordHash").limit(500);
      const result = rankMatchingDonors(allActive, {
        bloodGroup,
        component,
        city,
        pincode,
        location,
        coordinates,
        maxDistanceKm,
        onlyAvailable: true
      });

      return res.json(result);
    } catch (e) {
      return res.status(500).json({ message: e.message || "Matching failed" });
    }
  });

  return router;
}
