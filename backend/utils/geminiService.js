import { GoogleGenAI } from "@google/genai";
import { BLOOD_GROUPS } from "./security.js";
import { CLINICAL_DISCLAIMER, VALID_COMPONENTS } from "./matchingEngine.js";

const DEFAULT_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

function getClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({ apiKey });
}

export function isGeminiConfigured() {
  return Boolean(process.env.GEMINI_API_KEY);
}

function extractJson(text) {
  const raw = String(text || "").trim();
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : raw;
  return JSON.parse(candidate);
}

async function generateText({ systemInstruction, prompt, jsonMode = false }) {
  const ai = getClient();
  if (!ai) {
    const err = new Error("GEMINI_API_KEY is not configured on the backend");
    err.statusCode = 503;
    throw err;
  }

  const response = await ai.models.generateContent({
    model: DEFAULT_MODEL,
    contents: prompt,
    config: {
      systemInstruction,
      temperature: jsonMode ? 0.1 : 0.4,
      ...(jsonMode ? { responseMimeType: "application/json" } : {})
    }
  });

  return response.text || "";
}

export async function chatWithAssistant({ message, history = [] }) {
  const systemInstruction = `You are BloodDhaana AI Assistant, a helpful guide for a blood donation management and emergency coordination platform.
You may answer questions about:
- How blood donation works in general
- General ABO/Rh blood group compatibility education
- How to register as a donor or user, create a blood request, update availability, or use BloodDhaana dashboards
- General blood donation FAQs (hydration, rest, pre/post donation tips)

STRICT SAFETY RULES:
1. NEVER provide a medical diagnosis, prescribe treatment, or tell an individual they are medically eligible to donate blood.
2. Always remind users that actual donor medical eligibility and transfusion crossmatch compatibility MUST be verified by a qualified doctor, hospital, or licensed blood bank.
3. Keep answers clear, concise, and empathetic.`;

  const contextLines = Array.isArray(history)
    ? history
        .slice(-6)
        .map((m) => `${m.role === "assistant" ? "Assistant" : "User"}: ${String(m.text || "").slice(0, 400)}`)
        .join("\n")
    : "";

  const prompt = contextLines
    ? `Recent conversation:\n${contextLines}\n\nUser question: ${message}`
    : message;

  const reply = await generateText({ systemInstruction, prompt });
  return {
    reply,
    disclaimer: CLINICAL_DISCLAIMER,
    model: DEFAULT_MODEL
  };
}

export async function parseEmergencyRequest(naturalText) {
  const systemInstruction = `Extract structured blood request details from the user's natural-language emergency message.
Return ONLY valid JSON with these exact keys:
{
  "bloodGroup": one of ${JSON.stringify(BLOOD_GROUPS)} or "",
  "component": one of ${JSON.stringify(VALID_COMPONENTS)} (default "WHOLE_BLOOD"),
  "unitsRequired": integer between 1 and 10 (default 1),
  "hospitalName": string or "",
  "hospitalLocation": string or "",
  "city": string or "",
  "pincode": string or "",
  "urgency": one of ["CRITICAL", "URGENT", "ROUTINE"] (default "URGENT"),
  "notes": string summary of extra details or ""
}
Do not invent hospital names, cities, or pincodes that were not mentioned. Normalize formats like "O positive" -> "O+", "AB neg" -> "AB-".`;

  const text = await generateText({
    systemInstruction,
    prompt: `User message: ${naturalText}`,
    jsonMode: true
  });

  const parsed = extractJson(text);
  const bg = BLOOD_GROUPS.includes(String(parsed.bloodGroup || "").toUpperCase())
    ? String(parsed.bloodGroup).toUpperCase()
    : "";
  const comp = VALID_COMPONENTS.includes(String(parsed.component || "").toUpperCase())
    ? String(parsed.component).toUpperCase()
    : "WHOLE_BLOOD";
  const urgency = ["CRITICAL", "URGENT", "ROUTINE"].includes(String(parsed.urgency || "").toUpperCase())
    ? String(parsed.urgency).toUpperCase()
    : "URGENT";
  const units = Math.min(10, Math.max(1, Number.parseInt(parsed.unitsRequired, 10) || 1));

  return {
    bloodGroup: bg,
    component: comp,
    unitsRequired: units,
    hospitalName: String(parsed.hospitalName || "").trim(),
    hospitalLocation: String(parsed.hospitalLocation || "").trim(),
    city: String(parsed.city || "").trim(),
    pincode: String(parsed.pincode || "").trim(),
    urgency,
    notes: String(parsed.notes || "").trim()
  };
}

