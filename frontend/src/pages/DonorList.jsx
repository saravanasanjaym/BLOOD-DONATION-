import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/api";
import { toast } from "react-toastify";
import { useSocket } from "../context/SocketContext";
import {
  FaTint,
  FaMapMarkerAlt,
  FaSearch,
  FaUser,
  FaClock,
  FaPhoneAlt,
  FaRobot,
  FaCheckCircle
} from "react-icons/fa";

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
  const { lastDonorEvent } = useSocket();

  const [bloodGroup, setBloodGroup] = useState("All");
  const [location, setLocation] = useState("");
  const [component, setComponent] = useState("STANDARD");
  const [aiQuery, setAiQuery] = useState("");
  const [aiFilters, setAiFilters] = useState(null);
  const [matchNotice, setMatchNotice] = useState("");
  const [donors, setDonors] = useState([]);
  const [loading, setLoading] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);

  const fetchDonors = useCallback(
    async (showEmptyToast = false) => {
      setLoading(true);
      setAiFilters(null);
      try {
        const bg = bloodGroup === "All" ? "ALL" : bloodGroup;

        if (component !== "STANDARD" && bg !== "ALL") {
          const { data } = await api.post("/api/donors/match", {
            bloodGroup: bg,
            component,
            location
          });
          const list = data.candidates || [];
          setDonors(list);
          setMatchNotice(data.disclaimer || "");
          if (showEmptyToast && list.length === 0) {
            toast.info("No compatible donors found", { toastId: "no-donors" });
          }
        } else {
          setMatchNotice("");
          const { data } = await api.get(
            `/api/donors/search?bloodGroup=${encodeURIComponent(bg)}&location=${encodeURIComponent(location)}`
          );
          const list = data.donors || [];
          setDonors(list);
          if (showEmptyToast && list.length === 0) {
            toast.info("No donors found", { toastId: "no-donors" });
          }
        }
      } catch (e) {
        toast.error(e?.response?.data?.message || "Failed to load donors");
      } finally {
        setLoading(false);
      }
    },
    [bloodGroup, location, component]
  );

  useEffect(() => {
    const delay = location ? 350 : 0;
    const timer = setTimeout(() => {
      fetchDonors(false);
    }, delay);
    return () => clearTimeout(timer);
  }, [fetchDonors, location]);

  useEffect(() => {
    if (lastDonorEvent) {
      fetchDonors(false);
    }
  }, [lastDonorEvent, fetchDonors]);

  const runAiSearch = async (e) => {
    e.preventDefault();
    if (!aiQuery.trim()) return toast.error("Enter a natural-language search query");
    setAiLoading(true);
    try {
      const { data } = await api.post("/api/ai/smart-search", { query: aiQuery.trim() });
      setDonors(data.donors || []);
      setAiFilters(data.filters || null);
      setMatchNotice("");
      if (data.filters?.bloodGroup) {
        setBloodGroup(data.filters.bloodGroup === "ALL" ? "All" : data.filters.bloodGroup);
      }
      if (data.filters?.location !== undefined) {
        setLocation(data.filters.location || "");
      }
      if (!(data.donors || []).length) {
        toast.info("No donors matched that AI search", { toastId: "no-donors" });
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "AI Smart Search failed");
    } finally {
      setAiLoading(false);
    }
  };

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
    <div className="bg-white min-h-[calc(100vh-128px)]">
      <div className="max-w-6xl mx-auto px-4 pt-10 pb-12">
        <div className="text-center">
          <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight text-slate-900">
            Find Blood Donors
          </h1>
          <p className="mt-3 text-slate-600 text-base md:text-lg max-w-3xl mx-auto">
            Search for available blood donors in your area or use AI Smart Search & component compatibility matching.
          </p>
        </div>

        <div className="mt-10 space-y-4">
          <form
            onSubmit={runAiSearch}
            className="rounded-2xl bg-[#fff1f3] border border-[#f6cfcf] p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center"
          >
            <div className="flex items-center gap-2 text-sm font-extrabold text-[#b10d2f] shrink-0">
              <FaRobot /> AI Smart Search
            </div>
            <input
              id="ai-smart-search"
              name="aiSmartSearch"
              value={aiQuery}
              onChange={(e) => setAiQuery(e.target.value)}
              placeholder='Try: "Find available A+ donors in Kovilpatti"'
              className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-[#0b3b82]"
            />
            <button
              type="submit"
              disabled={aiLoading}
              className="rounded-xl px-5 py-2.5 text-sm font-extrabold text-white bg-[#0b3b82] hover:opacity-95 disabled:opacity-60"
            >
              {aiLoading ? "Searching..." : "Ask AI Search"}
            </button>
          </form>

          {aiFilters && (
            <div className="text-xs text-slate-600 px-1">
              AI extracted filters: Blood Group <b>{aiFilters.bloodGroup}</b>
              {aiFilters.location ? <> • Location <b>{aiFilters.location}</b></> : null}
              {aiFilters.maxDistanceKm ? <> • Within <b>{aiFilters.maxDistanceKm} km</b></> : null}
            </div>
          )}

          <div className="rounded-2xl bg-white border border-slate-100 shadow-[0_18px_50px_rgba(2,6,23,0.12)] p-6 md:p-8">
            <div className="grid md:grid-cols-4 gap-4 md:gap-5 items-end">
              <div>
                <label htmlFor="search-bloodGroup" className="flex items-center gap-2 text-slate-900 font-bold">
                  <span className="inline-flex items-center justify-center h-8 w-8 rounded-xl bg-slate-50 border border-slate-100 text-slate-800">
                    <FaTint className="text-sm" />
                  </span>
                  Blood Group
                </label>

                <select
                  id="search-bloodGroup"
                  name="bloodGroup"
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
                <label htmlFor="search-component" className="text-slate-900 font-bold block mb-2">
                  Matching Mode
                </label>
                <select
                  id="search-component"
                  name="component"
                  value={component}
                  onChange={(e) => setComponent(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:ring-4 focus:ring-[#0b3b82]/10 focus:border-[#0b3b82]"
                >
                  <option value="STANDARD">Exact Filter</option>
                  <option value="WHOLE_BLOOD">Compatible Whole Blood</option>
                  <option value="RBC">Compatible Packed RBC</option>
                  <option value="PLATELETS">Compatible Platelets</option>
                  <option value="PLASMA">Compatible Plasma</option>
                </select>
              </div>

              <div>
                <label htmlFor="search-location" className="flex items-center gap-2 text-slate-900 font-bold">
                  <span className="inline-flex items-center justify-center h-8 w-8 rounded-xl bg-slate-50 border border-slate-100 text-slate-800">
                    <FaMapMarkerAlt className="text-sm" />
                  </span>
                  Location
                </label>

                <input
                  id="search-location"
                  name="location"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Enter city, district, or pincode"
                  className="mt-2 w-full rounded-xl border-2 border-[#c0162f] bg-white px-4 py-3 outline-none focus:ring-4 focus:ring-[#c0162f]/10 focus:border-[#c0162f]"
                />
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => fetchDonors(true)}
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

        {matchNotice && (
          <div className="mt-4 rounded-xl bg-[#eef6ff] border border-blue-200 px-4 py-3 text-xs text-slate-700">
            <b>Clinical Notice:</b> {matchNotice}
          </div>
        )}

        <div className="mt-10">
          <div className="text-xl font-extrabold text-slate-900">
            Found {visibleDonors.length} {visibleDonors.length === 1 ? "donor" : "donors"}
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
                        <div className="text-xl font-extrabold text-slate-900 flex items-center gap-1.5">
                          {d.name}
                          {d.verified && <FaCheckCircle className="text-[#0b3b82] text-sm" title="Verified Donor" />}
                        </div>
                        <div className="mt-1 text-slate-600 flex items-center gap-2">
                          <FaMapMarkerAlt className="text-slate-500" />
                          {d.city || d.location || "Unknown"}
                        </div>
                      </div>
                    </div>

                    <div
                      className={`px-3 py-1 rounded-full text-xs font-extrabold ${
                        available ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {available ? "Available" : "Unavailable"}
                    </div>
                  </div>

                  {d.matchScore !== undefined && (
                    <div className="mt-4 rounded-xl bg-slate-50 border border-slate-100 p-3 text-xs">
                      <div className="font-extrabold text-[#0b3b82]">Match Score: {d.matchScore}/100</div>
                      <div className="text-slate-600 mt-1">{(d.matchReasons || []).slice(0, 2).join(" • ")}</div>
                    </div>
                  )}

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
                      type="button"
                      onClick={() => onRequest(d)}
                      disabled={!available}
                      className={`flex-1 rounded-xl px-5 py-3 font-extrabold inline-flex items-center justify-center gap-2 ${
                        available
                          ? "text-white bg-red-500 hover:opacity-95"
                          : "text-white bg-[#c0162f]/40 cursor-not-allowed"
                      }`}
                    >
                      <FaPhoneAlt />
                      Request Now
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {!loading && visibleDonors.length === 0 && (
            <div className="mt-10 text-center text-slate-600">
              {bloodGroup === "All" && !location
                ? "No donors registered yet. Ask someone to register as a donor."
                : "No donors matched your current filter."}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
