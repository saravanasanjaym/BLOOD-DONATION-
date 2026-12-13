import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/api";
import { toast } from "react-toastify";
import { useSocket } from "../context/SocketContext";
import {
  FaClipboardList,
  FaPlus,
  FaPhoneAlt,
  FaCheckCircle,
  FaTimesCircle,
  FaBell,
  FaSearch
} from "react-icons/fa";

export default function RequesterDashboard() {
  const nav = useNavigate();
  const { lastRequestEvent, notifications, connected, markAllRead } = useSocket();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadRequests = useCallback(async () => {
    const token = localStorage.getItem("token");
    if (!token) {
      nav("/login");
      return;
    }
    try {
      const { data } = await api.get("/api/requests/my", {
        headers: { Authorization: `Bearer ${token}` }
      });
      setRequests(data.requests || []);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to load your requests");
      if (err?.response?.status === 401) nav("/login");
    } finally {
      setLoading(false);
    }
  }, [nav]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  useEffect(() => {
    if (lastRequestEvent) loadRequests();
  }, [lastRequestEvent, loadRequests]);

  const updateStatus = async (id, action) => {
    const token = localStorage.getItem("token");
    try {
      await api.post(
        `/api/requests/${id}/${action}`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success(`Request ${action === "complete" ? "completed" : "cancelled"}`);
      loadRequests();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Action failed");
    }
  };

  if (loading) return <div className="p-10 text-center text-slate-600">Loading Requester Dashboard...</div>;

  return (
    <div className="min-h-[calc(100vh-128px)] bg-white">
      <div className="bg-red-500">
        <div className="max-w-6xl mx-auto px-4 py-10 text-white flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-bold uppercase opacity-90 flex items-center gap-2">
              Requester Dashboard
              <span className={`inline-block h-2 w-2 rounded-full ${connected ? "bg-emerald-300" : "bg-white/40"}`} />
            </div>
            <div className="text-3xl font-extrabold">Your Blood Requests & Live Responses</div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => nav("/request")}
              className="rounded-xl px-4 py-2 text-sm font-extrabold bg-white text-[#b10d2f] inline-flex items-center gap-2"
            >
              <FaPlus /> Create Blood Request
            </button>
            <button
              type="button"
              onClick={() => nav("/donors")}
              className="rounded-xl px-4 py-2 text-sm font-extrabold border border-white/40 text-white hover:bg-white/10 inline-flex items-center gap-2"
            >
              <FaSearch /> Find Matching Donors
            </button>
          </div>
        </div>
        <div className="h-1 bg-white rounded-t-[28px]" />
      </div>

      <div className="max-w-6xl mx-auto px-4 py-10 grid md:grid-cols-3 gap-6">
        <div className="md:col-span-2 rounded-2xl border border-slate-100 shadow-[0_18px_50px_rgba(2,6,23,0.08)] p-6">
          <div className="font-extrabold text-slate-900 flex items-center gap-2">
            <FaClipboardList className="text-[#b10d2f]" /> My Blood Requests ({requests.length})
          </div>

          <div className="mt-4 space-y-4">
            {requests.length === 0 ? (
              <div className="text-sm text-slate-500 py-8 text-center">
                You have not created any blood requests yet. Click "Create Blood Request" to notify compatible donors in real time.
              </div>
            ) : (
              requests.map((r) => (
                <div key={r._id} className="rounded-xl border border-slate-200 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-xs font-extrabold text-[#0b3b82]">{r.requestCode || r._id}</span>
                      <div className="font-extrabold text-slate-900 text-lg">
                        {r.hospitalName} • {r.patientName}
                      </div>
                      <div className="text-xs text-slate-600">
                        {r.bloodGroup} ({(r.component || "WHOLE_BLOOD").replace("_", " ")}) • {r.unitsRequired || 1} unit(s) • Priority:{" "}
                        <b>{r.urgency || "URGENT"}</b>
                      </div>
                    </div>

                    <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-slate-100 text-slate-900">
                      {r.status}
                    </span>
                  </div>

                  {r.donorId && (
                    <div className="text-xs text-slate-700 bg-slate-50 rounded-lg p-2.5">
                      Assigned / Accepted Donor: <b>{r.donorId.name}</b> ({r.donorId.bloodGroup}) • {r.donorId.city || r.donorId.location}
                      {r.maskCallId ? <> • Mask Call ID: <b>{r.maskCallId}</b></> : null}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    {(r.status === "ACCEPTED" || r.status === "ELIGIBLE") && (
                      <>
                        <button
                          type="button"
                          onClick={() => nav(`/call/${r._id}`)}
                          className="rounded-xl px-3.5 py-2 text-xs font-extrabold text-white bg-[#0b3b82] inline-flex items-center gap-1.5"
                        >
                          <FaPhoneAlt /> Masked Call
                        </button>
                        <button
                          type="button"
                          onClick={() => updateStatus(r._id, "complete")}
                          className="rounded-xl px-3.5 py-2 text-xs font-extrabold text-white bg-emerald-600 inline-flex items-center gap-1.5"
                        >
                          <FaCheckCircle /> Mark Completed
                        </button>
                      </>
                    )}
                    {["PENDING", "ACCEPTED", "ELIGIBLE"].includes(r.status) && (
                      <button
                        type="button"
                        onClick={() => updateStatus(r._id, "cancel")}
                        className="rounded-xl px-3.5 py-2 text-xs font-extrabold text-[#b10d2f] bg-[#fff1f3] inline-flex items-center gap-1.5"
                      >
                        <FaTimesCircle /> Cancel Request
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-100 shadow-[0_18px_50px_rgba(2,6,23,0.08)] p-6">
          <div className="flex items-center justify-between">
            <div className="font-extrabold text-slate-900 flex items-center gap-2">
              <FaBell className="text-[#0b3b82]" /> Live Notifications
            </div>
            {notifications.length > 0 && (
              <button type="button" onClick={markAllRead} className="text-xs font-bold text-[#0b3b82] hover:underline">
                Mark all read
              </button>
            )}
          </div>
          <div className="mt-4 space-y-2 max-h-96 overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="text-sm text-slate-500">No notifications yet.</div>
            ) : (
              notifications.map((n) => (
                <div key={n._id} className="rounded-xl border border-slate-100 p-3 text-xs">
                  <div className="font-extrabold text-slate-900">{n.title}</div>
                  <div className="text-slate-600 mt-0.5">{n.message}</div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
