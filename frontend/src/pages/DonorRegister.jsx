import { useEffect, useState } from "react";
import api from "../api/api";
import axios from "axios";
import { toast } from "react-toastify";
import { FaHeart, FaTint, FaUser, FaMapMarkerAlt, FaPhoneAlt, FaCheckCircle } from "react-icons/fa";

async function getCityFromCoords(lat, lon) {
  const { data } = await axios.get("https://nominatim.openstreetmap.org/reverse", {
    params: { format: "json", lat, lon },
    headers: { "Accept-Language": "en" }
  });
  const a = data?.address || {};
  return a.city || a.town || a.village || a.county || a.state || "";
}

export default function DonorRegister() {
  const [form, setForm] = useState({
    name: "",
    bloodGroup: "",
    email: "",
    phone: "",
    location: ""
  });
  const [available, setAvailable] = useState(true);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const city = await getCityFromCoords(pos.coords.latitude, pos.coords.longitude);
          if (city) {
            setForm((p) => ({ ...p, location: city }));
            toast.info(`Location detected: ${city}`);
          }
        } catch {}
      },
      () => {},
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name || !form.bloodGroup || !form.email || !form.phone || !form.location) {
      toast.error("All fields required");
      return;
    }
    setLoading(true);
    try {
      await api.post("/api/donors/register", {
        ...form,
        active: available
      });
      toast.success("Donor registered successfully");
      setForm({ name: "", bloodGroup: "", email: "", phone: "", location: form.location });
      setAvailable(true);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Donor registration failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white min-h-[calc(100vh-64px)]">
      <div className="max-w-2xl mx-auto px-4 py-12">
        <div className="flex flex-col items-center text-center">
          <div className="h-12 w-12 rounded-2xl bg-[#fff1f3] flex items-center justify-center text-[#c0162f] text-xl">
            <FaHeart />
          </div>

          <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-slate-900">Become a Donor</h1>
          <p className="mt-3 text-slate-600 max-w-xl">
            Register as a blood donor and help save lives in your community. Your donation can give someone a second chance at life.
          </p>
        </div>

        <div className="mt-10 rounded-2xl bg-white border border-slate-100 shadow-[0_18px_50px_rgba(2,6,23,0.12)] p-8">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-xl bg-[#fff1f3] flex items-center justify-center text-[#c0162f]">
              <FaTint />
            </div>
            <div>
              <div className="text-xl font-extrabold text-slate-900">Donor Registration</div>
              <div className="text-slate-600 text-sm">Fill in your details to register as a blood donor</div>
            </div>
          </div>

          <form onSubmit={submit} className="mt-6 space-y-4">
            <div>
              <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
                <FaUser className="text-slate-600" />
                Full Name
              </div>
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Enter your full name"
                className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:ring-4 focus:ring-[#0b3b82]/10 focus:border-[#0b3b82]"
              />
            </div>

            <div>
              <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
                <FaTint className="text-slate-600" />
                Blood Group
              </div>
              <select
                value={form.bloodGroup}
                onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}
                className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:ring-4 focus:ring-[#0b3b82]/10 focus:border-[#0b3b82]"
              >
                <option value="">Select your blood group</option>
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
              <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
                <FaHeart className="text-slate-600" />
                Email
              </div>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="Enter your email"
                className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:ring-4 focus:ring-[#0b3b82]/10 focus:border-[#0b3b82]"
              />
            </div>

            <div>
              <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
                <FaMapMarkerAlt className="text-slate-600" />
                Location / City
              </div>
              <input
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="Enter your city or area"
                className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:ring-4 focus:ring-[#0b3b82]/10 focus:border-[#0b3b82]"
              />
            </div>

            <div>
              <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
                <FaPhoneAlt className="text-slate-600" />
                Phone Number
              </div>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="Enter your phone number"
                className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:ring-4 focus:ring-[#0b3b82]/10 focus:border-[#0b3b82]"
              />
            </div>

            <button
              type="button"
              onClick={() => setAvailable((v) => !v)}
              className={`w-full rounded-xl border px-4 py-4 flex items-center justify-between gap-3 ${
                available
                  ? "border-emerald-200 bg-emerald-50"
                  : "border-slate-200 bg-slate-50"
              }`}
            >
              <div className="flex items-center gap-3">
                <div
                  className={`h-7 w-7 rounded-full flex items-center justify-center ${
                    available ? "bg-emerald-600 text-white" : "bg-slate-300 text-white"
                  }`}
                >
                  <FaCheckCircle />
                </div>
                <div className="text-sm font-semibold text-slate-900">
                  I am available to donate blood when needed
                </div>
              </div>
              <div className="text-xs font-bold text-slate-700">
                {available ? "ON" : "OFF"}
              </div>
            </button>

            <button
              disabled={loading}
              className="w-full rounded-xl px-5 py-3 font-extrabold text-white bg-red-500 hover:opacity-95 shadow-[0_16px_40px_rgba(193,22,47,0.25)] disabled:opacity-60 inline-flex items-center justify-center gap-2"
            >
              <FaHeart />
              {loading ? "Registering..." : "Register as Donor"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
