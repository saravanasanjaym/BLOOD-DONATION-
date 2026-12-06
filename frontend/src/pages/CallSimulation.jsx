import { useEffect, useState,useCallback } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../api/api";
import { toast } from "react-toastify";
import { FaPhoneSlash } from "react-icons/fa";

export default function CallSimulation() {
  const { id } = useParams();
  const nav = useNavigate();

  const [loading, setLoading] = useState(true);
  const [request, setRequest] = useState(null);
  const [seconds, setSeconds] = useState(0);
  const [running, setRunning] = useState(true);

    const fetchRequest = useCallback(async (token) => {
  try {
    const { data } = await api.get(`/api/requests/${id}`, {
      headers: { Authorization: `Bearer ${token}` }
    });

    const r = data.request;

    if (!r) {
      toast.error("Request not found");
      nav("/donors");
      return;
    }

    setRequest(r);
  } catch (e) {
    toast.error(e?.response?.data?.message || "Request not found");
    nav("/donors");
  } finally {
    setLoading(false);
  }
}, [id, nav]);

useEffect(() => {
  const token = localStorage.getItem("token");
  if (!token) {
    nav("/login");
    return;
  }
  fetchRequest(token);
}, [fetchRequest, nav]);


  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [running]);




  const mmss = (s) => {
    const m = String(Math.floor(s / 60)).padStart(2, "0");
    const ss = String(s % 60).padStart(2, "0");
    return `${m}:${ss}`;
  };

  if (loading) return <div className="p-10 text-center">Loading...</div>;
  if (!request) return null;

  return (
    <div className="min-h-[calc(100vh-64px)] bg-red-500 flex items-center justify-center px-4">
      <div className="w-full max-w-md rounded-2xl bg-white/95 p-7 shadow-[0_22px_70px_rgba(0,0,0,0.28)]">
        <div className="text-center">
          <div className="text-xs font-extrabold text-slate-600">MASK CALL ID</div>
          <div className="mt-1 text-2xl font-extrabold text-slate-900">
            {request.maskCallId || "MASK-XXXX"}
          </div>

          <div className="mt-5 text-sm text-slate-700">
            Calling <span className="font-extrabold">{request.donorId?.name}</span>
          </div>

          <div className="mt-2 text-slate-600">
            {request.donorId?.location} • {request.donorId?.bloodGroup}
          </div>

          <div className="mt-8 text-5xl font-extrabold text-slate-900">
            {mmss(seconds)}
          </div>

          <button
            onClick={() => {
              setRunning(false);
              toast.info("Call ended");
              nav("/donors");
            }}
            className="mt-8 w-full rounded-xl px-5 py-3 font-extrabold text-white bg-red-500 hover:opacity-95 inline-flex items-center justify-center gap-2"
          >
            <FaPhoneSlash />
            End Call
          </button>
        </div>
      </div>
    </div>
  );
}
