import express from "express";
import Donor from "../models/Donor.js";
import BloodRequest from "../models/BloodRequest.js";

const router = express.Router();

router.get("/public", async (req, res) => {
  try {
    const [totalDonors, activeDonors, totalRequests, completedRequests, cities] = await Promise.all([
      Donor.countDocuments(),
      Donor.countDocuments({ active: true }),
      BloodRequest.countDocuments(),
      BloodRequest.countDocuments({ status: "COMPLETED" }),
      Donor.distinct("city", { city: { $ne: "" } })
    ]);

    const fallbackLocations = cities.length ? cities : await Donor.distinct("location", { location: { $ne: "" } });

    return res.json({
      totalDonors,
      activeDonors,
      totalRequests,
      completedRequests,
      citiesCovered: fallbackLocations.length
    });
  } catch (e) {
    return res.status(500).json({ message: e.message || "Server error" });
  }
});

export default router;
