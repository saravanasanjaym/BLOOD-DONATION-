import { useEffect, useState, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import api from "../api/api";
import { toast } from "react-toastify";

export default function EligibilityChecklist() {
  const [params] = useSearchParams();
  const token = params.get("token");
  const action = params.get("action");

  const [loading, setLoading] = useState(true);
  const [eligibleUI, setEligibleUI] = useState(false);
  const [answers, setAnswers] = useState({ q1: false, q2: false, q3: false, q4: false });

  const decide = useCallback(async () => {
    try {
      const { data } = await api.post("/api/requests/donor/decision", { token, action });

      if (action === "reject") {
        toast.info("You rejected the request");
        return;
      }

      if (data.status === "ACCEPTED") {
        toast.success("Accepted. Please fill checklist");
        setEligibleUI(true);
      } else {
        toast.info(data.message || "Already processed");
      }
    } catch (e) {
      toast.error(e?.response?.data?.message || "Decision failed");
    } finally {
      setLoading(false);
    }
  }, [token, action]);

  useEffect(() => {
    if (!token || !action) {
      toast.error("Invalid link");
      setLoading(false);
      return;
    }
    decide();
  }, [token, action, decide]);

  const submitChecklist = async () => {
    try {
      const { data } = await api.post("/api/requests/donor/eligibility", { token, answers });

      if (data.status === "ELIGIBLE") {
        toast.success("You are eligible");
      } else {
        toast.info("You are not eligible");
      }
    } catch (e) {
      toast.error(e?.response?.data?.message || "Checklist submit failed");
    }
  };

  if (loading) return <div className="p-10 text-center">Loading...</div>;

  if (!eligibleUI)
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-xl font-bold">Thank you for your response ❤️</div>
      </div>
    );

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
      <div className="bg-white rounded-2xl shadow p-6 max-w-md w-full">
        <h2 className="text-2xl font-extrabold text-center mb-4">Eligibility Checklist</h2>

        {["No fever in last 7 days", "No surgery recently", "Not on heavy medication", "Weight above 50kg"].map((q, i) => (
          <label key={i} className="flex items-center gap-3 mt-3">
            <input
              type="checkbox"
              checked={answers[`q${i + 1}`]}
              onChange={(e) => setAnswers({ ...answers, [`q${i + 1}`]: e.target.checked })}
            />
            {q}
          </label>
        ))}

        <button onClick={submitChecklist} className="w-full mt-6 bg-red-500 text-white py-3 rounded-xl font-bold">
          Submit
        </button>
      </div>
    </div>
  );
}
