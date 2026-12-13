import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import mongoose from "mongoose";
import nodemailer from "nodemailer";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

import User from "./models/User.js";
import Donor from "./models/Donor.js";
import Request from "./models/Request.js";

dotenv.config();

const app = express();

const normalizeOrigin = (url) => String(url || "").trim().replace(/\/+$/, "");

const allowedOrigins = new Set(
  [
    process.env.FRONTEND_URL,
    process.env.APP_URL,
    ...(process.env.CORS_ORIGINS ? process.env.CORS_ORIGINS.split(",") : []),
    ...(process.env.NODE_ENV !== "production" ? ["http://localhost:3000"] : [])
  ]
    .map(normalizeOrigin)
    .filter(Boolean)
);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      if (allowedOrigins.has(normalizeOrigin(origin))) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true
  })
);
app.use(express.json());

function getAppUrl() {
  return normalizeOrigin(
    process.env.APP_URL ||
      process.env.FRONTEND_URL ||
      (process.env.NODE_ENV !== "production" ? "http://localhost:3000" : "")
  );
}

async function connectDB() {
  const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI;
  if (!mongoUri) {
    throw new Error("MONGODB_URI environment variable is required");
  }
  mongoose.connection.on("error", (err) => {
    console.error("MongoDB connection error:", err.message);
  });
  await mongoose.connect(mongoUri, {
    serverSelectionTimeoutMS: 10000
  });
}

async function sendEmail({ to, subject, html }) {
  const from = process.env.MAIL_FROM || (process.env.MAIL_USER ? `"BloodDhaana" <${process.env.MAIL_USER}>` : "");

  if (process.env.MAIL_WEBHOOK_URL) {
    const res = await fetch(process.env.MAIL_WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        to,
        subject,
        html,
        from,
        secret: process.env.MAIL_WEBHOOK_SECRET || ""
      }),
      signal: AbortSignal.timeout(15000)
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`Email webhook failed (${res.status}): ${text || "unknown error"}`);
    }
    const data = await res.json().catch(() => ({ ok: true }));
    if (data && data.ok === false) {
      throw new Error(data.error || "Email webhook returned failure");
    }
    return;
  }

  if (process.env.BREVO_API_KEY) {
    const senderEmail = process.env.MAIL_USER;
    if (!senderEmail) {
      throw new Error("MAIL_USER environment variable is required with BREVO_API_KEY");
    }
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-key": process.env.BREVO_API_KEY
      },
      body: JSON.stringify({
        sender: { name: "BloodDhaana", email: senderEmail },
        to: [{ email: to }],
        subject,
        htmlContent: html
      }),
      signal: AbortSignal.timeout(15000)
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`Brevo email failed (${res.status}): ${text || "unknown error"}`);
    }
    return;
  }

  if (!process.env.MAIL_USER || !process.env.MAIL_PASS) {
    throw new Error("MAIL_USER and MAIL_PASS (or MAIL_WEBHOOK_URL / BREVO_API_KEY) are required");
  }

  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: { user: process.env.MAIL_USER, pass: process.env.MAIL_PASS },
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 10000
  });

  await transporter.sendMail({ from, to, subject, html });
}

function genOtp() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function makeMaskId() {
  return "MASK-" + Math.random().toString(16).slice(2, 10).toUpperCase();
}

function getJwtSecret() {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET environment variable is required");
  }
  return process.env.JWT_SECRET;
}

function signToken(payload, expiresIn = "7d") {
  return jwt.sign(payload, getJwtSecret(), { expiresIn });
}

function signDecisionToken(payload, expiresIn = "2d") {
  return jwt.sign(payload, getJwtSecret(), { expiresIn });
}

function verifyToken(token) {
  return jwt.verify(token, getJwtSecret());
}

function requireUser(req, res, next) {
  const auth = req.headers.authorization || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : null;
  if (!token) return res.status(401).json({ message: "Missing token" });
  try {
    req.user = jwt.verify(token, getJwtSecret());
    next();
  } catch {
    res.status(401).json({ message: "Invalid token" });
  }
}

function requireAdmin(req, res, next) {
  const key = req.headers["x-admin-key"];
  if (!process.env.ADMIN_KEY || !key || key !== process.env.ADMIN_KEY) {
    return res.status(403).json({ message: "Admin denied" });
  }
  next();
}

app.get("/", (req, res) => res.json({ ok: true }));
app.get("/api/health", (req, res) =>
  res.json({ ok: true, dbConnected: mongoose.connection.readyState === 1 })
);

