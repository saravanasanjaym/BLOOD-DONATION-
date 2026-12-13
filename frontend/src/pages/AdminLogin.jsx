import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { toast } from "react-toastify";
import api from "../api/api";
import { useSocket } from "../context/SocketContext";
import { FaHeart, FaKey, FaArrowRight, FaEnvelope, FaLock } from "react-icons/fa";

export default function AdminLogin({ setUser }) {
  const nav = useNavigate();
  const { reconnectSocket } = useSocket();
  const [mode, setMode] = useState("key");
  const [key, setKey] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const login = async (e) => {
    e.preventDefault();
    if (mode === "key" && !key) return toast.error("Admin key required");
    if (mode === "credentials" && (!email || !password)) return toast.error("Email and password required");

    setLoading(true);
    try {
      const payload = mode === "key" ? { adminKey: key } : { email, password };
      const { data } = await api.post("/api/admin/login", payload);
      localStorage.setItem("token", data.token);
      localStorage.removeItem("adminKey");
      const adminUser = {
        id: data.admin?.id || "env-admin",
        name: data.admin?.name || "Admin",
        email: data.admin?.email || "admin@blooddhaana",
        role: "ADMIN"
      };
      localStorage.setItem("user", JSON.stringify(adminUser));
      if (setUser) setUser(adminUser);
      reconnectSocket();
      toast.success("Admin logged in");
      nav("/admin/dashboard");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Admin access denied");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[100vh] flex items-center justify-center px-4 bg-red-500">
      <div className="w-full max-w-md text-center">
        <div className="flex items-center justify-center gap-2 text-white mb-6">
          <div className="h-10 w-10 rounded-xl bg-white flex items-center justify-center text-[#b10d2f]">
            <FaHeart />
          </div>
          <div className="text-xl font-extrabold tracking-tight">BloodDhaana</div>
        </div>

        <div className="rounded-2xl bg-[#fff7f8] border border-white/30 shadow-[0_22px_70px_rgba(0,0,0,0.28)] p-7 text-left">
          <div className="text-2xl font-extrabold text-slate-900 text-center">Admin Login</div>
          <div className="text-slate-600 text-sm mt-1 text-center">Authenticate with Admin Key or Admin Account</div>

          <div className="mt-4 grid grid-cols-2 gap-2 p-1 rounded-xl bg-white border border-slate-200">
            <button
              type="button"
              onClick={() => setMode("key")}
              className={`py-2 rounded-lg text-xs font-extrabold ${mode === "key" ? "bg-red-500 text-white" : "text-slate-700"}`}
            >
              Admin Key
            </button>
            <button
              type="button"
              onClick={() => setMode("credentials")}
              className={`py-2 rounded-lg text-xs font-extrabold ${mode === "credentials" ? "bg-red-500 text-white" : "text-slate-700"}`}
            >
              Admin Email
            </button>
          </div>

          <form onSubmit={login} className="mt-6 space-y-4">
            {mode === "key" ? (
              <div>
                <label htmlFor="admin-key" className="flex items-center gap-2 text-xs font-extrabold text-slate-800">
                  <FaKey className="text-slate-500" />
                  Admin Key
                </label>
                <input
                  id="admin-key"
                  name="adminKey"
                  type="password"
                  value={key}
                  onChange={(e) => setKey(e.target.value)}
                  placeholder="Enter admin key"
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:ring-4 focus:ring-white/30 focus:border-white/70"
                />
              </div>
            ) : (
              <>
                <div>
                  <label htmlFor="admin-email" className="flex items-center gap-2 text-xs font-extrabold text-slate-800">
                    <FaEnvelope className="text-slate-500" />
                    Admin Email
                  </label>
                  <input
                    id="admin-email"
                    name="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter admin email"
                    className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="admin-password" className="flex items-center gap-2 text-xs font-extrabold text-slate-800">
                    <FaLock className="text-slate-500" />
                    Password
                  </label>
                  <input
                    id="admin-password"
                    name="password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none"
                  />
                </div>
              </>
            )}

            <button
              disabled={loading}
              className="w-full rounded-xl px-5 py-3 font-extrabold text-white bg-red-500 hover:opacity-95 shadow-[0_16px_40px_rgba(193,22,47,0.25)] disabled:opacity-60 inline-flex items-center justify-center gap-2"
            >
              {loading ? "Verifying..." : "Enter"}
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
