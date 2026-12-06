import { Link, NavLink, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { FaHeart, FaSearch, FaUserCircle, FaSignOutAlt } from "react-icons/fa";

export default function NavBar({ user, setUser }) {
  const nav = useNavigate();

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("pendingEmail");
    localStorage.removeItem("adminKey");
    localStorage.removeItem("user");
    setUser(null);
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
          <Link to="/" className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-[#b10d2f] flex items-center justify-center shadow-sm text-white">
              <FaHeart />
            </div>
            <div className="text-xl font-extrabold tracking-tight">
              <span className="text-slate-900">Blood</span>
              <span className="text-[#b10d2f]">Dhaana</span>
            </div>
          </Link>

          <div className="hidden md:flex items-center gap-8">
            <NavLink to="/donors" className={linkClass}>Find Donors</NavLink>
            <NavLink to="/donor/register" className={linkClass}>Become a Donor</NavLink>
            <NavLink to="/about" className={linkClass}>About</NavLink>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => nav("/donors")}
              className="hidden sm:inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-slate-900 bg-white/70 hover:bg-white border border-white/60"
            >
              <FaSearch /> Find Donors
            </button>

            {user ? (
              <div className="flex items-center gap-3">
                <button
                  onClick={() => toast.info(`Logged in as ${user.name}`)}
                  className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-slate-900 bg-white/70 hover:bg-white border border-white/60"
                >
                  <FaUserCircle className="text-xl text-[#b10d2f]" />
                  <span className="max-w-[120px] truncate">{user.name}</span>
                </button>

                <button
                  onClick={logout}
                  className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white bg-red-500 hover:opacity-95 shadow-sm"
                >
                  <FaSignOutAlt /> Logout
                </button>
              </div>
            ) : (
              <button
                onClick={() => nav("/register")}
                className="inline-flex items-center justify-center rounded-xl px-4 py-2 text-sm font-semibold text-white bg-[#b10d2f] hover:opacity-95 shadow-sm"
              >
                Register Now
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
