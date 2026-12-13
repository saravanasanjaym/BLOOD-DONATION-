import mongoose from "mongoose";

const bloodRequestSchema = new mongoose.Schema(
  {
    requestCode: {
      type: String,
      unique: true,
      sparse: true,
      trim: true
    },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    donorId: { type: mongoose.Schema.Types.ObjectId, ref: "Donor", default: null },
    matchedDonorIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "Donor" }],
    acceptedByDonors: [
      {
        donorId: { type: mongoose.Schema.Types.ObjectId, ref: "Donor" },
        acceptedAt: { type: Date, default: Date.now },
        maskCallId: { type: String, default: null }
      }
    ],

    hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: "Hospital", default: null },
    hospitalName: { type: String, required: true, trim: true },
    hospitalLocation: { type: String, trim: true, default: "" },
    city: { type: String, trim: true, default: "" },
    pincode: { type: String, trim: true, default: "" },
    coordinates: {
      lat: { type: Number, default: null },
      lng: { type: Number, default: null }
    },

    patientName: { type: String, required: true, trim: true },
    bloodGroup: {
      type: String,
      required: true,
      uppercase: true,
      enum: ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]
    },
    component: {
      type: String,
      enum: ["WHOLE_BLOOD", "RBC", "PLATELETS", "PLASMA"],
      default: "WHOLE_BLOOD"
    },
    unitsRequired: { type: Number, default: 1, min: 1, max: 20 },
    urgency: {
      type: String,
      enum: ["CRITICAL", "URGENT", "ROUTINE"],
      default: "URGENT"
    },
    requiredDate: { type: Date, default: null },
    contactName: { type: String, trim: true, default: "" },
    contactPhone: { type: String, trim: true, default: "" },
    notes: { type: String, trim: true, default: "" },

    status: {
      type: String,
      enum: ["PENDING", "ACCEPTED", "REJECTED", "ELIGIBLE", "INELIGIBLE", "CANCELLED", "COMPLETED"],
      default: "PENDING"
    },
    donorDecisionAt: { type: Date, default: null },
    eligibilityAnswers: { type: Object, default: null },
    maskCallId: { type: String, default: null },
    completedAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
    cancelReason: { type: String, trim: true, default: "" }
  },
  { timestamps: true, collection: "requests" }
);

bloodRequestSchema.index({ status: 1, urgency: 1, createdAt: -1 });
bloodRequestSchema.index({ userId: 1, createdAt: -1 });
bloodRequestSchema.index({ donorId: 1, status: 1, createdAt: -1 });
bloodRequestSchema.index({ bloodGroup: 1, city: 1 });

export default mongoose.model("Request", bloodRequestSchema);
