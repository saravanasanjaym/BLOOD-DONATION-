import { useCallback, useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import api from "../api/api";
import { toast } from "react-toastify";
import { useSocket } from "../context/SocketContext";
import {
  FaUsers,
  FaTint,
  FaClipboardList,
  FaSyncAlt,
  FaHeart,
  FaHospital,
  FaChartBar,
  FaShieldAlt,
  FaRobot
} from "react-icons/fa";

export default function AdminDashboard() {
  const nav = useNavigate();
  const { lastRequestEvent, lastDonorEvent } = useSocket();

  const [tab, setTab] = useState("overview");
  const [data, setData] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [hospitalForm, setHospitalForm] = useState({ name: "", city: "", district: "", phone: "" });

  const getHeaders = () => {
    const token = localStorage.getItem("token");
    return token ? { Authorization: `Bearer ${token}` } : {};
  };

  const load = useCallback(async () => {
    const token = localStorage.getItem("token");
    if (!token) {
      toast.info("Please login as admin");
      nav("/admin/login");
      return;
    }
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [summaryRes, analyticsRes] = await Promise.all([
        api.get("/api/admin/summary", { headers }),
        api.get("/api/ai/analytics", { headers }).catch(() => ({ data: null }))
      ]);
      setData(summaryRes.data);
      setAnalytics(analyticsRes.data);
    } catch (e) {
      toast.error(e?.response?.data?.message || "Admin access denied");
      nav("/admin/login");
    }
  }, [nav]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (lastRequestEvent || lastDonorEvent) load();
  }, [lastRequestEvent, lastDonorEvent, load]);

  const toggleDonorVerified = async (donor) => {
    try {
      await api.patch(
        `/api/admin/donors/${donor._id}`,
        { verified: !donor.verified },
        { headers: getHeaders() }
      );
      toast.success("Donor verification updated");
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to update donor");
    }
  };

  const updateRequestStatus = async (reqId, status) => {
    try {
      await api.patch(
        `/api/admin/requests/${reqId}`,
        { status },
        { headers: getHeaders() }
      );
      toast.success(`Request marked ${status}`);
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to update request");
    }
  };

  const addHospital = async (e) => {
    e.preventDefault();
    if (!hospitalForm.name || !hospitalForm.city) return toast.error("Hospital name and city required");
    try {
      await api.post("/api/hospitals", hospitalForm, { headers: getHeaders() });
      setHospitalForm({ name: "", city: "", district: "", phone: "" });
      toast.success("Hospital added & verified");
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to add hospital");
    }
  };

  const toggleHospitalVerify = async (h) => {
    try {
      await api.patch(
        `/api/hospitals/${h._id}/verify`,
        { verified: !h.verified },
        { headers: getHeaders() }
      );
      toast.success("Hospital status updated");
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to verify hospital");
    }
  };

  const metrics = data?.metrics || {};

  return (
    <div className="min-h-[calc(100vh-64px)] bg-white">
      <div className="bg-red-500">
        <div className="max-w-6xl mx-auto px-4 py-10 text-white">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-white flex items-center justify-center text-red-500">
              <FaHeart />
            </div>
            <div>
              <div className="text-sm font-bold opacity-90">Admin Command Center</div>
              <div className="text-3xl font-extrabold">Users • Donors • Requests • Hospitals • AI Analytics</div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={load}
              className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-extrabold text-red-500 bg-white hover:opacity-95"
            >
              <FaSyncAlt /> Refresh
            </button>
            <Link
              to="/"
              className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-extrabold text-white border border-white/40 hover:bg-white/10"
            >
              Back to Home
            </Link>
          </div>
        </div>
        <div className="h-1 bg-white rounded-t-[28px]" />
      </div>

      <div className="max-w-6xl mx-auto px-4 py-8">
        {!data ? (
          <div className="text-center text-slate-600">Loading admin data...</div>
        ) : (
          <div className="space-y-8">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: "Total Donors", value: metrics.totalDonors ?? data.donors.length },
                { label: "Total Requests", value: metrics.totalRequests ?? data.requests.length },
                { label: "Active Requests", value: metrics.activeRequests ?? 0 },
                { label: "Completed", value: metrics.completedRequests ?? 0 }
              ].map((m, i) => (
                <div key={i} className="rounded-2xl border border-slate-100 shadow-sm p-5 bg-white">
                  <div className="text-xs font-bold text-slate-500 uppercase">{m.label}</div>
                  <div className="text-3xl font-extrabold text-slate-900 mt-1">{m.value}</div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-2">
              {[
                { id: "overview", label: "Overview" },
                { id: "hospitals", label: "Hospitals" },
                { id: "analytics", label: "AI Analytics" },
                { id: "security", label: "Security Alerts" }
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`rounded-xl px-4 py-2 text-sm font-extrabold ${
                    tab === t.id ? "bg-[#0b3b82] text-white" : "bg-slate-100 text-slate-800"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {tab === "overview" && (
              <div className="grid md:grid-cols-3 gap-6">
                <div className="rounded-2xl bg-white border border-slate-100 shadow-[0_18px_50px_rgba(2,6,23,0.10)] p-5">
                  <div className="flex items-center gap-2 font-extrabold text-slate-900">
                    <FaUsers className="text-[#0b3b82]" /> Users ({data.users.length})
                  </div>
                  <div className="mt-4 space-y-3 max-h-[420px] overflow-auto pr-1">
                    {data.users.map((u) => (
                      <div key={u._id} className="rounded-xl border border-slate-100 p-3">
                        <div className="font-extrabold text-slate-900">
                          {u.name} <span className="text-xs text-slate-500">{u.verified ? "(Active)" : "(Pending)"}</span>
                        </div>
                        <div className="text-sm text-slate-600">{u.email}</div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl bg-white border border-slate-100 shadow-[0_18px_50px_rgba(2,6,23,0.10)] p-5">
                  <div className="flex items-center gap-2 font-extrabold text-slate-900">
                    <FaTint className="text-[#b10d2f]" /> Donors ({data.donors.length})
                  </div>
                  <div className="mt-4 space-y-3 max-h-[420px] overflow-auto pr-1">
                    {data.donors.map((d) => (
                      <div key={d._id} className="rounded-xl border border-slate-100 p-3 flex items-center justify-between gap-2">
                        <div>
                          <div className="font-extrabold text-slate-900">
                            {d.name} <span className="text-[#b10d2f]">({d.bloodGroup})</span>
                          </div>
                          <div className="text-xs text-slate-600">
                            {d.city || d.location} • {d.active ? "Available" : "Unavailable"}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleDonorVerified(d)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-extrabold ${
                            d.verified ? "bg-emerald-600 text-white" : "bg-slate-200 text-slate-800"
                          }`}
                        >
                          {d.verified ? "Verified" : "Verify"}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl bg-white border border-slate-100 shadow-[0_18px_50px_rgba(2,6,23,0.10)] p-5">
                  <div className="flex items-center gap-2 font-extrabold text-slate-900">
                    <FaClipboardList className="text-slate-900" /> Requests ({data.requests.length})
                  </div>
                  <div className="mt-4 space-y-3 max-h-[420px] overflow-auto pr-1">
                    {data.requests.map((r) => (
                      <div key={r._id} className="rounded-xl border border-slate-100 p-3 space-y-2">
                        <div className="font-extrabold text-slate-900">
                          {r.hospitalName} • {r.patientName}
                        </div>
                        <div className="text-xs text-slate-600">
                          <span className="font-bold">{r.bloodGroup}</span> • <span className="font-extrabold">{r.status}</span>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {r.status !== "COMPLETED" && r.status !== "CANCELLED" && (
                            <button
                              type="button"
                              onClick={() => updateRequestStatus(r._id, "COMPLETED")}
                              className="text-xs font-bold px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700"
                            >
                              Complete
                            </button>
                          )}
                          {r.status === "ELIGIBLE" && (
                            <Link to={`/call/${r._id}`} className="text-xs font-extrabold text-[#0b3b82] hover:underline py-1">
                              Call Page
                            </Link>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {tab === "hospitals" && (
              <div className="grid md:grid-cols-2 gap-6">
                <form onSubmit={addHospital} className="rounded-2xl border border-slate-100 shadow-sm p-6 space-y-3">
                  <div className="font-extrabold text-slate-900 flex items-center gap-2">
                    <FaHospital className="text-[#b10d2f]" /> Add Verified Hospital
                  </div>
                  <input
                    id="hosp-name"
                    name="name"
                    value={hospitalForm.name}
                    onChange={(e) => setHospitalForm({ ...hospitalForm, name: e.target.value })}
                    placeholder="Hospital Name"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                  />
                  <input
                    id="hosp-city"
                    name="city"
                    value={hospitalForm.city}
                    onChange={(e) => setHospitalForm({ ...hospitalForm, city: e.target.value })}
                    placeholder="City"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                  />
                  <input
                    id="hosp-district"
                    name="district"
                    value={hospitalForm.district}
                    onChange={(e) => setHospitalForm({ ...hospitalForm, district: e.target.value })}
                    placeholder="District"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                  />
                  <input
                    id="hosp-phone"
                    name="phone"
                    value={hospitalForm.phone}
                    onChange={(e) => setHospitalForm({ ...hospitalForm, phone: e.target.value })}
                    placeholder="Contact Phone"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
                  />
                  <button type="submit" className="rounded-xl px-5 py-2.5 text-sm font-extrabold text-white bg-[#b10d2f]">
                    Add Hospital
                  </button>
                </form>

                <div className="rounded-2xl border border-slate-100 shadow-sm p-6 space-y-3">
                  <div className="font-extrabold text-slate-900">Hospitals ({(data.hospitals || []).length})</div>
                  {(data.hospitals || []).length === 0 ? (
                    <div className="text-sm text-slate-500">No hospitals registered yet.</div>
                  ) : (
                    (data.hospitals || []).map((h) => (
                      <div key={h._id} className="rounded-xl border border-slate-100 p-3 flex items-center justify-between">
                        <div>
                          <div className="font-extrabold text-slate-900">{h.name}</div>
                          <div className="text-xs text-slate-600">{h.city}{h.district ? `, ${h.district}` : ""}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleHospitalVerify(h)}
                          className={`px-3 py-1 rounded-lg text-xs font-extrabold ${
                            h.verified ? "bg-emerald-600 text-white" : "bg-slate-200 text-slate-800"
                          }`}
                        >
                          {h.verified ? "Verified" : "Verify"}
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {tab === "analytics" && (
              <div className="space-y-6">
                <div className="rounded-2xl border border-blue-100 bg-[#eef6ff] p-6">
                  <div className="font-extrabold text-[#0b3b82] flex items-center gap-2">
                    <FaRobot /> AI Analytics Insights (Computed from Real MongoDB Data)
                  </div>
                  <div className="mt-3 text-sm text-slate-800 whitespace-pre-wrap">
                    {analytics?.aiInsights ||
                      (analytics?.aiConfigured === false
                        ? "Configure GEMINI_API_KEY on the backend to enable Gemini natural-language insights alongside the live database charts below."
                        : "Loading insights...")}
                  </div>
                </div>

                <div className="grid md:grid-cols-3 gap-6">
                  <div className="rounded-2xl border border-slate-100 shadow-sm p-5">
                    <div className="font-extrabold text-slate-900 flex items-center gap-2">
                      <FaChartBar className="text-[#b10d2f]" /> Blood Group Distribution
                    </div>
                    <div className="mt-3 space-y-2 text-sm">
                      {(analytics?.stats?.bloodGroupDistribution || []).map((b) => (
                        <div key={b.bloodGroup} className="flex justify-between border-b border-slate-50 py-1">
                          <span className="font-bold">{b.bloodGroup}</span>
                          <span className="font-extrabold text-[#0b3b82]">{b.count}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-100 shadow-sm p-5">
                    <div className="font-extrabold text-slate-900">District Distribution</div>
                    <div className="mt-3 space-y-2 text-sm">
                      {(analytics?.stats?.districtDistribution || []).map((d) => (
                        <div key={d.district} className="flex justify-between border-b border-slate-50 py-1">
                          <span>{d.district}</span>
                          <span className="font-extrabold text-[#0b3b82]">{d.count}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-100 shadow-sm p-5">
                    <div className="font-extrabold text-slate-900">Monthly Request Trends</div>
                    <div className="mt-3 space-y-2 text-sm">
                      {(analytics?.stats?.monthlyTrends || []).map((m) => (
                        <div key={m.month} className="flex justify-between border-b border-slate-50 py-1">
                          <span>{m.month}</span>
                          <span className="font-extrabold text-slate-900">
                            {m.requests} total ({m.completed} completed)
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {tab === "security" && (
              <div className="rounded-2xl border border-slate-100 shadow-sm p-6 space-y-3">
                <div className="font-extrabold text-slate-900 flex items-center gap-2">
                  <FaShieldAlt className="text-[#b10d2f]" /> Suspicious Activity & Verification Monitor
                </div>
                {(data.suspiciousActivity || []).length === 0 ? (
                  <div className="text-sm text-emerald-700 font-semibold">
                    No suspicious OTP lockouts or unverified hospital anomalies detected.
                  </div>
                ) : (
                  (data.suspiciousActivity || []).map((a, i) => (
                    <div key={i} className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-slate-800">
                      <b>[{a.severity}] {a.type}:</b> {a.message}
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
