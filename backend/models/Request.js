import mongoose from "mongoose";

const requestSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    donorId: { type: mongoose.Schema.Types.ObjectId, ref: "Donor", required: true },

    hospitalName: { type: String, required: true, trim: true },
    patientName: { type: String, required: true, trim: true },
    bloodGroup: { type: String, required: true, uppercase: true },

    status: { type: String, enum: ["PENDING", "ACCEPTED", "REJECTED", "ELIGIBLE", "INELIGIBLE"], default: "PENDING" },
    donorDecisionAt: { type: Date, default: null },
    eligibilityAnswers: { type: Object, default: null },
    maskCallId: { type: String, default: null }
  },
  { timestamps: true }
);

export default mongoose.model("Request", requestSchema);
