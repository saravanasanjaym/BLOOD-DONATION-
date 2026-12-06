import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import api from "../api/api";
import { FaHeart, FaUser, FaEnvelope, FaPhoneAlt, FaArrowRight } from "react-icons/fa";

export default function Register() {
  const nav = useNavigate();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", phone: "" });

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name || !form.email || !form.phone) return toast.error("All fields required");

    setLoading(true);
    try {
      const { data } = await api.post("/api/auth/register", form);
      localStorage.setItem("pendingEmail", data.email || form.email);
      toast.success("OTP sent to your email");
      nav("/verify");
    } catch (err) {
      const msg = err?.response?.data?.message || "Registration failed";
      toast.error(msg);
      if (err?.response?.status === 409) nav("/login", { state: { email: form.email } });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 bg-gradient-to-br from-[#c0162f] via-[#b10d2f] to-[#a00b28]">
      <div className="w-full max-w-md text-center">
        <div className="flex items-center justify-center gap-2 text-white mb-6">
          <div className="h-10 w-10 rounded-xl bg-white flex items-center justify-center text-[#b10d2f]">
            <FaHeart />
          </div>
          <div className="text-xl font-extrabold tracking-tight">BloodLink</div>
        </div>

        <div className="rounded-2xl bg-[#fff7f8] border border-white/30 shadow-[0_22px_70px_rgba(0,0,0,0.28)] p-7">
          <div className="text-2xl font-extrabold text-slate-900">Create Account</div>
          <div className="text-slate-600 text-sm mt-1">New user / doctor registration</div>

          <form onSubmit={submit} className="mt-6 space-y-4 text-left">
            <div>
              <div className="flex items-center gap-2 text-xs font-extrabold text-slate-800">
                <FaUser className="text-slate-500" />
                Full Name
              </div>
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Enter your full name"
                className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:ring-4 focus:ring-white/30 focus:border-white/70"
              />
            </div>

            <div>
              <div className="flex items-center gap-2 text-xs font-extrabold text-slate-800">
                <FaEnvelope className="text-slate-500" />
                Email Address
              </div>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="Enter your email"
                className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:ring-4 focus:ring-white/30 focus:border-white/70"
              />
            </div>

            <div>
              <div className="flex items-center gap-2 text-xs font-extrabold text-slate-800">
                <FaPhoneAlt className="text-slate-500" />
                Phone Number
              </div>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="Enter your phone number"
                className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:ring-4 focus:ring-white/30 focus:border-white/70"
              />
            </div>

            <button
              disabled={loading}
              className="w-full mt-2 rounded-xl px-5 py-3 font-extrabold text-white bg-gradient-to-r from-[#c0162f] to-[#9d0b26] hover:opacity-95 shadow-[0_16px_40px_rgba(193,22,47,0.25)] disabled:opacity-60 inline-flex items-center justify-center gap-2"
            >
              {loading ? "Sending OTP..." : "Continue"}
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

        <div className="mt-6 text-xs text-white/80">
          By registering, you agree to our <span className="underline">Terms</span> and <span className="underline">Privacy</span>
        </div>
      </div>
    </div>
  );
}
