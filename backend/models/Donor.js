import mongoose from "mongoose";

const donorSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    name: { type: String, required: true, trim: true },
    bloodGroup: {
      type: String,
      required: true,
      uppercase: true,
      enum: ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]
    },
    email: { type: String, required: true, trim: true, unique: true, lowercase: true },
    phone: { type: String, required: true, trim: true, unique: true },
    passwordHash: { type: String, default: null, select: false },
    age: { type: Number, min: 18, max: 65, default: null },
    gender: {
      type: String,
      enum: ["Male", "Female", "Other", "Prefer not to say", ""],
      default: ""
    },
    location: { type: String, required: true, trim: true },
    city: { type: String, trim: true, default: "" },
    district: { type: String, trim: true, default: "" },
    state: { type: String, trim: true, default: "" },
    pincode: { type: String, trim: true, default: "" },
    address: { type: String, trim: true, default: "" },
    coordinates: {
      lat: { type: Number, default: null },
      lng: { type: Number, default: null }
    },
    active: { type: Boolean, default: true },
    verified: { type: Boolean, default: false },
    lastDonationDate: { type: Date, default: null },
    totalDonations: { type: Number, default: 0, min: 0 },
    notificationConsent: { type: Boolean, default: true }
  },
  { timestamps: true }
);

donorSchema.index({ bloodGroup: 1, active: 1 });
donorSchema.index({ city: 1, district: 1, pincode: 1 });
donorSchema.index({ location: 1 });
donorSchema.index({ verified: 1, active: 1, updatedAt: -1 });

export default mongoose.model("Donor", donorSchema);