app.post("/api/auth/register", async (req, res) => {
  try {
    const { name, phone, email } = req.body;
    if (!name || !phone || !email) return res.status(400).json({ message: "All fields required" });

    const lowerEmail = String(email).toLowerCase().trim();
    const existing = await User.findOne({ email: lowerEmail });

    if (existing && existing.verified) {
      return res.status(409).json({ message: "User already exists. Please login." });
    }

    const otp = genOtp();
    const otpHash = await bcrypt.hash(otp, 10);
    const otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);

    const user = await User.findOneAndUpdate(
      { email: lowerEmail },
      { name, phone, email: lowerEmail, otpHash, otpExpiresAt, verified: false },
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

    res.json({ message: "OTP sent", email: user.email });
  } catch (e) {
    console.error("Register error:", e.message);
    res.status(500).json({ message: e.message || "Server error" });
  }
});

app.post("/api/auth/login-otp", async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ message: "Email required" });

    const lowerEmail = String(email).toLowerCase().trim();
    const user = await User.findOne({ email: lowerEmail });

    if (!user || !user.verified) {
      return res.status(404).json({ message: "User not found. Please register first." });
    }

    const otp = genOtp();
    const otpHash = await bcrypt.hash(otp, 10);
    const otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);

    user.otpHash = otpHash;
    user.otpExpiresAt = otpExpiresAt;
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

    res.json({ message: "OTP sent", email: user.email , name : user.name});
  } catch (e) {
    console.error("Login OTP error:", e.message);
    res.status(500).json({ message: e.message || "Server error" });
  }
});

app.post("/api/auth/verify-otp", async (req, res) => {
  try {
    const { email, otp } = req.body;
    if (!email || !otp) return res.status(400).json({ message: "Email and OTP required" });

    const lowerEmail = String(email).toLowerCase().trim();
    const user = await User.findOne({ email: lowerEmail });
    if (!user) return res.status(404).json({ message: "User not found" });

    if (!user.otpHash || !user.otpExpiresAt || user.otpExpiresAt < new Date()) {
      return res.status(400).json({ message: "OTP expired. Please resend." });
    }

    const ok = await bcrypt.compare(String(otp), user.otpHash);
    if (!ok) return res.status(400).json({ message: "Invalid OTP" });

    user.verified = true;
    user.otpHash = null;
    user.otpExpiresAt = null;
    await user.save();

    const token = signToken({ id: user._id, role: "USER", email: user.email });

    res.json({
      message: "Verified",
      token,
      user: { id: user._id, name: user.name, email: user.email }
    });
  } catch (e) {
    res.status(500).json({ message: e.message || "Server error" });
  }
});

app.post("/api/donors/register", async (req, res) => {
  try {
    const { name, bloodGroup, email, phone, location } = req.body;
    if (!name || !bloodGroup || !email || !phone || !location)
      return res.status(400).json({ message: "All fields required" });

    const donor = await Donor.findOneAndUpdate(
      { email: String(email).toLowerCase() },
      {
        name,
        bloodGroup: String(bloodGroup).toUpperCase(),
        email: String(email).toLowerCase(),
        phone,
        location,
        active: true
      },
      { upsert: true, new: true }
    );

    res.json({ message: "Donor registered", donor });
  } catch (e) {
    res.status(500).json({ message: e.message || "Server error" });
  }
});

app.get("/api/donors/search", async (req, res) => {
  try {
    const { bloodGroup, location } = req.query;
    let query = { active: true };

    if (bloodGroup && bloodGroup !== "ALL") query.bloodGroup = String(bloodGroup).toUpperCase();
    if (location) {
      const escapedLocation = String(location).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      if (escapedLocation) query.location = { $regex: escapedLocation, $options: "i" };
    }

    const donors = await Donor.find(query).select("-phone -email").sort({ updatedAt: -1 });
    res.json({ donors });
  } catch (e) {
    res.status(500).json({ message: e.message || "Failed to fetch donors" });
  }
});

app.post("/api/requests/create", requireUser, async (req, res) => {
  try {
    const { donorId, hospitalName, patientName, bloodGroup } = req.body;
    if (!donorId || !hospitalName || !patientName || !bloodGroup)
      return res.status(400).json({ message: "Missing fields" });

    const user = await User.findById(req.user.id);
    if (!user || !user.verified) return res.status(403).json({ message: "User not verified" });

    const donor = await Donor.findById(donorId);
    if (!donor) return res.status(404).json({ message: "Donor not found" });

    const appUrl = getAppUrl();
    if (!appUrl) return res.status(500).json({ message: "APP_URL environment variable is not configured" });

    const request = await Request.create({
      userId: user._id,
      donorId: donor._id,
      hospitalName,
      patientName,
      bloodGroup: String(bloodGroup).toUpperCase(),
      status: "PENDING"
    });

    const token = signDecisionToken({ rid: request._id });
    const acceptUrl = `${appUrl}/donor/decision?token=${token}&action=accept`;
    const rejectUrl = `${appUrl}/donor/decision?token=${token}&action=reject`;

    await sendEmail({
      to: donor.email,
      subject: "Blood Request - Action Needed",
      html: `
        <div style="font-family:Arial;line-height:1.6">
          <h2 style="color:#0b3b82">Blood Donation Request</h2>
          <p><b>Hospital:</b> ${hospitalName}</p>
          <p><b>Patient:</b> ${patientName}</p>
          <p><b>Blood Group Needed:</b> ${String(bloodGroup).toUpperCase()}</p>
          <div style="margin-top:14px">
            <a href="${acceptUrl}" style="background:#0b3b82;color:#fff;padding:10px 14px;border-radius:10px;text-decoration:none;margin-right:10px">Accept</a>
            <a href="${rejectUrl}" style="background:#a20b2a;color:#fff;padding:10px 14px;border-radius:10px;text-decoration:none">Reject</a>
          </div>
        </div>
      `
    });

    res.json({ message: "Request sent", requestId: request._id });
  } catch (e) {
    console.error("Request create error:", e.message);
    res.status(500).json({ message: e.message || "Server error" });
  }
});

