import http from "http";
import { pathToFileURL } from "url";
import dotenv from "dotenv";
import mongoose from "mongoose";
import { Server as SocketIOServer } from "socket.io";

import { buildAllowedOrigins, createApp, normalizeOrigin } from "./app.js";
import { verifyAuthToken } from "./utils/security.js";

dotenv.config();

async function connectDB() {
  const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI;
  if (!mongoUri) {
    throw new Error("MONGODB_URI environment variable is required");
  }
  mongoose.connection.on("error", (err) => {
    console.error("MongoDB connection error:", err.message);
  });
  await mongoose.connect(mongoUri, {
    serverSelectionTimeoutMS: 10000,
    maxPoolSize: 10,
    minPoolSize: 1
  });
}

export function createRealtimeServer() {
  let appHandler = null;
  const server = http.createServer((req, res) => {
    if (appHandler) return appHandler(req, res);
  });
  const allowedOrigins = buildAllowedOrigins();

  const io = new SocketIOServer(server, {
    cors: {
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        if (allowedOrigins.has(normalizeOrigin(origin))) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: true
    }
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) return next();
    try {
      const decoded = verifyAuthToken(token);
      socket.auth = decoded;
    } catch {
      // Allow anonymous socket for public live donor availability updates, without private rooms
    }
    return next();
  });

  io.on("connection", (socket) => {
    if (socket.auth?.id) {
      if (socket.auth.role === "DONOR") {
        socket.join(`donor:${socket.auth.id}`);
      } else if (socket.auth.role === "ADMIN") {
        socket.join("admins");
      } else {
        socket.join(`user:${socket.auth.id}`);
      }
    }
  });

  appHandler = createApp({ io });
  return { server, io };
}

const isEntryPoint =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isEntryPoint) {
  const { server } = createRealtimeServer();
  const port = process.env.PORT || 5000;

  connectDB()
    .then(() => {
      server.listen(port, () => console.log("Server running on", port));
    })
    .catch((e) => {
      console.error(e);
      process.exit(1);
    });
}
