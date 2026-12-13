import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import api from "../api/api";
import { useSocket } from "../context/SocketContext";
import { FaHeart, FaArrowRight } from "react-icons/fa";

export default function VerifyOtp({ setUser }) {
  const nav = useNavigate();
  const { reconnectSocket } = useSocket();
  const email = useMemo(() => localStorage.getItem("pendingEmail") || "", []);

  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [loading, setLoading] = useState(false);
  const [seconds, setSeconds] = useState(20);

  useEffect(() => {
    if (!email) {
      toast.info("Enter email first");
      nav("/login");
    }
  }, [email, nav]);

  useEffect(() => {
    if (seconds <= 0) return;
    const t = setInterval(() => setSeconds((s) => s - 1), 1000);
    return () => clearInterval(t);
  }, [seconds]);

  const otpValue = otp.join("");

  const onChange = (i, v) => {
    const x = v.replace(/\D/g, "").slice(0, 1);
    const copy = [...otp];
    copy[i] = x;
    setOtp(copy);
    if (x && i < 5) {
      const next = document.getElementById(`otp-${i + 1}`);
      if (next) next.focus();
    }
  };

  const verify = async (e) => {
    e.preventDefault();
    if (otpValue.length !== 6) return toast.error("Enter 6-digit OTP");

    setLoading(true);
    try {
      const { data } = await api.post("/api/auth/verify-otp", { email, otp: otpValue });
      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(data.user));
      localStorage.removeItem("pendingEmail");
      setUser(data.user);
      reconnectSocket();
      toast.success("Login success");
      const redirect = localStorage.getItem("redirectAfterLogin");
      if (redirect) {
        localStorage.removeItem("redirectAfterLogin");
        nav(redirect);
      } else {
        nav("/");
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "Verification failed");
    } finally {
      setLoading(false);
    }
  };

  const resend = useCallback(async () => {
    if (!email) return;
    try {
      await api.post("/api/auth/login-otp", { email });
      setSeconds(20);
      toast.success("OTP resent");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Resend failed");
    }
  }, [email]);

  return (
    <div className="min-h-screen flex items-center justify-center px-4 bg-gradient-to-br from-[#c0162f] via-[#b10d2f] to-[#a00b28]">
      <div className="w-full max-w-md text-center">
        <div className="flex items-center justify-center gap-2 text-white mb-6">
          <div className="h-10 w-10 rounded-xl bg-white flex items-center justify-center text-[#b10d2f]">
            <FaHeart />
          </div>
          <div className="text-xl font-extrabold tracking-tight">BloodDhaana</div>
        </div>

        <div className="rounded-2xl bg-[#fff7f8] border border-white/30 shadow-[0_22px_70px_rgba(0,0,0,0.28)] p-7">
          <div className="text-2xl font-extrabold text-slate-900">Verify OTP</div>
          <div className="text-slate-600 text-sm mt-1">Enter the 6-digit code sent to your email</div>

          <form onSubmit={verify} className="mt-6">
            <div className="flex items-center justify-center gap-2">
              {otp.map((v, i) => (
                <input
                  key={i}
                  id={`otp-${i}`}
                  name={`otp-${i}`}
                  value={v}
                  onChange={(e) => onChange(i, e.target.value)}
                  className="h-12 w-12 text-center text-lg font-extrabold rounded-xl border border-slate-200 bg-white outline-none focus:ring-4 focus:ring-white/30"
                />
              ))}
            </div>

            <button
              disabled={loading}
              className="w-full mt-6 rounded-xl px-5 py-3 font-extrabold text-white bg-gradient-to-r from-[#c0162f] to-[#9d0b26] hover:opacity-95 shadow-[0_16px_40px_rgba(193,22,47,0.25)] disabled:opacity-60 inline-flex items-center justify-center gap-2"
            >
              {loading ? "Verifying..." : "Verify & Continue"}
              <FaArrowRight />
            </button>

            <div className="mt-5 text-sm text-slate-700">
              {seconds > 0 ? (
                <>Resend OTP in <span className="font-extrabold">{seconds}s</span></>
              ) : (
                <button type="button" onClick={resend} className="font-extrabold text-[#b10d2f] hover:underline">
                  Resend OTP
                </button>
              )}
            </div>
          </form>
        </div>

        <button onClick={() => nav("/")} className="mt-6 text-xs text-white/90 hover:underline">
          ← Back to Home
        </button>
      </div>
    </div>
  );
}
