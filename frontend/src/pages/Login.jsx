import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import api from "../api/api";
import { useSocket } from "../context/SocketContext";
import { FaHeart, FaEnvelope, FaLock, FaArrowRight } from "react-icons/fa";

export default function Login({ setUser }) {
  const nav = useNavigate();
  const loc = useLocation();
  const { reconnectSocket } = useSocket();

  const [mode, setMode] = useState("password");
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  useEffect(() => {
    const pre = loc.state?.email || localStorage.getItem("pendingEmail") || "";
    if (pre) setEmail(pre);
  }, [loc.state]);

  const submitPassword = async (e) => {
    e.preventDefault();
    if (!email.trim() || !password) return toast.error("Email and password are required");

    setLoading(true);
    try {
      const { data } = await api.post("/api/auth/login", { email: email.trim(), password });
      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(data.user));
      localStorage.removeItem("pendingEmail");
      if (setUser) setUser(data.user);
      reconnectSocket();
      toast.success("Login successful");
      const redirect = localStorage.getItem("redirectAfterLogin");
      if (redirect) {
        localStorage.removeItem("redirectAfterLogin");
        nav(redirect);
      } else {
        nav(data.user?.role === "DONOR" ? "/donor/dashboard" : "/dashboard");
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "Invalid email or password");
    } finally {
      setLoading(false);
    }
  };

  const sendOtp = async (e) => {
    e.preventDefault();
    if (!email.trim()) return toast.error("Email is required");

    setLoading(true);
    try {
      const { data } = await api.post("/api/auth/login-otp", { email: email.trim() });
      localStorage.setItem("pendingEmail", data.email || email.trim());
      toast.success("OTP sent to your email");
      nav("/verify");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Server error");
      if (err?.response?.status === 404) nav("/register", { state: { email } });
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
          <div className="text-2xl font-extrabold text-slate-900">Welcome Back</div>
          <div className="text-slate-600 text-sm mt-1">Sign in as a requester or donor</div>

          <div className="mt-4 grid grid-cols-2 gap-2 p-1 rounded-xl bg-white border border-slate-200">
            <button
              type="button"
              onClick={() => setMode("password")}
              className={`py-2 rounded-lg text-xs font-extrabold transition ${
                mode === "password" ? "bg-[#b10d2f] text-white" : "text-slate-700"
              }`}
            >
              Password Login
            </button>
            <button
              type="button"
              onClick={() => setMode("otp")}
              className={`py-2 rounded-lg text-xs font-extrabold transition ${
                mode === "otp" ? "bg-[#b10d2f] text-white" : "text-slate-700"
              }`}
            >
              Email OTP
            </button>
          </div>

          <form onSubmit={mode === "password" ? submitPassword : sendOtp} className="mt-6 space-y-4 text-left">
            <div>
              <label htmlFor="login-email" className="flex items-center gap-2 text-xs font-extrabold text-slate-800">
                <FaEnvelope className="text-slate-500" />
                Registered Email
              </label>
              <input
                id="login-email"
                name="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your registered email"
                className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:ring-4 focus:ring-white/30 focus:border-white/70"
              />
            </div>

            {mode === "password" && (
              <div>
                <label htmlFor="login-password" className="flex items-center gap-2 text-xs font-extrabold text-slate-800">
                  <FaLock className="text-slate-500" />
                  Password
                </label>
                <input
                  id="login-password"
                  name="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:ring-4 focus:ring-white/30 focus:border-white/70"
                />
              </div>
            )}

            <button
              disabled={loading}
              className="w-full mt-2 rounded-xl px-5 py-3 font-extrabold text-white bg-red-500 hover:opacity-95 shadow-[0_16px_40px_rgba(193,22,47,0.25)] disabled:opacity-60 inline-flex items-center justify-center gap-2"
            >
              {loading ? "Please wait..." : mode === "password" ? "Sign In" : "Send OTP"}
              <FaArrowRight />
            </button>

            <div className="text-center text-sm text-slate-600 pt-2">
              Don't have an account?{" "}
              <Link to="/register" className="font-extrabold text-[#b10d2f] hover:underline">
                Create Account
              </Link>
            </div>
          </form>
        </div>

        <button type="button" onClick={() => nav("/")} className="mt-6 text-xs text-white/90 hover:underline">
          ← Back to Home
        </button>
      </div>
    </div>
  );
}
