import { useCallback, useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import api from "../api/api";
import { toast } from "react-toastify";
import { FaUsers, FaTint, FaClipboardList, FaSyncAlt, FaHeart } from "react-icons/fa";

export default function AdminDashboard() {
  const nav = useNavigate();
  const [data, setData] = useState(null);
  const key = localStorage.getItem("adminKey");

  const load = useCallback(async () => {
    try {
      const res = await api.get("/api/admin/summary", { headers: { "x-admin-key": key } });
      setData(res.data);
      toast.success("Admin summary loaded");
    } catch (e) {
      toast.error(e?.response?.data?.message || "Admin access denied");
      nav("/admin/login");
    }
  }, [key, nav]);

  useEffect(() => {
    if (!key) {
      toast.info("Please login as admin");
      nav("/admin/login");
      return;
    }
    load();
  }, [key, nav, load]);

  return (
    <div className="min-h-[calc(100vh-64px)] bg-white">
      <div className="bg-red-500">
        <div className="max-w-6xl mx-auto px-4 py-10 text-white">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-white flex items-center justify-center text-red-500">
              <FaHeart />
            </div>
            <div>
              <div className="text-sm font-bold opacity-90">Admin Monitor</div>
              <div className="text-3xl font-extrabold">Users • Donors • Requests</div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <button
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

      <div className="max-w-6xl mx-auto px-4 py-10">
        {!data ? (
          <div className="text-center text-slate-600">Loading admin data...</div>
        ) : (
          <div className="grid md:grid-cols-3 gap-6">
            <div className="rounded-2xl bg-white border border-slate-100 shadow-[0_18px_50px_rgba(2,6,23,0.10)] p-5">
              <div className="flex items-center gap-2 font-extrabold text-slate-900">
                <FaUsers className="text-[#0b3b82]" /> Users
              </div>
              <div className="mt-4 space-y-3 max-h-[420px] overflow-auto pr-1">
                {data.users.map((u) => (
                  <div key={u._id} className="rounded-xl border border-slate-100 p-3">
                    <div className="font-extrabold text-slate-900">
                      {u.name} <span className="">{u.verified ? "(Active)" : "(Pending Verification)"}</span>
                    </div>
                    <div className="text-sm text-slate-600">{u.email}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-slate-100 shadow-[0_18px_50px_rgba(2,6,23,0.10)] p-5">
              <div className="flex items-center gap-2 font-extrabold text-slate-900">
                <FaTint className="text-[#b10d2f]" /> Donors
              </div>
              <div className="mt-4 space-y-3 max-h-[420px] overflow-auto pr-1">
                {data.donors.map((d) => (
                  <div key={d._id} className="rounded-xl border border-slate-100 p-3">
                    <div className="font-extrabold text-slate-900">
                      {d.name} <span className="text-[#b10d2f]">({d.bloodGroup})</span>
                    </div>
                    <div className="text-sm text-slate-600">{d.location}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-slate-100 shadow-[0_18px_50px_rgba(2,6,23,0.10)] p-5">
              <div className="flex items-center gap-2 font-extrabold text-slate-900">
                <FaClipboardList className="text-slate-900" /> Requests
              </div>
              <div className="mt-4 space-y-3 max-h-[420px] overflow-auto pr-1">
                {data.requests.map((r) => (
                  <div key={r._id} className="rounded-xl border border-slate-100 p-3">
                    <div className="font-extrabold text-slate-900">
                      {r.hospitalName} • {r.patientName}
                    </div>
                    <div className="text-sm text-slate-600">
                      <span className="font-bold">{r.bloodGroup}</span> •{" "}
                      <span className="font-extrabold">{r.status}</span>
                    </div>
                    {r.status === "ELIGIBLE" && (
                      <Link
                        to={`/call/${r._id}`}
                        className="inline-block mt-2 text-sm font-extrabold text-[#0b3b82] hover:underline"
                      >
                        Open Call Simulation
                      </Link>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