app.get("/api/requests/:id", requireUser, async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid request id" });
    }

    const request = await Request.findById(id)
      .populate("donorId", "name bloodGroup location active updatedAt")
      .populate("userId", "name");

    if (!request) return res.status(404).json({ message: "Request not found" });

    if (String(request.userId?._id) !== String(req.user.id)) {
      return res.status(403).json({ message: "Forbidden" });
    }

    res.json({ request });
  } catch (e) {
    res.status(500).json({ message: e.message || "Server error" });
  }
});

app.post("/api/requests/donor/decision", async (req, res) => {
  try {
    const { token, action } = req.body;
    if (!token || !action) return res.status(400).json({ message: "Missing decision" });

    let decoded;
    try {
      decoded = verifyToken(token);
    } catch {
      return res.status(400).json({ message: "Invalid/expired link" });
    }

    const request = await Request.findById(decoded.rid).populate("userId").populate("donorId");
    if (!request) return res.status(404).json({ message: "Request not found" });

    if (request.status !== "PENDING") {
      return res.json({ message: "Already responded", status: request.status, requestId: request._id });
    }

    if (action === "reject") {
      request.status = "REJECTED";
      request.donorDecisionAt = new Date();
      await request.save();

      await sendEmail({
        to: request.userId.email,
        subject: "Donor Not Available",
        html: `<p>The donor rejected your request. Please try another donor.</p>`
      });

      return res.json({ message: "Rejected", status: request.status, requestId: request._id });
    }

    request.status = "ACCEPTED";
    request.donorDecisionAt = new Date();
    await request.save();

    res.json({ message: "Accepted", status: request.status, requestId: request._id });
  } catch (e) {
    res.status(500).json({ message: e.message || "Server error" });
  }
});

app.post("/api/requests/donor/eligibility", async (req, res) => {
  try {
    const { token, answers } = req.body;
    if (!token || !answers) return res.status(400).json({ message: "Missing data" });

    let decoded;
    try {
      decoded = verifyToken(token);
    } catch {
      return res.status(400).json({ message: "Invalid/expired link" });
    }

    const request = await Request.findById(decoded.rid).populate("userId").populate("donorId");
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

      const appUrl = getAppUrl();
      if (!appUrl) return res.status(500).json({ message: "APP_URL environment variable is not configured" });
      const callUrl = `${appUrl}/call/${request._id}`;

      await sendEmail({
        to: request.userId.email,
        subject: "Donor Accepted – Call Now",
        html: `
          <h2>Donor Accepted ✅</h2>
          <p><b>Donor:</b> ${request.donorId.name} (${request.donorId.bloodGroup})</p>
          <p><b>Mask Call ID:</b> ${request.maskCallId}</p>
          <a href="${callUrl}" style="background:#0b3b82;color:white;padding:10px 14px;border-radius:10px;text-decoration:none">
            Open Call Page
          </a>
          <p style="margin-top:10px;color:#555">Login required.</p>
        `
      });

      return res.json({ status: request.status, requestId: request._id, maskCallId: request.maskCallId });
    }

    request.status = "INELIGIBLE";
    await request.save();

    await sendEmail({
      to: request.userId.email,
      subject: "Donor Not Eligible",
      html: `<p>Donor not eligible. Try another donor.</p>`
    });

    res.json({ status: request.status, requestId: request._id });
  } catch (e) {
    console.error("Eligibility error:", e.message);
    res.status(500).json({ message: e.message || "Server error" });
  }
});

app.get("/api/admin/summary", requireAdmin, async (req, res) => {
  try {
    const users = await User.find().select("-otpHash -otpExpiresAt").sort({ createdAt: -1 }).limit(200);
    const donors = await Donor.find().select("-phone -email").sort({ createdAt: -1 }).limit(200);
    const requests = await Request.find().sort({ createdAt: -1 }).limit(200)
      .populate("userId", "name email")
      .populate("donorId", "name bloodGroup email");
    res.json({ users, donors, requests });
  } catch (e) {
    res.status(500).json({ message: e.message || "Server error" });
  }
});

const port = process.env.PORT || 5000;

connectDB()
  .then(() => app.listen(port, () => console.log("Server running on", port)))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
