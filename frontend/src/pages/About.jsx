import { FaHeart, FaUsers, FaTint, FaShieldAlt } from "react-icons/fa";

export default function About() {
  return (
    <div className="bg-white min-h-[calc(100vh-64px)]">
      <div className="bg-red-500">
        <div className="max-w-6xl mx-auto px-4 py-20 text-white text-center">
          <div className="flex items-center justify-center gap-2 mb-4">
            <div className="h-10 w-10 rounded-xl bg-white flex items-center justify-center text-[#b10d2f]">
              <FaHeart />
            </div>
            <div className="text-xl font-extrabold tracking-tight">BloodDhaana</div>
          </div>

          <h1 className="text-4xl md:text-5xl font-extrabold">
            About BloodDhaana
          </h1>

          <p className="mt-4 max-w-3xl mx-auto text-white/90">
            BloodDhaana connects patients with verified blood donors instantly.
            Our mission is simple — make blood available when every second counts.
          </p>
        </div>

        <div className="h-1 bg-white rounded-t-[28px]" />
      </div>

      <div className="max-w-6xl mx-auto px-4 py-12">
        <div className="grid md:grid-cols-2 gap-10 items-center">
          <div>
            <h2 className="text-3xl font-extrabold text-slate-900">
              Saving Lives Through Technology
            </h2>

            <p className="mt-4 text-slate-600 leading-relaxed">
              BloodDhaana is designed to bridge the gap between donors and patients.
              With secure authentication, real-time donor requests, eligibility checks,
              AI matching assistance, and privacy-masked donor coordination, we ensure a fast and reliable blood donation process.
            </p>

            <p className="mt-4 text-slate-600 leading-relaxed">
              Whether you are a patient, doctor, or donor — BloodDhaana empowers
              you to take immediate action and save lives.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-2xl bg-white border border-slate-100 shadow p-6">
              <FaUsers className="text-2xl text-[#0b3b82]" />
              <div className="mt-3 font-extrabold text-slate-900">Community</div>
              <div className="text-sm text-slate-600 mt-1">
                Verified donors across cities
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-slate-100 shadow p-6">
              <FaTint className="text-2xl text-[#b10d2f]" />
              <div className="mt-3 font-extrabold text-slate-900">Fast Requests</div>
              <div className="text-sm text-slate-600 mt-1">
                Request blood in minutes
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-slate-100 shadow p-6">
              <FaShieldAlt className="text-2xl text-emerald-600" />
              <div className="mt-3 font-extrabold text-slate-900">Secure</div>
              <div className="text-sm text-slate-600 mt-1">
                OTP authentication system
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-slate-100 shadow p-6">
              <FaHeart className="text-2xl text-[#c0162f]" />
              <div className="mt-3 font-extrabold text-slate-900">Life Saving</div>
              <div className="text-sm text-slate-600 mt-1">
                Every donation matters
              </div>
            </div>
          </div>
        </div>

        <div className="mt-16 text-center">
          <h3 className="text-2xl font-extrabold text-slate-900">
            Our Vision
          </h3>

          <p className="mt-4 max-w-3xl mx-auto text-slate-600">
            To build a connected blood donation ecosystem where no life is lost
            due to lack of timely blood availability.
          </p>
        </div>
      </div>
    </div>
  );
}
