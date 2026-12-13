import express from "express";
import bcrypt from "bcryptjs";
import User from "../models/User.js";
import Donor from "../models/Donor.js";
import { isEmailConfigured, sendEmail } from "../utils/emailService.js";
import {
  authLimiter,
  isValidEmail,
  isValidPhone,
  requireAuth,
  sanitizeText,
  signAuthToken
} from "../utils/security.js";

const router = express.Router();

function genOtp() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

router.post("/register", authLimiter, async (req, res) => {
  try {
    const name = sanitizeText(req.body.name, 100);
    const phone = sanitizeText(req.body.phone, 20);
    const email = String(req.body.email || "").toLowerCase().trim();
    const password = req.body.password ? String(req.body.password) : "";
    const city = sanitizeText(req.body.city, 80);
    const pincode = sanitizeText(req.body.pincode, 12);

    if (!name || !phone || !email) {
      return res.status(400).json({ message: "Name, phone, and email are required" });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ message: "Valid email address is required" });
    }
    if (!isValidPhone(phone)) {
      return res.status(400).json({ message: "Valid 10-15 digit phone number is required" });
    }
    if (password && password.length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters" });
    }

    const existing = await User.findOne({ email });
    if (existing && existing.verified) {
      return res.status(409).json({ message: "User already exists. Please login." });
    }

    // Password-based real-time registration works immediately without blocking on SMTP
    if (password) {
      const passwordHash = await bcrypt.hash(password, 10);
      const user = await User.findOneAndUpdate(
        { email },
        {
          name,
          phone,
          email,
          passwordHash,
          role: "USER",
          verified: true,
          city,
          pincode,
          otpHash: null,
          otpExpiresAt: null,
          otpAttempts: 0,
          otpLockedUntil: null,
          lastLoginAt: new Date()
        },
        { upsert: true, new: true }
      );

      // Send optional welcome email asynchronously without blocking response
      if (process.env.MAIL_WEBHOOK_URL || process.env.BREVO_API_KEY) {
        sendEmail({
          to: user.email,
          subject: "Welcome to BloodDhaana",
          html: `<div style="font-family:Arial;line-height:1.6"><h2 style="color:#b10d2f">Welcome to BloodDhaana</h2><p>Hi ${name}, your account is active and ready to coordinate blood donations.</p></div>`
        }).catch((err) => console.warn("Welcome email skipped:", err.message));
      }

      const token = signAuthToken({ id: user._id, role: user.role, email: user.email });
      return res.status(201).json({
        message: "Account registered successfully",
        requiresOtp: false,
        token,
        user: { id: user._id, name: user.name, email: user.email, role: user.role, city: user.city }
      });
    }

    // Legacy OTP registration flow
    if (!isEmailConfigured()) {
      return res.status(400).json({
        message: "Please provide a password to register, as email OTP delivery is not configured on this server."
      });
    }

    const otp = genOtp();
    const otpHash = await bcrypt.hash(otp, 10);
    const otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);

    const user = await User.findOneAndUpdate(
      { email },
      {
        name,
        phone,
        email,
        otpHash,
        otpExpiresAt,
        otpAttempts: 0,
        otpLockedUntil: null,
        verified: false,
        city,
        pincode
      },
      { upsert: true, new: true }
    );

    await sendEmail({
      to: user.email,
      subject: "BloodDhaana OTP Verification",
      html: `
        <div style="font-family:Arial;line-height:1.6">
          <h2 style="color:#a20b2a">Verify your account</h2>
          <p>Your OTP is:</p>
          <div style="font-size:28px;font-weight:700;letter-spacing:4px">${otp}</div>
          <p style="color:#555">Valid for 10 minutes.</p>
        </div>
      `
    });

    return res.json({ message: "OTP sent", requiresOtp: true, email: user.email });
  } catch (e) {
    console.error("Register error:", e.message);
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

    const user = await User.findOne({ email }).select("+passwordHash");
    if (user && user.passwordHash) {
      const match = await bcrypt.compare(password, user.passwordHash);
      if (!match) {
        return res.status(401).json({ message: "Invalid email or password" });
      }
      user.verified = true;
      user.lastLoginAt = new Date();
      await user.save();

      const token = signAuthToken({ id: user._id, role: user.role || "USER", email: user.email });
      return res.json({
        message: "Login successful",
        token,
        user: { id: user._id, name: user.name, email: user.email, role: user.role || "USER", city: user.city }
      });
    }

    // Also allow donor accounts to log in cleanly via unified login if they registered as Donor
    const donor = await Donor.findOne({ email }).select("+passwordHash");
    if (donor && donor.passwordHash) {
      const match = await bcrypt.compare(password, donor.passwordHash);
      if (!match) {
        return res.status(401).json({ message: "Invalid email or password" });
      }
      const token = signAuthToken({ id: donor._id, role: "DONOR", email: donor.email });
      return res.json({
        message: "Donor login successful",
        token,
        user: {
          id: donor._id,
          name: donor.name,
          email: donor.email,
          role: "DONOR",
          bloodGroup: donor.bloodGroup,
          city: donor.city || donor.location
        }
      });
    }

    return res.status(401).json({ message: "Invalid email or password (or use OTP login if no password was set)" });
  } catch (e) {
    console.error("Login error:", e.message);
    return res.status(500).json({ message: e.message || "Server error" });
  }
});

