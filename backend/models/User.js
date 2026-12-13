import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, unique: true, lowercase: true },
    passwordHash: { type: String, default: null, select: false },
    role: { type: String, enum: ["USER", "DONOR", "ADMIN"], default: "USER" },
    verified: { type: Boolean, default: false },
    otpHash: { type: String, default: null, select: false },
    otpExpiresAt: { type: Date, default: null, select: false },
    otpAttempts: { type: Number, default: 0, select: false },
    otpLockedUntil: { type: Date, default: null, select: false },
    city: { type: String, trim: true, default: "" },
    pincode: { type: String, trim: true, default: "" },
    notificationConsent: { type: Boolean, default: true },
    lastLoginAt: { type: Date, default: null }
  },
  { timestamps: true }
);

userSchema.index({ role: 1, createdAt: -1 });

export default mongoose.model("User", userSchema);
