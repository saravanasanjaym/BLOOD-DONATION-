import { useLocation, useNavigate } from "react-router-dom";
import { useState } from "react";
import api from "../api/api";
import { toast } from "react-toastify";
import {
  FaTint,
  FaHospital,
  FaUserInjured,
  FaMapMarkerAlt,
  FaPaperPlane,
  FaPhoneAlt,
  FaArrowLeft,
  FaRobot
} from "react-icons/fa";

export default function RequestForm() {
  const nav = useNavigate();
  const loc = useLocation();
  const donor = loc.state?.donor || null;

  const [aiText, setAiText] = useState("");
  const [aiParsing, setAiParsing] = useState(false);
  const [aiPreview, setAiPreview] = useState(false);

  const [form, setForm] = useState({
    patientName: "",
    bloodGroup: loc.state?.bloodGroup || donor?.bloodGroup || "",
    component: "WHOLE_BLOOD",
    unitsRequired: 1,
    hospitalName: "",
    hospitalLocation: "",
    city: "",
    pincode: "",
    urgency: "URGENT",
    requiredDate: "",
    contactName: "",
    contactPhone: "",
    notes: ""
  });

  const [createdResult, setCreatedResult] = useState(null);
  const [recommendations, setRecommendations] = useState(null);
  const [loading, setLoading] = useState(false);
  const [recLoading, setRecLoading] = useState(false);

  const parseWithAi = async () => {
    const token = localStorage.getItem("token");
    if (!token) {
      toast.info("Please login to use AI Emergency Assistant");
      nav("/login");
      return;
    }
    if (!aiText.trim()) return toast.error("Describe the emergency request first");

    setAiParsing(true);
    try {
      const { data } = await api.post(
        "/api/ai/parse-request",
        { text: aiText.trim() },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const ex = data.extracted || {};
      setForm((prev) => ({
        ...prev,
        bloodGroup: ex.bloodGroup || prev.bloodGroup,
        component: ex.component || prev.component,
        unitsRequired: ex.unitsRequired || prev.unitsRequired,
        hospitalName: ex.hospitalName || prev.hospitalName,
        hospitalLocation: ex.hospitalLocation || prev.hospitalLocation,
        city: ex.city || prev.city,
        pincode: ex.pincode || prev.pincode,
        urgency: ex.urgency || prev.urgency,
        notes: ex.notes || prev.notes
      }));
      setAiPreview(true);
      toast.success("AI extracted details — review & confirm below before submitting");
    } catch (err) {
      toast.error(err?.response?.data?.message || "AI extraction failed");
    } finally {
      setAiParsing(false);
    }
  };

  const fetchRecommendations = async () => {
    const token = localStorage.getItem("token");
    if (!token) {
      toast.info("Please login first");
      nav("/login");
      return;
    }
    if (!form.bloodGroup) return toast.error("Select required blood group first");
    setRecLoading(true);
    try {
      const { data } = await api.post(
        "/api/ai/recommend-donors",
        {
          bloodGroup: form.bloodGroup,
          component: form.component,
          city: form.city,
          pincode: form.pincode,
          location: form.hospitalLocation,
          urgency: form.urgency
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setRecommendations(data);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to fetch recommendations");
    } finally {
      setRecLoading(false);
    }
  };

  const send = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem("token");
    if (!token) {
      toast.info("Please login to create a blood request");
      nav("/login");
      return;
    }
    if (!form.hospitalName.trim() || !form.patientName.trim() || !form.bloodGroup) {
      toast.error("Hospital name, patient name, and blood group are required");
      return;
    }

    setLoading(true);
    try {
      const { data } = await api.post(
        "/api/requests/create",
        {
          donorId: donor?._id || null,
          hospitalName: form.hospitalName.trim(),
          hospitalLocation: form.hospitalLocation.trim(),
          city: form.city.trim(),
          pincode: form.pincode.trim(),
          patientName: form.patientName.trim(),
          bloodGroup: form.bloodGroup,
          component: form.component,
          unitsRequired: Number(form.unitsRequired) || 1,
          urgency: form.urgency,
          requiredDate: form.requiredDate || null,
          contactName: form.contactName.trim(),
          contactPhone: form.contactPhone.trim(),
          notes: form.notes.trim()
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setCreatedResult(data);
      toast.success(`Request ${data.requestCode || ""} sent! Notified ${data.matchedCount || 0} donor(s).`);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Request failed");
    } finally {
      setLoading(false);
    }
  };

  const BloodBadge = ({ value }) => (
    <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-[#c0162f] to-[#9d0b26] flex items-center justify-center text-white font-extrabold text-lg shadow-sm">
      {value || "—"}
    </div>
  );

  return (
    <div className="bg-white min-h-[calc(100vh-128px)]">
      <div className="max-w-3xl mx-auto px-4 py-12">
        <div className="text-center">
          <div className="inline-flex items-center justify-center h-12 w-12 rounded-2xl bg-[#fff1f3] text-[#c0162f] text-xl">
            <FaTint />
          </div>
          <h1 className="mt-4 text-4xl font-extrabold tracking-tight text-slate-900">Request Blood Donor</h1>
          <p className="mt-2 text-slate-600 max-w-2xl mx-auto">
            Enter hospital and patient details or use the AI Emergency Assistant to notify matching donors in real time.
          </p>
        </div>

        <div className="mt-8 rounded-2xl bg-[#fff1f3] border border-[#f6cfcf] p-5">
          <div className="flex items-center gap-2 text-sm font-extrabold text-[#b10d2f]">
            <FaRobot /> AI Emergency Request Assistant
          </div>
          <p className="text-xs text-slate-600 mt-1">
            Type a plain sentence like: "I need 2 units of O positive blood near Madurai Government Hospital urgently"
          </p>
          <div className="mt-3 flex flex-col sm:flex-row gap-3">
            <input
              id="ai-request-text"
              name="aiRequestText"
              value={aiText}
              onChange={(e) => setAiText(e.target.value)}
              placeholder="Describe blood group, units, hospital, city, and urgency..."
              className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-[#0b3b82]"
            />
            <button
              type="button"
              onClick={parseWithAi}
              disabled={aiParsing}
              className="rounded-xl px-5 py-2.5 text-sm font-extrabold text-white bg-[#0b3b82] hover:opacity-95 disabled:opacity-60"
            >
              {aiParsing ? "Extracting..." : "Extract Details"}
            </button>
          </div>
          {aiPreview && (
            <div className="mt-2 text-xs font-bold text-[#0b3b82]">
              Please review and confirm the pre-filled fields below before clicking Send Request.
            </div>
          )}
        </div>

        <div className="mt-6 rounded-2xl bg-white border border-slate-100 shadow-[0_18px_50px_rgba(2,6,23,0.12)] p-7 md:p-8">
          {donor && (
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 pb-6 border-b border-slate-100">
              <div className="flex items-start gap-4">
                <BloodBadge value={donor.bloodGroup} />
                <div>
                  <div className="text-xs font-extrabold text-slate-600">SELECTED DONOR</div>
                  <div className="text-2xl font-extrabold text-slate-900">{donor.name}</div>
                  <div className="mt-1 text-slate-600 inline-flex items-center gap-2">
                    <FaMapMarkerAlt className="text-slate-500" />
                    {donor.city || donor.location || "Unknown"}
                  </div>
                </div>
              </div>

              <div className="inline-flex items-center gap-2 rounded-full px-4 py-2 bg-[#0b3b82]/10 text-[#0b3b82] font-extrabold">
                <FaTint />
                Needed: {form.bloodGroup}
              </div>
            </div>
          )}

          <form onSubmit={send} className="mt-6 space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="req-patient" className="flex items-center gap-2 text-sm font-extrabold text-slate-800">
                  <FaUserInjured className="text-slate-600" />
                  Patient Name / Reference
                </label>
                <input
                  id="req-patient"
                  name="patientName"
                  value={form.patientName}
                  onChange={(e) => setForm({ ...form, patientName: e.target.value })}
                  placeholder="Eg: Ramesh Kumar"
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:ring-4 focus:ring-[#0b3b82]/10 focus:border-[#0b3b82]"
                />
              </div>

              <div>
                <label htmlFor="req-bloodGroup" className="flex items-center gap-2 text-sm font-extrabold text-slate-800">
                  <FaTint className="text-slate-600" />
                  Required Blood Group
                </label>
                <select
                  id="req-bloodGroup"
                  name="bloodGroup"
                  value={form.bloodGroup}
                  onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:ring-4 focus:ring-[#0b3b82]/10 focus:border-[#0b3b82]"
                >
                  <option value="">Select blood group</option>
                  <option value="A+">A+</option>
                  <option value="A-">A-</option>
                  <option value="B+">B+</option>
                  <option value="B-">B-</option>
                  <option value="AB+">AB+</option>
                  <option value="AB-">AB-</option>
                  <option value="O+">O+</option>
                  <option value="O-">O-</option>
                </select>
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="req-component" className="text-sm font-extrabold text-slate-800 block">
                  Blood Component
                </label>
                <select
                  id="req-component"
                  name="component"
                  value={form.component}
                  onChange={(e) => setForm({ ...form, component: e.target.value })}
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-[#0b3b82]"
                >
                  <option value="WHOLE_BLOOD">Whole Blood</option>
                  <option value="RBC">Packed RBC</option>
                  <option value="PLATELETS">Platelets</option>
                  <option value="PLASMA">Plasma</option>
                </select>
              </div>

              <div>
                <label htmlFor="req-units" className="text-sm font-extrabold text-slate-800 block">
                  Required Units
                </label>
                <input
                  id="req-units"
                  name="unitsRequired"
                  type="number"
                  min="1"
                  max="20"
                  value={form.unitsRequired}
                  onChange={(e) => setForm({ ...form, unitsRequired: e.target.value })}
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-[#0b3b82]"
                />
              </div>

              <div>
                <label htmlFor="req-urgency" className="text-sm font-extrabold text-slate-800 block">
                  Emergency Priority
                </label>
                <select
                  id="req-urgency"
                  name="urgency"
                  value={form.urgency}
                  onChange={(e) => setForm({ ...form, urgency: e.target.value })}
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-[#0b3b82]"
                >
                  <option value="CRITICAL">CRITICAL (Immediate)</option>
                  <option value="URGENT">URGENT</option>
                  <option value="ROUTINE">ROUTINE</option>
                </select>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="req-hospital" className="flex items-center gap-2 text-sm font-extrabold text-slate-800">
                  <FaHospital className="text-slate-600" />
                  Hospital Name
                </label>
                <input
                  id="req-hospital"
                  name="hospitalName"
                  value={form.hospitalName}
                  onChange={(e) => setForm({ ...form, hospitalName: e.target.value })}
                  placeholder="Eg: Madurai Government Hospital"
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-[#0b3b82]"
                />
              </div>

              <div>
                <label htmlFor="req-hospitalLocation" className="text-sm font-extrabold text-slate-800 block">
                  Hospital Location / Area
                </label>
                <input
                  id="req-hospitalLocation"
                  name="hospitalLocation"
                  value={form.hospitalLocation}
                  onChange={(e) => setForm({ ...form, hospitalLocation: e.target.value })}
                  placeholder="Eg: Goripalayam"
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-[#0b3b82]"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="req-city" className="text-sm font-extrabold text-slate-800 block">
                  City
                </label>
                <input
                  id="req-city"
                  name="city"
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  placeholder="Eg: Madurai"
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-[#0b3b82]"
                />
              </div>

              <div>
                <label htmlFor="req-pincode" className="text-sm font-extrabold text-slate-800 block">
                  Pincode
                </label>
                <input
                  id="req-pincode"
                  name="pincode"
                  value={form.pincode}
                  onChange={(e) => setForm({ ...form, pincode: e.target.value })}
                  placeholder="e.g. 625020"
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-[#0b3b82]"
                />
              </div>

              <div>
                <label htmlFor="req-date" className="text-sm font-extrabold text-slate-800 block">
                  Required Date
                </label>
                <input
                  id="req-date"
                  name="requiredDate"
                  type="date"
                  value={form.requiredDate}
                  onChange={(e) => setForm({ ...form, requiredDate: e.target.value })}
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-[#0b3b82]"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="req-contactName" className="text-sm font-extrabold text-slate-800 block">
                  Contact Person
                </label>
                <input
                  id="req-contactName"
                  name="contactName"
                  value={form.contactName}
                  onChange={(e) => setForm({ ...form, contactName: e.target.value })}
                  placeholder="Attender / Coordinator name"
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-[#0b3b82]"
                />
              </div>

              <div>
                <label htmlFor="req-contactPhone" className="text-sm font-extrabold text-slate-800 block">
                  Contact Phone (kept private)
                </label>
                <input
                  id="req-contactPhone"
                  name="contactPhone"
                  value={form.contactPhone}
                  onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
                  placeholder="10-digit phone"
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-[#0b3b82]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="req-notes" className="text-sm font-extrabold text-slate-800 block">
                Additional Notes
              </label>
              <textarea
                id="req-notes"
                name="notes"
                rows={2}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Ward / Blood bank counter details..."
                className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-[#0b3b82]"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={fetchRecommendations}
                disabled={recLoading}
                className="rounded-xl px-5 py-3 font-extrabold text-[#0b3b82] bg-[#eef6ff] hover:opacity-95 inline-flex items-center justify-center gap-2"
              >
                <FaRobot />
                {recLoading ? "Analyzing Matches..." : "AI Match & Explain Donors"}
              </button>

              <button
                disabled={loading}
                className="rounded-xl px-5 py-3 font-extrabold text-white bg-gradient-to-r from-[#c0162f] to-[#9d0b26] hover:opacity-95 shadow-[0_16px_40px_rgba(193,22,47,0.25)] disabled:opacity-60 inline-flex items-center justify-center gap-2"
              >
                <FaPaperPlane />
                {loading ? "Sending..." : "Send Request"}
              </button>
            </div>

            <button
              type="button"
              onClick={() => nav("/donors")}
              className="w-full rounded-xl px-5 py-3 font-extrabold border border-slate-200 text-slate-900 hover:bg-slate-50 inline-flex items-center justify-center gap-2"
            >
              <FaArrowLeft />
              Back to Donors
            </button>
          </form>

          {recommendations && (
            <div className="mt-8 rounded-2xl border border-blue-100 bg-[#eef6ff] p-5 space-y-3">
              <div className="font-extrabold text-[#0b3b82] text-sm">
                Compatible Groups ({recommendations.compatibleGroups?.join(", ")}) — {recommendations.candidates?.length || 0} candidate(s)
              </div>
              {recommendations.aiSummary && (
                <div className="text-xs text-slate-800 whitespace-pre-wrap bg-white rounded-xl p-3 border border-blue-100">
                  {recommendations.aiSummary}
                </div>
              )}
              <div className="text-[11px] text-slate-600">{recommendations.disclaimer}</div>
            </div>
          )}

          {createdResult && (
            <div className="mt-8 rounded-2xl border border-slate-100 p-6 bg-gradient-to-br from-[#fff1f3] to-white">
              <div className="text-sm font-extrabold text-slate-700">Request Created & Broadcasted</div>
              <div className="mt-1 text-slate-600 text-sm">
                Request Code: <span className="font-extrabold text-[#0b3b82]">{createdResult.requestCode}</span> • Notified{" "}
                <b>{createdResult.matchedCount || 0}</b> matching donor(s)
              </div>

              <div className="mt-5 flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={() => nav("/dashboard")}
                  className="flex-1 rounded-xl px-5 py-3 font-extrabold text-white bg-gradient-to-r from-[#0b3b82] to-[#0a2f66] hover:opacity-95 shadow-sm inline-flex items-center justify-center gap-2"
                >
                  <FaPhoneAlt />
                  Track in Requester Dashboard
                </button>

                <button
                  type="button"
                  onClick={() => nav("/donors")}
                  className="flex-1 rounded-xl px-5 py-3 font-extrabold border border-slate-200 text-slate-900 hover:bg-slate-50"
                >
                  Find Another Donor
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