router.post("/login-otp", authLimiter, async (req, res) => {
  try {
    const email = String(req.body.email || "").toLowerCase().trim();
    if (!email || !isValidEmail(email)) {
      return res.status(400).json({ message: "Valid email required" });
    }

    const user = await User.findOne({ email }).select("+otpLockedUntil");
    if (!user || !user.verified) {
      return res.status(404).json({ message: "User not found. Please register first." });
    }

    if (user.otpLockedUntil && user.otpLockedUntil > new Date()) {
      return res.status(429).json({ message: "Too many OTP attempts. Please try again in 15 minutes." });
    }

    const otp = genOtp();
    const otpHash = await bcrypt.hash(otp, 10);
    const otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);

    user.otpHash = otpHash;
    user.otpExpiresAt = otpExpiresAt;
    user.otpAttempts = 0;
    await user.save();

    await sendEmail({
      to: user.email,
      subject: "BloodDhaana Login OTP",
      html: `
        <div style="font-family:Arial;line-height:1.6">
          <h2 style="color:#0b3b82">Login OTP</h2>
          <p>Your OTP is:</p>
          <div style="font-size:28px;font-weight:700;letter-spacing:4px">${otp}</div>
          <p style="color:#555">Valid for 10 minutes.</p>
        </div>
      `
    });

    return res.json({ message: "OTP sent", email: user.email, name: user.name });
  } catch (e) {
    console.error("Login OTP error:", e.message);
    return res.status(500).json({ message: e.message || "Server error" });
  }
});

router.post("/verify-otp", authLimiter, async (req, res) => {
  try {
    const email = String(req.body.email || "").toLowerCase().trim();
    const otp = String(req.body.otp || "").trim();
    if (!email || !otp) return res.status(400).json({ message: "Email and OTP required" });

    const user = await User.findOne({ email }).select("+otpHash +otpExpiresAt +otpAttempts +otpLockedUntil");
    if (!user) return res.status(404).json({ message: "User not found" });

    if (user.otpLockedUntil && user.otpLockedUntil > new Date()) {
      return res.status(429).json({ message: "Account temporarily locked due to failed OTP attempts. Try again later." });
    }

    if (!user.otpHash || !user.otpExpiresAt || user.otpExpiresAt < new Date()) {
      return res.status(400).json({ message: "OTP expired. Please resend." });
    }

    const ok = await bcrypt.compare(otp, user.otpHash);
    if (!ok) {
      const attempts = (user.otpAttempts || 0) + 1;
      user.otpAttempts = attempts;
      if (attempts >= 5) {
        user.otpLockedUntil = new Date(Date.now() + 15 * 60 * 1000);
        user.otpHash = null;
        user.otpExpiresAt = null;
      }
      await user.save();
      return res.status(400).json({
        message: attempts >= 5 ? "Too many invalid attempts. Locked for 15 minutes." : "Invalid OTP"
      });
    }

    user.verified = true;
    user.otpHash = null;
    user.otpExpiresAt = null;
    user.otpAttempts = 0;
    user.otpLockedUntil = null;
    user.lastLoginAt = new Date();
    await user.save();

    const token = signAuthToken({ id: user._id, role: user.role || "USER", email: user.email });
    return res.json({
      message: "Verified",
      token,
      user: { id: user._id, name: user.name, email: user.email, role: user.role || "USER", city: user.city }
    });
  } catch (e) {
    console.error("Verify OTP error:", e.message);
    return res.status(500).json({ message: e.message || "Server error" });
  }
});

router.get("/me", requireAuth, async (req, res) => {
  try {
    if (req.auth.role === "DONOR") {
      const donor = await Donor.findById(req.auth.id);
      if (!donor) return res.status(404).json({ message: "Donor not found" });
      return res.json({ role: "DONOR", profile: donor });
    }
    const user = await User.findById(req.auth.id);
    if (!user) return res.status(404).json({ message: "User not found" });
    return res.json({ role: user.role || "USER", profile: user });
  } catch (e) {
    return res.status(500).json({ message: e.message || "Server error" });
  }
});

export default router;
