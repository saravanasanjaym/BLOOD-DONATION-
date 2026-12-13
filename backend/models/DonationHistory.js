import mongoose from "mongoose";

const donationHistorySchema = new mongoose.Schema(
  {
    donorId: { type: mongoose.Schema.Types.ObjectId, ref: "Donor", required: true },
    requestId: { type: mongoose.Schema.Types.ObjectId, ref: "Request", default: null },
    hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: "Hospital", default: null },
    hospitalName: { type: String, required: true, trim: true },
    city: { type: String, trim: true, default: "" },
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
    unitsDonated: { type: Number, default: 1, min: 1, max: 10 },
    donatedAt: { type: Date, default: Date.now },
    notes: { type: String, trim: true, default: "" },
    verifiedByAdmin: { type: Boolean, default: false }
  },
  { timestamps: true }
);

donationHistorySchema.index({ donorId: 1, donatedAt: -1 });
donationHistorySchema.index({ requestId: 1 });

export default mongoose.model("DonationHistory", donationHistorySchema);
