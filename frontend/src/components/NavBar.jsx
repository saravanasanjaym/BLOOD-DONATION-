import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import {
  FaHeart,
  FaSearch,
  FaUserCircle,
  FaSignOutAlt,
  FaBars,
  FaTimes,
  FaBell
} from "react-icons/fa";
import { useSocket } from "../context/SocketContext";

export default function NavBar({ user, setUser }) {
  const nav = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const { notifications, unreadCount, markRead, markAllRead, reconnectSocket, connected } = useSocket();

  const dashboardPath =
    user?.role === "DONOR"
      ? "/donor/dashboard"
      : user?.role === "ADMIN"
        ? "/admin/dashboard"
        : "/dashboard";

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("pendingEmail");
    localStorage.removeItem("adminKey");
    localStorage.removeItem("user");
    setUser(null);
    setMenuOpen(false);
    setNotifOpen(false);
    reconnectSocket();
    toast.info("Logged out");
    nav("/");
  };

  const linkClass = ({ isActive }) =>
    `text-sm font-semibold transition ${
      isActive ? "text-slate-900" : "text-slate-700 hover:text-slate-900"
    }`;

  return (
    <div className="sticky top-0 z-50">
      <div className="bg-[#f6cfcf] border-b border-white/40">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3" onClick={() => setMenuOpen(false)}>
            <div className="h-10 w-10 rounded-xl bg-[#b10d2f] flex items-center justify-center shadow-sm text-white">
              <FaHeart />
            </div>
            <div className="text-xl font-extrabold tracking-tight">
              <span className="text-slate-900">Blood</span>
              <span className="text-[#b10d2f]">Dhaana</span>
            </div>
          </Link>

          <div className="hidden md:flex items-center gap-7">
            <NavLink to="/donors" className={linkClass}>Find Donors</NavLink>
            <NavLink to="/donor/register" className={linkClass}>Become a Donor</NavLink>
            <NavLink to="/about" className={linkClass}>About</NavLink>
            {user && (
              <NavLink to={dashboardPath} className={linkClass}>Dashboard</NavLink>
            )}
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => nav("/donors")}
              className="hidden sm:inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-slate-900 bg-white/70 hover:bg-white border border-white/60"
            >
              <FaSearch /> Find Donors
            </button>

            {user ? (
              <div className="flex items-center gap-2 relative">
                <button
                  type="button"
                  aria-label="Notifications"
                  onClick={() => setNotifOpen((v) => !v)}
                  className="relative h-9 w-9 rounded-xl bg-white/70 hover:bg-white border border-white/60 flex items-center justify-center text-slate-800"
                >
                  <FaBell />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded-full bg-[#b10d2f] text-white text-[10px] font-extrabold flex items-center justify-center">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 top-12 w-80 rounded-2xl bg-white border border-slate-200 shadow-[0_18px_50px_rgba(2,6,23,0.18)] p-3 z-50">
                    <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                      <div className="text-xs font-extrabold text-slate-800 flex items-center gap-2">
                        Notifications
                        <span
                          className={`h-2 w-2 rounded-full ${connected ? "bg-emerald-500" : "bg-slate-300"}`}
                          title={connected ? "Live updates connected" : "Connecting"}
                        />
                      </div>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllRead}
                          className="text-xs font-bold text-[#0b3b82] hover:underline"
                        >
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="mt-2 max-h-64 overflow-y-auto space-y-2">
                      {notifications.length === 0 ? (
                        <div className="text-xs text-slate-500 py-4 text-center">No notifications yet</div>
                      ) : (
                        notifications.map((n) => (
                          <button
                            key={n._id}
                            type="button"
                            onClick={() => {
                              markRead(n._id);
                              setNotifOpen(false);
                              nav(dashboardPath);
                            }}
                            className={`w-full text-left rounded-xl p-2.5 text-xs border ${
                              n.read ? "bg-white border-slate-100" : "bg-[#fff1f3] border-[#f6cfcf]"
                            }`}
                          >
                            <div className="font-extrabold text-slate-900">{n.title}</div>
                            <div className="text-slate-600 mt-0.5">{n.message}</div>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  aria-label="Dashboard"
                  onClick={() => nav(dashboardPath)}
                  className="inline-flex items-center gap-2 rounded-xl px-2.5 sm:px-3 py-2 text-sm font-semibold text-slate-900 bg-white/70 hover:bg-white border border-white/60 shrink-0"
                >
                  <FaUserCircle className="text-xl text-[#b10d2f]" />
                  <span className="hidden sm:inline max-w-[120px] truncate">{user.name}</span>
                </button>

                <button
                  type="button"
                  onClick={logout}
                  className="hidden sm:inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white bg-red-500 hover:opacity-95 shadow-sm"
                >
                  <FaSignOutAlt /> Logout
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => nav("/login")}
                  className="hidden sm:inline-flex items-center justify-center rounded-xl px-3.5 py-2 text-sm font-semibold text-slate-900 bg-white/70 hover:bg-white border border-white/60"
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => nav("/register")}
                  className="inline-flex items-center justify-center rounded-xl px-4 py-2 text-sm font-semibold text-white bg-[#b10d2f] hover:opacity-95 shadow-sm"
                >
                  Register Now
                </button>
              </div>
            )}

            <button
              type="button"
              aria-label="Toggle navigation menu"
              onClick={() => setMenuOpen((v) => !v)}
              className="md:hidden h-9 w-9 shrink-0 rounded-xl bg-white/70 hover:bg-white border border-white/60 flex items-center justify-center text-slate-900"
            >
              {menuOpen ? <FaTimes /> : <FaBars />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div className="md:hidden bg-white border-t border-slate-200 px-4 py-3 space-y-2 shadow-lg">
            <Link to="/donors" onClick={() => setMenuOpen(false)} className="block py-2 text-sm font-bold text-slate-800">
              Find Donors
            </Link>
            <Link to="/donor/register" onClick={() => setMenuOpen(false)} className="block py-2 text-sm font-bold text-slate-800">
              Become a Donor
            </Link>
            <Link to="/about" onClick={() => setMenuOpen(false)} className="block py-2 text-sm font-bold text-slate-800">
              About
            </Link>
            {user ? (
              <>
                <div className="py-1 text-xs font-semibold text-slate-500">
                  Signed in as <span className="font-extrabold text-slate-800">{user.name}</span>
                </div>
                <Link to={dashboardPath} onClick={() => setMenuOpen(false)} className="block py-2 text-sm font-bold text-[#0b3b82]">
                  Dashboard
                </Link>
                <button
                  type="button"
                  onClick={logout}
                  className="w-full text-left py-2 text-sm font-bold text-[#b10d2f]"
                >
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link to="/login" onClick={() => setMenuOpen(false)} className="block py-2 text-sm font-bold text-slate-800">
                  Login
                </Link>
                <Link to="/register" onClick={() => setMenuOpen(false)} className="block py-2 text-sm font-bold text-[#b10d2f]">
                  Register Now
                </Link>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
