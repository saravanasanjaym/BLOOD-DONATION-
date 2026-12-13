import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../api/api";
import axios from "axios";
import { toast } from "react-toastify";
import { useSocket } from "../context/SocketContext";
import {
  FaHeart,
  FaTint,
  FaUser,
  FaMapMarkerAlt,
  FaPhoneAlt,
  FaLock,
  FaCheckCircle,
  FaCrosshairs
} from "react-icons/fa";

async function getLocationFromCoords(lat, lon) {
  const { data } = await axios.get("https://nominatim.openstreetmap.org/reverse", {
    params: { format: "json", lat, lon },
    headers: { "Accept-Language": "en" }
  });
  const a = data?.address || {};
  return {
    city: a.city || a.town || a.village || "",
    district: a.state_district || a.county || "",
    state: a.state || "",
    pincode: a.postcode || ""
  };
}

export default function DonorRegister({ setUser }) {
  const nav = useNavigate();
  const { reconnectSocket } = useSocket();

  const [form, setForm] = useState({
    name: "",
    bloodGroup: "",
    email: "",
    phone: "",
    password: "",
    age: "",
    gender: "",
    city: "",
    district: "",
    state: "",
    pincode: "",
    address: ""
  });
  const [coordinates, setCoordinates] = useState(null);
  const [available, setAvailable] = useState(true);
  const [notificationConsent, setNotificationConsent] = useState(true);
  const [detecting, setDetecting] = useState(false);
  const [loading, setLoading] = useState(false);

  const detectLocation = useCallback((silent = false) => {
    if (!navigator.geolocation) {
      if (!silent) toast.info("Geolocation is not supported in this browser");
      return;
    }
    setDetecting(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          setCoordinates({ lat, lng });
          const place = await getLocationFromCoords(lat, lng);
          setForm((p) => ({
            ...p,
            city: place.city || p.city,
            district: place.district || p.district,
            state: place.state || p.state,
            pincode: place.pincode || p.pincode
          }));
          if (!silent && (place.city || place.district)) {
            toast.info(`Location detected: ${place.city || place.district}`);
          }
        } catch {
          if (!silent) toast.info("Could not resolve city automatically; please enter manually");
        } finally {
          setDetecting(false);
        }
      },
      () => {
        setDetecting(false);
        if (!silent) toast.info("Location permission declined; please enter city manually");
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }, []);

  useEffect(() => {
    detectLocation(true);
  }, [detectLocation]);

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name || !form.bloodGroup || !form.email || !form.phone || !form.password || !form.city) {
      toast.error("Name, blood group, email, phone, password, and city are required");
      return;
    }
    if (form.password.length < 6) {
      toast.error("Password must be at least 6 characters");
      return;
    }
    if (form.age && (Number(form.age) < 18 || Number(form.age) > 65)) {
      toast.error("Donor age must be between 18 and 65");
      return;
    }

    setLoading(true);
    try {
      const { data } = await api.post("/api/donors/register", {
        ...form,
        age: form.age ? Number(form.age) : null,
        location: form.city.trim(),
        coordinates,
        active: available,
        notificationConsent
      });

      if (data.token && data.donor) {
        const donorUser = {
          id: data.donor._id,
          name: data.donor.name,
          email: form.email.trim().toLowerCase(),
          role: "DONOR",
          bloodGroup: data.donor.bloodGroup,
          city: data.donor.city
        };
        localStorage.setItem("token", data.token);
        localStorage.setItem("user", JSON.stringify(donorUser));
        if (setUser) setUser(donorUser);
        reconnectSocket();
      }

      toast.success("Donor registered successfully");
      nav("/donor/dashboard");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Donor registration failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white min-h-[calc(100vh-128px)]">
      <div className="max-w-2xl mx-auto px-4 py-12">
        <div className="flex flex-col items-center text-center">
          <div className="h-12 w-12 rounded-2xl bg-[#fff1f3] flex items-center justify-center text-[#c0162f] text-xl">
            <FaHeart />
          </div>

          <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-slate-900">Become a Donor</h1>
          <p className="mt-3 text-slate-600 max-w-xl">
            Register as a blood donor and help save lives in your community. Your private phone and street address are never shown publicly.
          </p>
        </div>

        <div className="mt-10 rounded-2xl bg-white border border-slate-100 shadow-[0_18px_50px_rgba(2,6,23,0.12)] p-8">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div className="flex items-start gap-3">
              <div className="h-10 w-10 rounded-xl bg-[#fff1f3] flex items-center justify-center text-[#c0162f]">
                <FaTint />
              </div>
              <div>
                <div className="text-xl font-extrabold text-slate-900">Donor Registration</div>
                <div className="text-slate-600 text-sm">Fill in your details to register & manage availability</div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => detectLocation(false)}
              disabled={detecting}
              className="inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-extrabold text-[#0b3b82] bg-[#eef6ff] hover:opacity-90"
            >
              <FaCrosshairs />
              {detecting ? "Detecting..." : "Detect Location"}
            </button>
          </div>

          <form onSubmit={submit} className="mt-6 space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="donor-name" className="flex items-center gap-2 text-sm font-bold text-slate-800">
                  <FaUser className="text-slate-600" />
                  Full Name
                </label>
                <input
                  id="donor-name"
                  name="name"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Enter your full name"
                  className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:ring-4 focus:ring-[#0b3b82]/10 focus:border-[#0b3b82]"
                />
              </div>

              <div>
                <label htmlFor="donor-bloodGroup" className="flex items-center gap-2 text-sm font-bold text-slate-800">
                  <FaTint className="text-slate-600" />
                  Blood Group
                </label>
                <select
                  id="donor-bloodGroup"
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

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="donor-email" className="flex items-center gap-2 text-sm font-bold text-slate-800">
                  <FaHeart className="text-slate-600" />
                  Email
                </label>
                <input
                  id="donor-email"
                  name="email"
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="Enter your email"
                  className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:ring-4 focus:ring-[#0b3b82]/10 focus:border-[#0b3b82]"
                />
              </div>

              <div>
                <label htmlFor="donor-phone" className="flex items-center gap-2 text-sm font-bold text-slate-800">
                  <FaPhoneAlt className="text-slate-600" />
                  Phone Number
                </label>
                <input
                  id="donor-phone"
                  name="phone"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="Enter 10-digit phone number"
                  className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:ring-4 focus:ring-[#0b3b82]/10 focus:border-[#0b3b82]"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="donor-password" className="flex items-center gap-2 text-sm font-bold text-slate-800">
                  <FaLock className="text-slate-600" />
                  Password
                </label>
                <input
                  id="donor-password"
                  name="password"
                  type="password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="Min 6 chars"
                  className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:ring-4 focus:ring-[#0b3b82]/10 focus:border-[#0b3b82]"
                />
              </div>

              <div>
                <label htmlFor="donor-age" className="text-sm font-bold text-slate-800 block">
                  Age (18–65)
                </label>
                <input
                  id="donor-age"
                  name="age"
                  type="number"
                  min="18"
                  max="65"
                  value={form.age}
                  onChange={(e) => setForm({ ...form, age: e.target.value })}
                  placeholder="e.g. 24"
                  className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:ring-4 focus:ring-[#0b3b82]/10 focus:border-[#0b3b82]"
                />
              </div>

              <div>
                <label htmlFor="donor-gender" className="text-sm font-bold text-slate-800 block">
                  Gender
                </label>
                <select
                  id="donor-gender"
                  name="gender"
                  value={form.gender}
                  onChange={(e) => setForm({ ...form, gender: e.target.value })}
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:ring-4 focus:ring-[#0b3b82]/10 focus:border-[#0b3b82]"
                >
                  <option value="">Select</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                  <option value="Prefer not to say">Prefer not to say</option>
                </select>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="donor-city" className="flex items-center gap-2 text-sm font-bold text-slate-800">
                  <FaMapMarkerAlt className="text-slate-600" />
                  City / Town
                </label>
                <input
                  id="donor-city"
                  name="city"
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  placeholder="Enter your city"
                  className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:ring-4 focus:ring-[#0b3b82]/10 focus:border-[#0b3b82]"
                />
              </div>

              <div>
                <label htmlFor="donor-district" className="text-sm font-bold text-slate-800 block">
                  District
                </label>
                <input
                  id="donor-district"
                  name="district"
                  value={form.district}
                  onChange={(e) => setForm({ ...form, district: e.target.value })}
                  placeholder="Enter district"
                  className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:ring-4 focus:ring-[#0b3b82]/10 focus:border-[#0b3b82]"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="donor-state" className="text-sm font-bold text-slate-800 block">
                  State
                </label>
                <input
                  id="donor-state"
                  name="state"
                  value={form.state}
                  onChange={(e) => setForm({ ...form, state: e.target.value })}
                  placeholder="Enter state"
                  className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:ring-4 focus:ring-[#0b3b82]/10 focus:border-[#0b3b82]"
                />
              </div>

              <div>
                <label htmlFor="donor-pincode" className="text-sm font-bold text-slate-800 block">
                  Pincode
                </label>
                <input
                  id="donor-pincode"
                  name="pincode"
                  value={form.pincode}
                  onChange={(e) => setForm({ ...form, pincode: e.target.value })}
                  placeholder="e.g. 628501"
                  className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:ring-4 focus:ring-[#0b3b82]/10 focus:border-[#0b3b82]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="donor-address" className="text-sm font-bold text-slate-800 block">
                Approximate Area / Address (kept private)
              </label>
              <input
                id="donor-address"
                name="address"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="Street / neighborhood (never shown in public search)"
                className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:ring-4 focus:ring-[#0b3b82]/10 focus:border-[#0b3b82]"
              />
            </div>

            <button
              type="button"
              onClick={() => setAvailable((v) => !v)}
              className={`w-full rounded-xl border px-4 py-4 flex items-center justify-between gap-3 ${
                available ? "border-emerald-200 bg-emerald-50" : "border-slate-200 bg-slate-50"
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
              <div className="text-xs font-bold text-slate-700">{available ? "ON" : "OFF"}</div>
            </button>

            <label htmlFor="donor-consent" className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                id="donor-consent"
                name="notificationConsent"
                type="checkbox"
                checked={notificationConsent}
                onChange={(e) => setNotificationConsent(e.target.checked)}
              />
              I consent to receive real-time emergency blood request notifications
            </label>

            <button
              disabled={loading}
              className="w-full rounded-xl px-5 py-3 font-extrabold text-white bg-red-500 hover:opacity-95 shadow-[0_16px_40px_rgba(193,22,47,0.25)] disabled:opacity-60 inline-flex items-center justify-center gap-2"
            >
              <FaHeart />
              {loading ? "Registering..." : "Register as Donor"}
            </button>

            <div className="text-center text-sm text-slate-600 pt-2">
              Already registered as a donor?{" "}
              <Link to="/login" className="font-extrabold text-[#b10d2f] hover:underline">
                Sign in to Donor Dashboard
              </Link>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
