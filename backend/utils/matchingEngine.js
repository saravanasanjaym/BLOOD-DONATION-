/**
 * Clinically reviewed ABO / Rh compatibility matrices by blood component.
 * Software matching is preliminary only — final crossmatch and medical eligibility
 * must always be verified by qualified hospital or blood-bank personnel.
 */

export const VALID_BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
export const VALID_COMPONENTS = ["WHOLE_BLOOD", "RBC", "PLATELETS", "PLASMA"];

export const CLINICAL_DISCLAIMER =
  "Preliminary software compatibility only. Final ABO/Rh crossmatch, component suitability, and donor medical eligibility must be verified by qualified hospital or blood-bank personnel.";

// Recipient -> Compatible Donor Blood Groups for Whole Blood & Packed RBCs
const RBC_COMPATIBILITY = {
  "O-": ["O-"],
  "O+": ["O-", "O+"],
  "A-": ["O-", "A-"],
  "A+": ["O-", "O+", "A-", "A+"],
  "B-": ["O-", "B-"],
  "B+": ["O-", "O+", "B-", "B+"],
  "AB-": ["O-", "A-", "B-", "AB-"],
  "AB+": ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"]
};

// Recipient -> Compatible Donor Blood Groups for Fresh Frozen Plasma (reverse ABO rule)
const PLASMA_COMPATIBILITY = {
  "O-": ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"],
  "O+": ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"],
  "A-": ["A-", "A+", "AB-", "AB+"],
  "A+": ["A-", "A+", "AB-", "AB+"],
  "B-": ["B-", "B+", "AB-", "AB+"],
  "B+": ["B-", "B+", "AB-", "AB+"],
  "AB-": ["AB-", "AB+"],
  "AB+": ["AB-", "AB+"]
};

// Recipient -> Preferred/Compatible Donor Blood Groups for Platelets
// Group-identical is preferred; AB plasma-compatible donors carry no anti-A/anti-B.
// Rh- recipients prefer Rh- donors (especially females of childbearing potential).
const PLATELETS_COMPATIBILITY = {
  "O-": ["O-", "O+", "AB-", "AB+"],
  "O+": ["O+", "O-", "AB+", "AB-"],
  "A-": ["A-", "A+", "AB-", "AB+"],
  "A+": ["A+", "A-", "AB+", "AB-"],
  "B-": ["B-", "B+", "AB-", "AB+"],
  "B+": ["B+", "B-", "AB+", "AB-"],
  "AB-": ["AB-", "AB+"],
  "AB+": ["AB+", "AB-"]
};

export function getCompatibleDonorGroups(recipientBloodGroup, component = "WHOLE_BLOOD") {
  const bg = String(recipientBloodGroup || "").toUpperCase().trim();
  const comp = String(component || "WHOLE_BLOOD").toUpperCase().trim();

  if (!VALID_BLOOD_GROUPS.includes(bg)) return [];

  if (comp === "PLASMA") return PLASMA_COMPATIBILITY[bg] || [bg];
  if (comp === "PLATELETS") return PLATELETS_COMPATIBILITY[bg] || [bg];
  return RBC_COMPATIBILITY[bg] || [bg];
}

