import express from "express";
import cors from "cors";
import helmet from "helmet";
import mongoose from "mongoose";

import authRoutes from "./routes/authRoutes.js";
import createDonorRouter from "./routes/donorRoutes.js";
import createRequestRouter from "./routes/requestRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import hospitalRoutes from "./routes/hospitalRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import statsRoutes from "./routes/statsRoutes.js";
import aiRoutes from "./routes/aiRoutes.js";
import { apiLimiter } from "./utils/security.js";

export function normalizeOrigin(url) {
  return String(url || "").trim().replace(/\/+$/, "");
}

export function buildAllowedOrigins() {
  return new Set(
    [
      process.env.FRONTEND_URL,
      process.env.APP_URL,
      ...(process.env.CORS_ORIGINS ? process.env.CORS_ORIGINS.split(",") : []),
      ...(process.env.NODE_ENV !== "production" ? ["http://localhost:3000"] : [])
    ]
      .map(normalizeOrigin)
      .filter(Boolean)
  );
}

export function getAppUrl() {
  return normalizeOrigin(
    process.env.APP_URL ||
      process.env.FRONTEND_URL ||
      (process.env.NODE_ENV !== "production" ? "http://localhost:3000" : "")
  );
}

export function createApp({ io = null } = {}) {
  const app = express();
  const allowedOrigins = buildAllowedOrigins();

  app.set("trust proxy", 1);
  app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));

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

  app.use(express.json({ limit: "1mb" }));
  app.use("/api", apiLimiter);

  app.get("/", (req, res) => res.json({ ok: true }));
  app.get("/api/health", (req, res) =>
    res.json({
      ok: true,
      dbConnected: mongoose.connection.readyState === 1,
      realtimeEnabled: Boolean(io),
      aiConfigured: Boolean(process.env.GEMINI_API_KEY)
    })
  );

  app.use("/api/auth", authRoutes);
  app.use("/api/donors", createDonorRouter({ io }));
  app.use("/api/requests", createRequestRouter({ io, getAppUrl }));
  app.use("/api/notifications", notificationRoutes);
  app.use("/api/hospitals", hospitalRoutes);
  app.use("/api/admin", adminRoutes);
  app.use("/api/stats", statsRoutes);
  app.use("/api/ai", aiRoutes);

  app.use((req, res) => {
    res.status(404).json({ message: "API route not found" });
  });

  return app;
}