export async function parseSmartSearch(queryText) {
  const systemInstruction = `Convert a natural-language blood donor search query into strict JSON search parameters.
Return ONLY valid JSON with these exact keys:
{
  "bloodGroup": one of ${JSON.stringify(["ALL", ...BLOOD_GROUPS])},
  "location": string (city, area, or district mentioned, or ""),
  "maxDistanceKm": number or null,
  "activeOnly": boolean (default true)
}
Normalize blood group phrases like "B positive" -> "B+", "O negative" -> "O-". If no blood group is mentioned, set "ALL".`;

  const text = await generateText({
    systemInstruction,
    prompt: `Search query: ${queryText}`,
    jsonMode: true
  });

  const parsed = extractJson(text);
  const rawBg = String(parsed.bloodGroup || "ALL").toUpperCase();
  const bloodGroup = ["ALL", ...BLOOD_GROUPS].includes(rawBg) ? rawBg : "ALL";
  const maxDist = Number(parsed.maxDistanceKm);

  return {
    bloodGroup,
    location: String(parsed.location || "").trim(),
    maxDistanceKm: Number.isFinite(maxDist) && maxDist > 0 && maxDist <= 500 ? maxDist : null,
    activeOnly: parsed.activeOnly !== false
  };
}

export async function explainDonorRecommendations({ requestDetails, candidates, compatibleGroups }) {
  const systemInstruction = `You are assisting a hospital coordinator or requester in reviewing verified candidate donors already filtered and scored by our clinical matching engine.
STRICT RULES:
1. NEVER invent new donors, blood groups, compatibility rules, or override the supplied compatibleGroups list.
2. NEVER declare a donor medically eligible to donate — always note blood bank crossmatch & medical screening is required.
3. Rank and summarize ONLY the candidates provided in the input JSON, explaining compatibility, proximity, availability, and urgency clearly in 3-5 concise bullet points.`;

  const safeCandidates = candidates.slice(0, 10).map((c) => ({
    id: String(c._id),
    name: c.name,
    bloodGroup: c.bloodGroup,
    city: c.city || c.location,
    verified: c.verified,
    active: c.active,
    approximateDistanceKm: c.approximateDistanceKm,
    matchScore: c.matchScore,
    matchReasons: c.matchReasons
  }));

  const prompt = JSON.stringify({
    request: {
      bloodGroup: requestDetails.bloodGroup,
      component: requestDetails.component,
      urgency: requestDetails.urgency,
      city: requestDetails.city || requestDetails.hospitalLocation,
      compatibleDonorGroups: compatibleGroups
    },
    candidates: safeCandidates
  });

  const explanation = await generateText({ systemInstruction, prompt });
  return {
    explanation,
    disclaimer: CLINICAL_DISCLAIMER,
    model: DEFAULT_MODEL
  };
}

export async function summarizeAnalytics(stats) {
  const systemInstruction = `Summarize the provided real MongoDB blood donation analytics for an admin dashboard.
STRICT RULES:
1. Use ONLY the exact numbers present in the supplied JSON. NEVER invent, estimate, or extrapolate counts or trends.
2. Highlight supply/demand gaps, pending urgent requests, and top donor districts/blood groups in 3-5 crisp bullet points.`;

  const summary = await generateText({
    systemInstruction,
    prompt: JSON.stringify(stats)
  });

  return {
    summary,
    model: DEFAULT_MODEL
  };
}
