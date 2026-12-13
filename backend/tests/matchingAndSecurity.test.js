import test from "node:test";
import assert from "node:assert/strict";
import {
  getCompatibleDonorGroups,
  haversineDistanceKm,
  rankMatchingDonors,
  CLINICAL_DISCLAIMER
} from "../utils/matchingEngine.js";
import {
  escapeRegex,
  isValidBloodGroup,
  isValidEmail,
  isValidPhone,
  maskPhone,
  sanitizeText,
  signAuthToken,
  verifyAuthToken
} from "../utils/security.js";

test("ABO/Rh compatibility matrix handles Whole Blood/RBC, Platelets, and Plasma accurately", () => {
  assert.deepEqual(getCompatibleDonorGroups("O-", "WHOLE_BLOOD"), ["O-"]);
  assert.deepEqual(getCompatibleDonorGroups("O+", "RBC"), ["O-", "O+"]);
  assert.deepEqual(getCompatibleDonorGroups("AB+", "WHOLE_BLOOD"), [
    "O-",
    "O+",
    "A-",
    "A+",
    "B-",
    "B+",
    "AB-",
    "AB+"
  ]);

  // Plasma follows reverse ABO rule
  assert.deepEqual(getCompatibleDonorGroups("O+", "PLASMA"), [
    "O-",
    "O+",
    "A-",
    "A+",
    "B-",
    "B+",
    "AB-",
    "AB+"
  ]);
  assert.deepEqual(getCompatibleDonorGroups("AB+", "PLASMA"), ["AB-", "AB+"]);
  assert.deepEqual(getCompatibleDonorGroups("A+", "PLASMA"), ["A-", "A+", "AB-", "AB+"]);

  // Platelets prefer group-identical / AB plasma-compatible donors
  assert.deepEqual(getCompatibleDonorGroups("A-", "PLATELETS"), ["A-", "A+", "AB-", "AB+"]);
});

test("rankMatchingDonors filters unavailable/incompatible donors, computes distance, and hides PII", () => {
  const sampleDonors = [
    {
      _id: "d1",
      name: "Arun",
      bloodGroup: "O-",
      city: "Madurai",
      location: "Madurai",
      pincode: "625020",
      active: true,
      verified: true,
      phone: "9876543210",
      email: "arun@example.com",
      address: "Secret Street",
      coordinates: { lat: 9.9252, lng: 78.1198 },
      lastDonationDate: null
    },
    {
      _id: "d2",
      name: "Bala",
      bloodGroup: "A+",
      city: "Madurai",
      location: "Madurai",
      active: true,
      verified: false,
      phone: "9998887776",
      email: "bala@example.com"
    },
    {
      _id: "d3",
      name: "Chitra",
      bloodGroup: "O+",
      city: "Kovilpatti",
      location: "Kovilpatti",
      active: false,
      verified: true
    }
  ];

  const result = rankMatchingDonors(sampleDonors, {
    bloodGroup: "O+",
    component: "WHOLE_BLOOD",
    city: "Madurai",
    pincode: "625020",
    coordinates: { lat: 9.93, lng: 78.12 },
    onlyAvailable: true
  });

  assert.equal(result.disclaimer, CLINICAL_DISCLAIMER);
  assert.equal(result.candidates.length, 1);
  assert.equal(result.candidates[0]._id, "d1");
  assert.ok(result.candidates[0].matchScore >= 85);
  assert.equal(result.candidates[0].phone, undefined);
  assert.equal(result.candidates[0].email, undefined);
  assert.equal(result.candidates[0].address, undefined);
});

test("haversineDistanceKm calculates realistic distance", () => {
  const km = haversineDistanceKm(9.9252, 78.1198, 9.1726, 77.8715); // Madurai to Kovilpatti (~88km)
  assert.ok(km > 75 && km < 105);
  assert.equal(haversineDistanceKm(null, 78, 9, 77), null);
});

test("security helpers sanitize inputs, validate formats, mask phones, and sign/verify JWT", () => {
  process.env.JWT_SECRET = "test_secret_123456";

  assert.equal(sanitizeText("  <script>Hello</script>  "), "scriptHello/script");
  assert.equal(escapeRegex("a+b(c)"), "a\\+b\\(c\\)");
  assert.equal(isValidEmail("user@example.com"), true);
  assert.equal(isValidEmail("invalid-email"), false);
  assert.equal(isValidPhone("+91 9876543210"), true);
  assert.equal(isValidPhone("123"), false);
  assert.equal(isValidBloodGroup("ab-"), true);
  assert.equal(isValidBloodGroup("X+"), false);
  assert.equal(maskPhone("9876543210"), "******3210");

  const token = signAuthToken({ id: "u1", role: "USER" });
  const decoded = verifyAuthToken(token);
  assert.equal(decoded.id, "u1");
  assert.equal(decoded.role, "USER");
});
