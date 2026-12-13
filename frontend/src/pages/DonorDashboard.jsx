import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/api";
import { toast } from "react-toastify";
import { useSocket } from "../context/SocketContext";
import {
  FaHeart,
  FaTint,
  FaCheckCircle,
  FaBell,
  FaHistory,
  FaEdit,
  FaSave,
  FaTimes
} from "react-icons/fa";

export default function DonorDashboard() {
  const nav = useNavigate();
  const { lastRequestEvent, notifications, connected, markAllRead } = useSocket();

  const [donor, setDonor] = useState(null);
  const [history, setHistory] = useState([]);
  const [incoming, setIncoming] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editForm, setEditForm] = useState({
    name: "",
    phone: "",
    city: "",
    district: "",
    state: "",
    pincode: "",
    address: ""
  });

  const loadData = useCallback(async () => {
    const token = localStorage.getItem("token");
    if (!token) {
      nav("/login");
      return;
    }
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [meRes, reqRes] = await Promise.all([
        api.get("/api/donors/me", { headers }),
        api.get("/api/requests/incoming", { headers })
      ]);
      const d = meRes.data.donor;
      setDonor(d);
      setHistory(meRes.data.donationHistory || []);
      setIncoming(reqRes.data.requests || []);
      setEditForm({
        name: d.name || "",
        phone: d.phone || "",
        city: d.city || d.location || "",
        district: d.district || "",
        state: d.state || "",
        pincode: d.pincode || "",
        address: d.address || ""
      });
    } catch (err) {
      toast.error(err?.response?.data?.message || "Please login as a donor");
      nav("/login");
    } finally {
      setLoading(false);
    }
  }, [nav]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (lastRequestEvent) loadData();
  }, [lastRequestEvent, loadData]);

  const toggleAvailability = async () => {
    const token = localStorage.getItem("token");
    try {
      const { data } = await api.patch(
        "/api/donors/me/availability",
        { active: !donor.active },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setDonor((prev) => ({ ...prev, active: data.active }));
      toast.success(`Availability set to ${data.active ? "Available" : "Unavailable"}`);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to update availability");
    }
  };

  const saveProfile = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem("token");
    setSaving(true);
    try {
      const { data } = await api.patch(
        "/api/donors/me",
        { ...editForm, location: editForm.city || editForm.district },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setDonor((prev) => ({ ...prev, ...data.donor }));
      setEditing(false);
      toast.success("Profile updated");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Update failed");
    } finally {
      setSaving(false);
    }
  };

  const respond = async (requestId, action) => {
    const token = localStorage.getItem("token");
    try {
      const { data } = await api.post(
        `/api/requests/${requestId}/respond`,
        { action },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success(data.message || `Request ${action}ed`);
      loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Action failed");
    }
  };

  if (loading) return <div className="p-10 text-center text-slate-600">Loading Donor Dashboard...</div>;
  if (!donor) return null;

  return (
    <div className="min-h-[calc(100vh-128px)] bg-white">
      <div className="bg-red-500">
        <div className="max-w-6xl mx-auto px-4 py-10 text-white flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-2xl bg-white flex items-center justify-center text-[#b10d2f] font-extrabold text-xl">
              {donor.bloodGroup}
            </div>
            <div>
              <div className="text-xs font-bold uppercase opacity-90 flex items-center gap-2">
                Donor Dashboard
                <span className={`inline-block h-2 w-2 rounded-full ${connected ? "bg-emerald-300" : "bg-white/40"}`} />
              </div>
              <div className="text-3xl font-extrabold">{donor.name}</div>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={toggleAvailability}
              className={`rounded-xl px-4 py-2 text-sm font-extrabold inline-flex items-center gap-2 ${
                donor.active ? "bg-emerald-600 text-white" : "bg-white text-slate-900"
              }`}
            >
              <FaCheckCircle />
              {donor.active ? "Available to Donate" : "Currently Unavailable"}
            </button>

            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              className="rounded-xl px-4 py-2 text-sm font-extrabold bg-white text-[#b10d2f] inline-flex items-center gap-2"
            >
              <FaEdit />
              {editing ? "Cancel Edit" : "Edit Profile"}
            </button>
          </div>
        </div>
        <div className="h-1 bg-white rounded-t-[28px]" />
      </div>

      <div className="max-w-6xl mx-auto px-4 py-10 space-y-8">
        {editing && (
          <form
            onSubmit={saveProfile}
            className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6 space-y-4"
          >
            <div className="font-extrabold text-slate-900 text-lg">Edit Donor Profile</div>
            <div className="grid sm:grid-cols-3 gap-4">
              <input
                id="edit-donor-name"
                name="name"
                value={editForm.name}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                placeholder="Full Name"
                className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
              />
              <input
                id="edit-donor-phone"
                name="phone"
                value={editForm.phone}
                onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                placeholder="Phone"
                className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
              />
              <input
                id="edit-donor-city"
                name="city"
                value={editForm.city}
                onChange={(e) => setEditForm({ ...editForm, city: e.target.value })}
                placeholder="City"
                className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
              />
              <input
                id="edit-donor-district"
                name="district"
                value={editForm.district}
                onChange={(e) => setEditForm({ ...editForm, district: e.target.value })}
                placeholder="District"
                className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
              />
              <input
                id="edit-donor-state"
                name="state"
                value={editForm.state}
                onChange={(e) => setEditForm({ ...editForm, state: e.target.value })}
                placeholder="State"
                className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
              />
              <input
                id="edit-donor-pincode"
                name="pincode"
                value={editForm.pincode}
                onChange={(e) => setEditForm({ ...editForm, pincode: e.target.value })}
                placeholder="Pincode"
                className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
              />
            </div>
            <input
              id="edit-donor-address"
              name="address"
              value={editForm.address}
              onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
              placeholder="Private Address / Area"
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm"
            />
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl px-5 py-2.5 text-sm font-extrabold text-white bg-[#0b3b82] inline-flex items-center gap-2"
            >
              <FaSave /> {saving ? "Saving..." : "Save Changes"}
            </button>
          </form>
        )}

        <div className="grid md:grid-cols-3 gap-6">
          <div className="rounded-2xl border border-slate-100 shadow-[0_18px_50px_rgba(2,6,23,0.08)] p-6">
            <div className="font-extrabold text-slate-900 flex items-center gap-2">
              <FaHeart className="text-[#b10d2f]" /> Profile Summary
            </div>
            <div className="mt-4 space-y-2 text-sm text-slate-600">
              <div><b>Blood Group:</b> {donor.bloodGroup}</div>
              <div><b>City:</b> {donor.city || donor.location}</div>
              {donor.district && <div><b>District:</b> {donor.district}</div>}
              {donor.pincode && <div><b>Pincode:</b> {donor.pincode}</div>}
              <div><b>Phone:</b> {donor.maskedPhone || "Protected"}</div>
              <div><b>Verified:</b> {donor.verified ? "Yes" : "Pending Admin Review"}</div>
              <div><b>Total Donations:</b> {donor.totalDonations || history.length}</div>
            </div>
          </div>

          <div className="md:col-span-2 rounded-2xl border border-slate-100 shadow-[0_18px_50px_rgba(2,6,23,0.08)] p-6">
            <div className="font-extrabold text-slate-900 flex items-center gap-2">
              <FaTint className="text-[#b10d2f]" /> Incoming Blood Requests ({incoming.length})
            </div>

            <div className="mt-4 space-y-3 max-h-96 overflow-y-auto">
              {incoming.length === 0 ? (
                <div className="text-sm text-slate-500 py-6 text-center">
                  No incoming blood requests right now. Real-time alerts will appear here immediately.
                </div>
              ) : (
                incoming.map((req) => (
                  <div key={req._id} className="rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-[#fff1f3] text-[#b10d2f]">
                          {req.bloodGroup} ({(req.component || "WHOLE_BLOOD").replace("_", " ")})
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-[#eef6ff] text-[#0b3b82]">
                          {req.urgency || "URGENT"}
                        </span>
                        <span className="text-xs font-bold text-slate-500">{req.requestCode}</span>
                      </div>
                      <div className="font-extrabold text-slate-900 mt-1">
                        {req.hospitalName} {req.city ? `• ${req.city}` : ""}
                      </div>
                      <div className="text-xs text-slate-600 mt-0.5">
                        Units: {req.unitsRequired || 1} • Status: <b>{req.status}</b>
                        {req.maskCallId ? ` • Call ID: ${req.maskCallId}` : ""}
                      </div>
                    </div>

                    {req.status === "PENDING" && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => respond(req._id, "accept")}
                          className="rounded-xl px-4 py-2 text-xs font-extrabold text-white bg-[#0b3b82] hover:opacity-95 inline-flex items-center gap-1"
                        >
                          <FaCheckCircle /> Accept
                        </button>
                        <button
                          type="button"
                          onClick={() => respond(req._id, "reject")}
                          className="rounded-xl px-4 py-2 text-xs font-extrabold text-white bg-[#b10d2f] hover:opacity-95 inline-flex items-center gap-1"
                        >
                          <FaTimes /> Decline
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-slate-100 shadow-[0_18px_50px_rgba(2,6,23,0.08)] p-6">
            <div className="flex items-center justify-between">
              <div className="font-extrabold text-slate-900 flex items-center gap-2">
                <FaBell className="text-[#0b3b82]" /> Notifications
              </div>
              {notifications.length > 0 && (
                <button type="button" onClick={markAllRead} className="text-xs font-bold text-[#0b3b82] hover:underline">
                  Mark all read
                </button>
              )}
            </div>
            <div className="mt-4 space-y-2 max-h-64 overflow-y-auto">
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

          <div className="rounded-2xl border border-slate-100 shadow-[0_18px_50px_rgba(2,6,23,0.08)] p-6">
            <div className="font-extrabold text-slate-900 flex items-center gap-2">
              <FaHistory className="text-emerald-600" /> Donation History
            </div>
            <div className="mt-4 space-y-2 max-h-64 overflow-y-auto">
              {history.length === 0 ? (
                <div className="text-sm text-slate-500">No completed donations recorded yet.</div>
              ) : (
                history.map((h) => (
                  <div key={h._id} className="rounded-xl border border-slate-100 p-3 text-xs">
                    <div className="font-extrabold text-slate-900">
                      {h.hospitalName} ({h.bloodGroup} • {h.unitsDonated} unit)
                    </div>
                    <div className="text-slate-600 mt-0.5">
                      {new Date(h.donatedAt).toLocaleDateString()} • {h.verifiedByAdmin ? "Verified" : "Logged"}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
