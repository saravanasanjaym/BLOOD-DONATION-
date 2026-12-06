import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { toast } from "react-toastify";
import { FaHeart, FaKey, FaArrowRight } from "react-icons/fa";

export default function AdminLogin() {
  const nav = useNavigate();
  const [key, setKey] = useState("");
  const [loading, setLoading] = useState(false);

  const login = (e) => {
    e.preventDefault();
    if (!key) return toast.error("Admin key required");
    setLoading(true);
    localStorage.setItem("adminKey", key);
    toast.success("Admin logged in");
    nav("/admin/dashboard");
    setLoading(false);
  };

  return (
    <div className="min-h-[100vh] flex items-center justify-center px-4 bg-red-500">
      <div className="w-full max-w-md text-center">
        <div className="flex items-center justify-center gap-2 text-white mb-6">
          <div className="h-10 w-10 rounded-xl bg-white flex items-center justify-center text-[#b10d2f]">
            <FaHeart />
          </div>
          <div className="text-xl font-extrabold tracking-tight">BloodLink</div>
        </div>

        <div className="rounded-2xl bg-[#fff7f8] border border-white/30 shadow-[0_22px_70px_rgba(0,0,0,0.28)] p-7 text-left">
          <div className="text-2xl font-extrabold text-slate-900 text-center">Admin Login</div>
          <div className="text-slate-600 text-sm mt-1 text-center">Enter admin key to continue</div>

          <form onSubmit={login} className="mt-6 space-y-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-extrabold text-slate-800">
                <FaKey className="text-slate-500" />
                Admin Key
              </div>
              <input
                value={key}
                onChange={(e) => setKey(e.target.value)}
                placeholder="Enter admin key"
                className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:ring-4 focus:ring-white/30 focus:border-white/70"
              />
            </div>

            <button
              disabled={loading}
              className="w-full rounded-xl px-5 py-3 font-extrabold text-white bg-red-500 hover:opacity-95 shadow-[0_16px_40px_rgba(193,22,47,0.25)] disabled:opacity-60 inline-flex items-center justify-center gap-2"
            >
              {loading ? "Entering..." : "Enter"}
              <FaArrowRight />
            </button>

            <div className="text-center text-sm text-slate-600 pt-2">
              <Link to="/" className="font-extrabold text-[#b10d2f] hover:underline">
                Back to Home
              </Link>
            </div>
          </form>
        </div>

        <div className="mt-6 text-xs text-white/80">Admin access only</div>
      </div>
    </div>
  );
}