export function haversineDistanceKm(lat1, lon1, lat2, lon2) {
  if (
    typeof lat1 !== "number" ||
    typeof lon1 !== "number" ||
    typeof lat2 !== "number" ||
    typeof lon2 !== "number" ||
    Number.isNaN(lat1) ||
    Number.isNaN(lon1) ||
    Number.isNaN(lat2) ||
    Number.isNaN(lon2)
  ) {
    return null;
  }

  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export function daysSinceDate(dateValue) {
  if (!dateValue) return null;
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return null;
  return Math.floor((Date.now() - d.getTime()) / (1000 * 60 * 60 * 24));
}

function normalizeStr(val) {
  return String(val || "").trim().toLowerCase();
}

/**
 * Score and rank candidate donors transparently using clinical ABO/Rh rules,
 * location proximity, availability, verification status, and donation interval.
 */
export function rankMatchingDonors(donors, criteria = {}) {
  const {
    bloodGroup,
    component = "WHOLE_BLOOD",
    city = "",
    pincode = "",
    location = "",
    coordinates = null,
    maxDistanceKm = null,
    onlyAvailable = true
  } = criteria;

  const targetBg = String(bloodGroup || "").toUpperCase().trim();
  const targetComp = VALID_COMPONENTS.includes(String(component || "").toUpperCase())
    ? String(component).toUpperCase()
    : "WHOLE_BLOOD";
  const compatibleGroups = getCompatibleDonorGroups(targetBg, targetComp);
  const recipientRhNeg = targetBg.endsWith("-");

  const normCity = normalizeStr(city || location);
  const normPincode = normalizeStr(pincode);

  const scored = [];

  for (const donor of donors) {
    if (onlyAvailable && donor.active === false) continue;

    const donorBg = String(donor.bloodGroup || "").toUpperCase().trim();
    if (compatibleGroups.length && !compatibleGroups.includes(donorBg)) {
      continue;
    }

    let score = 0;
    const reasons = [];

    // 1. ABO / Rh compatibility score (up to 40 pts)
    if (donorBg === targetBg) {
      score += 40;
      reasons.push(`Exact ABO/Rh match (${donorBg}) for ${targetComp.replace("_", " ")}`);
    } else if (compatibleGroups.includes(donorBg)) {
      if (targetComp === "PLATELETS" && recipientRhNeg && donorBg.endsWith("+")) {
        score += 18;
        reasons.push(`Compatible ABO platelets (${donorBg}); Rh- donor preferred for Rh- recipient`);
      } else {
        score += 28;
        reasons.push(`Clinically compatible (${donorBg} -> ${targetBg} for ${targetComp.replace("_", " ")})`);
      }
    }

    // 2. Location / Distance score (up to 30 pts)
    let distanceKm = null;
    if (
      coordinates &&
      typeof coordinates.lat === "number" &&
      typeof coordinates.lng === "number" &&
      donor.coordinates &&
      typeof donor.coordinates.lat === "number" &&
      typeof donor.coordinates.lng === "number"
    ) {
      distanceKm = haversineDistanceKm(
        coordinates.lat,
        coordinates.lng,
        donor.coordinates.lat,
        donor.coordinates.lng
      );
    }

    if (maxDistanceKm && distanceKm !== null && distanceKm > Number(maxDistanceKm)) {
      continue;
    }

    const donorCity = normalizeStr(donor.city || donor.location);
    const donorDistrict = normalizeStr(donor.district);
    const donorPincode = normalizeStr(donor.pincode);
    const donorLoc = normalizeStr(donor.location);

    if (distanceKm !== null) {
      if (distanceKm <= 10) {
        score += 30;
        reasons.push(`Within ${distanceKm} km`);
      } else if (distanceKm <= 25) {
        score += 22;
        reasons.push(`Approx. ${distanceKm} km away`);
      } else if (distanceKm <= 60) {
        score += 12;
        reasons.push(`Approx. ${distanceKm} km away`);
      } else {
        score += 5;
        reasons.push(`Approx. ${distanceKm} km away`);
      }
    } else if (normPincode && donorPincode && normPincode === donorPincode) {
      score += 30;
      reasons.push(`Exact pincode match (${donor.pincode})`);
    } else if (
      normCity &&
      (donorCity === normCity || donorLoc.includes(normCity) || normCity.includes(donorCity))
    ) {
      score += 25;
      reasons.push(`Same city/area (${donor.city || donor.location})`);
    } else if (normCity && donorDistrict && (donorDistrict === normCity || donorDistrict.includes(normCity))) {
      score += 15;
      reasons.push(`Same district (${donor.district})`);
    }

    // 3. Availability (up to 15 pts)
    if (donor.active !== false) {
      score += 15;
      reasons.push("Marked available");
    }

    // 4. Verified status (up to 10 pts)
    if (donor.verified) {
      score += 10;
      reasons.push("Verified donor profile");
    }

    // 5. Last donation interval (up to 5 pts; never auto-declares medical eligibility)
    const daysSinceLast = daysSinceDate(donor.lastDonationDate);
    if (daysSinceLast === null) {
      score += 5;
      reasons.push("No recent donation recorded (hospital screening required)");
    } else if (daysSinceLast >= 90) {
      score += 5;
      reasons.push(`${daysSinceLast} days since last donation`);
    } else if (daysSinceLast >= 56 && (targetComp === "PLATELETS" || targetComp === "PLASMA")) {
      score += 3;
      reasons.push(`${daysSinceLast} days since last donation (check apheresis interval)`);
    } else {
      reasons.push(`Recent donation (${daysSinceLast} days ago — blood bank must review interval)`);
    }

    scored.push({
      _id: donor._id,
      name: donor.name,
      bloodGroup: donor.bloodGroup,
      location: donor.location,
      city: donor.city || donor.location,
      district: donor.district || "",
      state: donor.state || "",
      pincode: donor.pincode || "",
      active: donor.active !== false,
      verified: Boolean(donor.verified),
      lastDonationDate: donor.lastDonationDate || null,
      totalDonations: donor.totalDonations || 0,
      approximateDistanceKm: distanceKm,
      matchScore: Math.min(100, score),
      matchReasons: reasons,
      updatedAt: donor.updatedAt
    });
  }

  scored.sort((a, b) => b.matchScore - a.matchScore);
  return {
    compatibleGroups,
    disclaimer: CLINICAL_DISCLAIMER,
    candidates: scored
  };
}
