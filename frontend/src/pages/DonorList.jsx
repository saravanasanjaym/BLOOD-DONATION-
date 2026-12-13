import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/api";
import { toast } from "react-toastify";
import { FaTint, FaMapMarkerAlt, FaSearch, FaUser, FaClock, FaPhoneAlt } from "react-icons/fa";

function timeAgo(dateStr) {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "—";

  const diff = Date.now() - d.getTime();
  const sec = Math.floor(diff / 1000);
  if (sec < 5) return "just now";
  if (sec < 60) return `${sec}s ago`;

  const min = Math.floor(sec / 60);
  if (min < 60) return `${min} min ago`;

  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} hr ago`;

  const days = Math.floor(hr / 24);
  if (days < 7) return `${days} day${days > 1 ? "s" : ""} ago`;

  return d.toLocaleDateString();
}

export default function DonorList() {
  const nav = useNavigate();
  const [bloodGroup, setBloodGroup] = useState("All");
  const [location, setLocation] = useState("");
  const [donors, setDonors] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchDonors = useCallback(async () => {
    setLoading(true);
    try {
      const bg = bloodGroup === "All" ? "ALL" : bloodGroup;
      const { data } = await api.get(
        `/api/donors/search?bloodGroup=${encodeURIComponent(bg)}&location=${encodeURIComponent(location)}`
      );
      setDonors(data.donors || []);
      if (!(data.donors || []).length) toast.info("No donors found");
    } catch (e) {
      toast.error(e?.response?.data?.message || "Failed to load donors");
    } finally {
      setLoading(false);
    }
  }, [bloodGroup, location]);

  useEffect(() => {
    const delay = location ? 300 : 0;
    const timer = setTimeout(() => {
      fetchDonors();
    }, delay);
    return () => clearTimeout(timer);
  }, [fetchDonors, location]);


  const visibleDonors = useMemo(() => donors, [donors]);

  const onRequest = (d) => {
    const token = localStorage.getItem("token");
    if (!token) {
      toast.info("Please login to request the donor");
      nav("/login");
      return;
    }
    toast.info(`Requesting ${d.name}`);
    nav("/request", {
      state: {
        donor: d,
        bloodGroup: bloodGroup === "All" ? d.bloodGroup : bloodGroup
      }
    });
  };

  const BloodBadge = ({ value }) => (
    <div className="h-16 w-16 rounded-2xl bg-red-500 flex items-center justify-center text-white font-extrabold text-xl shadow-sm">
      {value || "—"}
    </div>
  );

  return (
    <div className="bg-white">
      <div className="max-w-6xl mx-auto px-4 pt-10 pb-6">
        <div className="text-center">
          <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight text-slate-900">
            Find Blood Donors
          </h1>
          <p className="mt-3 text-slate-600 text-base md:text-lg max-w-3xl mx-auto">
            Search for available blood donors in your area. Connect directly with donors and get the help you need when every second counts.
          </p>
        </div>

        <div className="mt-10">
          <div className="rounded-2xl bg-white border border-slate-100 shadow-[0_18px_50px_rgba(2,6,23,0.12)] p-6 md:p-8">
            <div className="grid md:grid-cols-3 gap-4 md:gap-6 items-end">
              <div>
                <div className="flex items-center gap-2 text-slate-900 font-bold">
                  <span className="inline-flex items-center justify-center h-8 w-8 rounded-xl bg-slate-50 border border-slate-100 text-slate-800">
                    <FaTint className="text-sm" />
                  </span>
                  Blood Group
                </div>

                <select
                  value={bloodGroup}
                  onChange={(e) => setBloodGroup(e.target.value)}
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:ring-4 focus:ring-[#0b3b82]/10 focus:border-[#0b3b82]"
                >
                  <option value="All">All Blood Groups</option>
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

              <div>
                <div className="flex items-center gap-2 text-slate-900 font-bold">
                  <span className="inline-flex items-center justify-center h-8 w-8 rounded-xl bg-slate-50 border border-slate-100 text-slate-800">
                    <FaMapMarkerAlt className="text-sm" />
                  </span>
                  Location
                </div>

                <input
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Enter city or area"
                  className="mt-2 w-full rounded-xl border-2 border-[#c0162f] bg-white px-4 py-3 outline-none focus:ring-4 focus:ring-[#c0162f]/10 focus:border-[#c0162f]"
                />
              </div>

              <div className="md:pl-2">
                <button
                  onClick={fetchDonors}
                  disabled={loading}
                  className="w-full rounded-xl px-5 py-3 font-extrabold text-white bg-red-500 hover:opacity-95 shadow-[0_16px_40px_rgba(193,22,47,0.25)] disabled:opacity-60 inline-flex items-center justify-center gap-2"
                >
                  <FaSearch />
                  {loading ? "Searching..." : "Search Donors"}
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-12">
          <div className="text-xl font-extrabold text-slate-900">
            Found {visibleDonors.length} donors
          </div>

          <div className="mt-6 grid lg:grid-cols-3 md:grid-cols-2 gap-6">
            {visibleDonors.map((d) => {
              const available = d.active !== false;

              return (
                <div
                  key={d._id}
                  className="rounded-2xl bg-white border border-slate-100 shadow-[0_18px_50px_rgba(2,6,23,0.10)] p-6"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-4">
                      <BloodBadge value={d.bloodGroup} />
                      <div>
                        <div className="text-xl font-extrabold text-slate-900">{d.name}</div>
                        <div className="mt-1 text-slate-600 flex items-center gap-2">
                          <FaMapMarkerAlt className="text-slate-500" />
                          {d.location || "Unknown"}
                        </div>
                      </div>
                    </div>

                    <div
                      className={`px-3 py-1 rounded-full text-xs font-extrabold ${available ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-700"
                        }`}
                    >
                      {available ? "Available" : "Unavailable"}
                    </div>
                  </div>

                  <div className="mt-6 grid grid-cols-2 gap-4 text-sm">
                    <div className="flex items-center gap-2 text-slate-600">
                      <FaUser className="text-slate-500" />
                      Blood Group: <span className="font-extrabold text-slate-900">{d.bloodGroup}</span>
                    </div>

                    <div className="flex items-center gap-2 text-slate-600 justify-end">
                      <FaClock className="text-slate-500" />
                      Last: {timeAgo(d.updatedAt)}
                    </div>
                  </div>

                  <div className="mt-6 flex items-center gap-3">
                    <button
                      onClick={() => {
                        if (d.status === "ELIGIBLE") {
                          nav(`/call/${localStorage.getItem("eligibleRequestId")}`);
                        } else {
                          onRequest(d);
                        }
                      }}
                      disabled={!available}
                      className={`flex-1 rounded-xl px-5 py-3 font-extrabold inline-flex items-center justify-center gap-2 ${available
                        ? "text-white bg-red-500 hover:opacity-95"
                        : "text-white bg-[#c0162f]/40 cursor-not-allowed"
                        }`}
                    >
                      <FaPhoneAlt />
                      {d.status === "ELIGIBLE" ? "Call Now" : "Request Now"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {!loading && visibleDonors.length === 0 && (
            <div className="mt-10 text-center text-slate-600">
              No donors yet. Ask someone to register as a donor.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
