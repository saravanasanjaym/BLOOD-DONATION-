import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import api from "../api/api";
import { useSocket } from "../context/SocketContext";
import { FaHeart, FaUser, FaEnvelope, FaPhoneAlt, FaLock, FaArrowRight, FaTimes } from "react-icons/fa";

export default function Register({ setUser }) {
  const nav = useNavigate();
  const { reconnectSocket } = useSocket();
  const [loading, setLoading] = useState(false);
  const [policyModal, setPolicyModal] = useState(null);
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "" });

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim() || !form.phone.trim() || !form.password) {
      return toast.error("All fields including password are required");
    }
    if (form.password.length < 6) {
      return toast.error("Password must be at least 6 characters");
    }

    setLoading(true);
    try {
      const { data } = await api.post("/api/auth/register", {
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        password: form.password
      });

      if (data.requiresOtp) {
        localStorage.setItem("pendingEmail", data.email || form.email);
        toast.success("OTP sent to your email");
        nav("/verify");
        return;
      }

      if (data.token && data.user) {
        localStorage.setItem("token", data.token);
        localStorage.setItem("user", JSON.stringify(data.user));
        if (setUser) setUser(data.user);
        reconnectSocket();
        toast.success("Account created successfully");
        nav("/dashboard");
      }
    } catch (err) {
      const msg = err?.response?.data?.message || "Registration failed";
      toast.error(msg);
      if (err?.response?.status === 409) nav("/login", { state: { email: form.email } });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-10 bg-gradient-to-br from-[#c0162f] via-[#b10d2f] to-[#a00b28]">
      <div className="w-full max-w-md text-center">
        <div className="flex items-center justify-center gap-2 text-white mb-6">
          <div className="h-10 w-10 rounded-xl bg-white flex items-center justify-center text-[#b10d2f]">
            <FaHeart />
          </div>
          <div className="text-xl font-extrabold tracking-tight">BloodDhaana</div>
        </div>

        <div className="rounded-2xl bg-[#fff7f8] border border-white/30 shadow-[0_22px_70px_rgba(0,0,0,0.28)] p-7">
          <div className="text-2xl font-extrabold text-slate-900">Create Account</div>
          <div className="text-slate-600 text-sm mt-1">New user / hospital requester registration</div>

          <form onSubmit={submit} className="mt-6 space-y-4 text-left">
            <div>
              <label htmlFor="reg-name" className="flex items-center gap-2 text-xs font-extrabold text-slate-800">
                <FaUser className="text-slate-500" />
                Full Name
              </label>
              <input
                id="reg-name"
                name="name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Enter your full name"
                className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:ring-4 focus:ring-white/30 focus:border-white/70"
              />
            </div>

            <div>
              <label htmlFor="reg-email" className="flex items-center gap-2 text-xs font-extrabold text-slate-800">
                <FaEnvelope className="text-slate-500" />
                Email Address
              </label>
              <input
                id="reg-email"
                name="email"
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="Enter your email"
                className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:ring-4 focus:ring-white/30 focus:border-white/70"
              />
            </div>

            <div>
              <label htmlFor="reg-phone" className="flex items-center gap-2 text-xs font-extrabold text-slate-800">
                <FaPhoneAlt className="text-slate-500" />
                Phone Number
              </label>
              <input
                id="reg-phone"
                name="phone"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="Enter 10-digit phone number"
                className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:ring-4 focus:ring-white/30 focus:border-white/70"
              />
            </div>

            <div>
              <label htmlFor="reg-password" className="flex items-center gap-2 text-xs font-extrabold text-slate-800">
                <FaLock className="text-slate-500" />
                Password
              </label>
              <input
                id="reg-password"
                name="password"
                type="password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Create a password (min 6 characters)"
                className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:ring-4 focus:ring-white/30 focus:border-white/70"
              />
            </div>

            <button
              disabled={loading}
              className="w-full mt-2 rounded-xl px-5 py-3 font-extrabold text-white bg-gradient-to-r from-[#c0162f] to-[#9d0b26] hover:opacity-95 shadow-[0_16px_40px_rgba(193,22,47,0.25)] disabled:opacity-60 inline-flex items-center justify-center gap-2"
            >
              {loading ? "Creating Account..." : "Continue"}
              <FaArrowRight />
            </button>

            <div className="text-center text-sm text-slate-600 pt-2">
              Already have an account?{" "}
              <Link to="/login" className="font-extrabold text-[#b10d2f] hover:underline">
                Sign In
              </Link>
            </div>
          </form>
        </div>

        <div className="mt-6 text-xs text-white/90">
          By registering, you agree to our{" "}
          <button
            type="button"
            onClick={() => setPolicyModal("terms")}
            className="underline font-semibold hover:text-white"
          >
            Terms
          </button>{" "}
          and{" "}
          <button
            type="button"
            onClick={() => setPolicyModal("privacy")}
            className="underline font-semibold hover:text-white"
          >
            Privacy
          </button>
        </div>
      </div>

      {policyModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 text-left shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-slate-900">
                {policyModal === "terms" ? "Terms of Service" : "Privacy & Data Protection"}
              </h3>
              <button
                type="button"
                aria-label="Close dialog"
                onClick={() => setPolicyModal(null)}
                className="p-1 text-slate-500 hover:text-slate-900"
              >
                <FaTimes />
              </button>
            </div>
            <p className="mt-3 text-sm text-slate-600 leading-relaxed">
              {policyModal === "terms"
                ? "BloodDhaana coordinates voluntary blood donation requests. Preliminary ABO/Rh software matching does not replace clinical crossmatching or donor medical screening performed by qualified hospital or blood-bank personnel."
                : "Phone numbers, street addresses, and patient details are protected and never exposed in public donor search results. Notifications are sent only to consenting users and donors."}
            </p>
            <button
              type="button"
              onClick={() => setPolicyModal(null)}
              className="mt-5 w-full rounded-xl py-2.5 font-extrabold text-white bg-[#b10d2f]"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
