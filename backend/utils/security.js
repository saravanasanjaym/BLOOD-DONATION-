import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { rateLimit } from "express-rate-limit";

export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

export function sanitizeText(value, maxLen = 300) {
  if (value === undefined || value === null) return "";
  return String(value)
    .replace(/[<>]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

export function escapeRegex(value) {
  return String(value || "")
    .trim()
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || "").trim());
}

export function isValidPhone(phone) {
  const digits = String(phone || "").replace(/[^\d+]/g, "");
  return digits.length >= 10 && digits.length <= 15;
}

export function isValidBloodGroup(bg) {
  return BLOOD_GROUPS.includes(String(bg || "").toUpperCase().trim());
}

export function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(String(id || ""));
}

export function maskPhone(phone) {
  const str = String(phone || "").replace(/\s+/g, "");
  if (str.length < 4) return "****";
  return `${"*".repeat(Math.max(4, str.length - 4))}${str.slice(-4)}`;
}

export function getJwtSecret() {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET environment variable is required");
  }
  return process.env.JWT_SECRET;
}

export function signAuthToken(payload, expiresIn = "7d") {
  return jwt.sign(payload, getJwtSecret(), { expiresIn });
}

export function signDecisionToken(payload, expiresIn = "2d") {
  return jwt.sign(payload, getJwtSecret(), { expiresIn });
}

export function verifyAuthToken(token) {
  return jwt.verify(token, getJwtSecret());
}

export function extractBearerToken(req) {
  const auth = req.headers.authorization || "";
  return auth.startsWith("Bearer ") ? auth.slice(7).trim() : null;
}

export function requireAuth(req, res, next) {
  const token = extractBearerToken(req);
  if (!token) return res.status(401).json({ message: "Authentication required" });
  try {
    req.auth = verifyAuthToken(token);
    req.user = req.auth;
    next();
  } catch {
    res.status(401).json({ message: "Invalid or expired token" });
  }
}

export function requireRoles(...roles) {
  return (req, res, next) => {
    const token = extractBearerToken(req);
    const adminKey = req.headers["x-admin-key"];

    if (roles.includes("ADMIN") && adminKey && process.env.ADMIN_KEY && adminKey === process.env.ADMIN_KEY) {
      req.auth = { role: "ADMIN", via: "adminKey" };
      req.user = req.auth;
      return next();
    }

    if (!token) return res.status(401).json({ message: "Authentication required" });
    try {
      const decoded = verifyAuthToken(token);
      if (!roles.includes(decoded.role)) {
        return res.status(403).json({ message: "Forbidden: insufficient role permissions" });
      }
      req.auth = decoded;
      req.user = decoded;
      return next();
    } catch {
      return res.status(401).json({ message: "Invalid or expired token" });
    }
  };
}

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many authentication attempts. Please try again later." }
});

export const aiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "AI request limit reached. Please wait a few minutes." }
});

export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many requests. Please slow down." }
});
