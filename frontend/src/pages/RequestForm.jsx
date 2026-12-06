import { useLocation, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import api from "../api/api";
import { toast } from "react-toastify";
import { FaTint, FaHospital, FaUserInjured, FaMapMarkerAlt, FaPaperPlane, FaPhoneAlt, FaArrowLeft } from "react-icons/fa";

export default function RequestForm() {
  const nav = useNavigate();
  const loc = useLocation();
  const donor = loc.state?.donor;
  const bloodGroup = loc.state?.bloodGroup;

  const [form, setForm] = useState({ hospitalName: "", patientName: "" });
  const [requestId, setRequestId] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!donor || !bloodGroup) {
      toast.info("Select a donor first");
      nav("/donors");
    }
  }, [donor, bloodGroup, nav]);

  const send = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem("token");
    if (!token) {
      toast.info("Please login to request the donor");
      nav("/login");
      return;
    }
    if (!form.hospitalName.trim() || !form.patientName.trim()) {
      toast.error("Hospital and patient required");
      return;
    }
    setLoading(true);
    try {
      const { data } = await api.post(
        "/api/requests/create",
        {
          donorId: donor._id,
          hospitalName: form.hospitalName.trim(),
          patientName: form.patientName.trim(),
          bloodGroup
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setRequestId(data.requestId);
      toast.success("Request sent to donor email");
      toast.info("Donor will accept/reject using email link");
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
    <div className="bg-white min-h-[calc(100vh-64px)]">
      <div className="max-w-3xl mx-auto px-4 py-12">
        <div className="text-center">
          <div className="inline-flex items-center justify-center h-12 w-12 rounded-2xl bg-[#fff1f3] text-[#c0162f] text-xl">
            <FaTint />
          </div>
          <h1 className="mt-4 text-4xl font-extrabold tracking-tight text-slate-900">Request Blood Donor</h1>
          <p className="mt-2 text-slate-600 max-w-2xl mx-auto">
            Enter hospital and patient details. The donor will receive an email with Accept / Reject links.
          </p>
        </div>

        <div className="mt-10 rounded-2xl bg-white border border-slate-100 shadow-[0_18px_50px_rgba(2,6,23,0.12)] p-7 md:p-8">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              <BloodBadge value={donor?.bloodGroup} />
              <div>
                <div className="text-xs font-extrabold text-slate-600">REQUESTING DONOR</div>
                <div className="text-2xl font-extrabold text-slate-900">{donor?.name}</div>
                <div className="mt-1 text-slate-600 inline-flex items-center gap-2">
                  <FaMapMarkerAlt className="text-slate-500" />
                  {donor?.location || "Unknown"}
                </div>
              </div>
            </div>

            <div className="inline-flex items-center gap-2 rounded-full px-4 py-2 bg-[#0b3b82]/10 text-[#0b3b82] font-extrabold">
              <FaTint />
              Needed: {bloodGroup}
            </div>
          </div>

          <form onSubmit={send} className="mt-8 space-y-4">
            <div>
              <div className="flex items-center gap-2 text-sm font-extrabold text-slate-800">
                <span className="h-8 w-8 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-center text-slate-700">
                  <FaHospital className="text-sm" />
                </span>
                Hospital Name
              </div>
              <input
                value={form.hospitalName}
                onChange={(e) => setForm({ ...form, hospitalName: e.target.value })}
                placeholder="Eg: Apollo Hospital"
                className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:ring-4 focus:ring-[#0b3b82]/10 focus:border-[#0b3b82]"
              />
            </div>

            <div>
              <div className="flex items-center gap-2 text-sm font-extrabold text-slate-800">
                <span className="h-8 w-8 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-center text-slate-700">
                  <FaUserInjured className="text-sm" />
                </span>
                Patient Name
              </div>
              <input
                value={form.patientName}
                onChange={(e) => setForm({ ...form, patientName: e.target.value })}
                placeholder="Eg: Ramesh Kumar"
                className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:ring-4 focus:ring-[#0b3b82]/10 focus:border-[#0b3b82]"
              />
            </div>

            <button
              disabled={loading}
              className="w-full rounded-xl px-5 py-3 font-extrabold text-white bg-gradient-to-r from-[#c0162f] to-[#9d0b26] hover:opacity-95 shadow-[0_16px_40px_rgba(193,22,47,0.25)] disabled:opacity-60 inline-flex items-center justify-center gap-2"
            >
              <FaPaperPlane />
              {loading ? "Sending..." : "Send Request"}
            </button>

            <button
              type="button"
              onClick={() => nav("/donors")}
              className="w-full rounded-xl px-5 py-3 font-extrabold border border-slate-200 text-slate-900 hover:bg-slate-50 inline-flex items-center justify-center gap-2"
            >
              <FaArrowLeft />
              Back to Donors
            </button>
          </form>

          {requestId && (
            <div className="mt-8 rounded-2xl border border-slate-100 p-6 bg-gradient-to-br from-[#fff1f3] to-white">
              <div className="text-sm font-extrabold text-slate-700">Request Created</div>
              <div className="mt-1 text-slate-600 text-sm">
                Request ID: <span className="font-extrabold text-[#0b3b82]">{requestId}</span>
              </div>

              <div className="mt-5 flex flex-col sm:flex-row gap-3">
                <button
                  onClick={() => nav(`/call/${requestId}`)}
                  className="flex-1 rounded-xl px-5 py-3 font-extrabold text-white bg-gradient-to-r from-[#0b3b82] to-[#0a2f66] hover:opacity-95 shadow-sm inline-flex items-center justify-center gap-2"
                >
                  <FaPhoneAlt />
                  Open Call Simulation
                </button>

                <button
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
