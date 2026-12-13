import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
  {
    recipientType: { type: String, enum: ["USER", "DONOR", "ADMIN"], required: true },
    recipientId: { type: mongoose.Schema.Types.ObjectId, required: true },
    requestId: { type: mongoose.Schema.Types.ObjectId, ref: "Request", default: null },
    type: {
      type: String,
      enum: [
        "NEW_REQUEST",
        "REQUEST_ACCEPTED",
        "REQUEST_REJECTED",
        "REQUEST_CANCELLED",
        "REQUEST_COMPLETED",
        "DONOR_ELIGIBLE",
        "HOSPITAL_VERIFIED",
        "SYSTEM"
      ],
      required: true
    },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    metadata: { type: Object, default: {} },
    read: { type: Boolean, default: false },
    readAt: { type: Date, default: null }
  },
  { timestamps: true }
);

notificationSchema.index({ recipientType: 1, recipientId: 1, read: 1, createdAt: -1 });

export default mongoose.model("Notification", notificationSchema);
