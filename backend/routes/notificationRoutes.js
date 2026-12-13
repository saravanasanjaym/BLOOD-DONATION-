import express from "express";
import Notification from "../models/Notification.js";
import { isValidObjectId, requireAuth } from "../utils/security.js";

const router = express.Router();

router.get("/", requireAuth, async (req, res) => {
  try {
    const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 25));
    const filter =
      req.auth.role === "ADMIN" && req.auth.via === "adminKey"
        ? { recipientType: "ADMIN" }
        : { recipientId: req.auth.id };

    const [notifications, unreadCount] = await Promise.all([
      Notification.find(filter).sort({ createdAt: -1 }).limit(limit),
      Notification.countDocuments({ ...filter, read: false })
    ]);

    return res.json({ notifications, unreadCount });
  } catch (e) {
    return res.status(500).json({ message: e.message || "Server error" });
  }
});

router.patch("/read-all", requireAuth, async (req, res) => {
  try {
    const filter =
      req.auth.role === "ADMIN" && req.auth.via === "adminKey"
        ? { recipientType: "ADMIN", read: false }
        : { recipientId: req.auth.id, read: false };

    await Notification.updateMany(filter, { read: true, readAt: new Date() });
    return res.json({ message: "All notifications marked as read" });
  } catch (e) {
    return res.status(500).json({ message: e.message || "Server error" });
  }
});

router.patch("/:id/read", requireAuth, async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid notification id" });
    }
    const notif = await Notification.findById(req.params.id);
    if (!notif) return res.status(404).json({ message: "Notification not found" });

    if (String(notif.recipientId) !== String(req.auth.id) && req.auth.role !== "ADMIN") {
      return res.status(403).json({ message: "Forbidden" });
    }

    notif.read = true;
    notif.readAt = new Date();
    await notif.save();
    return res.json({ notification: notif });
  } catch (e) {
    return res.status(500).json({ message: e.message || "Server error" });
  }
});

export default router;
