import { Link } from "react-router-dom";
import {
  FaUserFriends,
  FaHeart,
  FaClock,
  FaMapMarkerAlt,
  FaSearch,
  FaUserPlus
} from "react-icons/fa";

export default function Home() {
  return (
    <div>
      <section className="min-h-[90vh] bg-red-500 flex flex-col items-center justify-center text-white px-6">
        <h1 className="text-5xl md:text-7xl font-extrabold leading-tight text-center">
          Find Blood Donors<br />
          <span className="opacity-90">When Every Second</span><br />
          <span className="opacity-90">Counts</span>
        </h1>

        <p className="mt-3 max-w-3xl mx-auto text-lg opacity-90 text-center">
          Connect with verified blood donors instantly Connect with verified blood donors in your area instantly. Our platform bridges the gap between donors and those in urgent need, making life-saving blood available within minutes.
        </p>

        <div className="mt-10 flex flex-col sm:flex-row justify-center gap-4">
          <Link to="/donor/register">
            <button className="flex items-center gap-2 rounded-2xl px-7 py-3 bg-white text-[#b10d2f] font-bold shadow">
              <FaUserPlus /> Become a Donor
            </button>
          </Link>

          <Link to="/donors">
            <button className="flex items-center gap-2 rounded-2xl px-7 py-3 border border-white/40 font-bold">
              <FaSearch /> Find Donors Now
            </button>
          </Link>
        </div>
      </section>

      <section className="bg-white py-20">
        <div className="max-w-6xl mx-auto px-4 text-center mb-24">
          <h2 className="text-4xl font-extrabold text-slate-900">
            Making a Difference
          </h2>

          <p className="mt-3 text-slate-600 max-w-2xl mx-auto">
            Connecting donors and patients every day.
          </p>

          <div className="mt-12 grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { icon: <FaUserFriends />, value: "5,000+", title: "Registered Donors", sub: "Active donors ready to help" },
              { icon: <FaHeart />, value: "1,200+", title: "Lives Saved", sub: "Through donations" },
              { icon: <FaClock />, value: "< 30 min", title: "Average Response", sub: "Request to donor" },
              { icon: <FaMapMarkerAlt />, value: "50+", title: "Cities Covered", sub: "Across region" }
            ].map((x, i) => (
              <div key={i} className="rounded-2xl border border-slate-100 shadow p-7 text-left">
                <div className="h-12 w-12 rounded-xl bg-[#fff1f3] flex items-center justify-center text-red-500 text-xl">
                  {x.icon}
                </div>

                <div className="mt-6 text-4xl font-extrabold text-slate-900">
                  {x.value}
                </div>

                <div className="mt-2 font-bold text-slate-900">
                  {x.title}
                </div>

                <div className="mt-2 text-slate-600">
                  {x.sub}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
