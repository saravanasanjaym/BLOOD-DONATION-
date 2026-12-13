import { useState } from "react";
import { FaRobot, FaTimes, FaPaperPlane } from "react-icons/fa";
import api from "../api/api";

export default function AiChatbot() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      text: "Hi! I am the BloodDhaana AI Assistant. Ask me about blood group compatibility, how to donate, or how to submit an emergency blood request."
    }
  ]);

  const send = async (e) => {
    e.preventDefault();
    const q = input.trim();
    if (!q || loading) return;

    const nextMessages = [...messages, { role: "user", text: q }];
    setMessages(nextMessages);
    setInput("");
    setLoading(true);

    try {
      const { data } = await api.post("/api/ai/chat", {
        message: q,
        history: nextMessages.slice(-6)
      });
      setMessages((prev) => [...prev, { role: "assistant", text: data.reply }]);
    } catch (err) {
      const fallbackMsg =
        err?.response?.data?.message ||
        "AI Assistant is temporarily unavailable. For urgent medical advice, contact a hospital or licensed blood bank.";
      setMessages((prev) => [...prev, { role: "assistant", text: fallbackMsg }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-50">
      {open ? (
        <div className="w-[340px] sm:w-[380px] rounded-2xl bg-white border border-slate-200 shadow-[0_22px_70px_rgba(2,6,23,0.28)] overflow-hidden flex flex-col">
          <div className="bg-[#b10d2f] text-white px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2 font-extrabold text-sm">
              <FaRobot />
              BloodDhaana AI Assistant
            </div>
            <button
              type="button"
              aria-label="Close AI Assistant"
              onClick={() => setOpen(false)}
              className="p-1 rounded-lg hover:bg-white/15"
            >
              <FaTimes />
            </button>
          </div>

          <div className="p-3 h-72 overflow-y-auto space-y-3 bg-slate-50 text-sm">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`rounded-xl px-3 py-2 whitespace-pre-wrap ${
                  m.role === "user"
                    ? "bg-[#0b3b82] text-white ml-8"
                    : "bg-white border border-slate-200 text-slate-800 mr-6"
                }`}
              >
                {m.text}
              </div>
            ))}
            {loading && <div className="text-xs text-slate-500 px-1">Thinking...</div>}
          </div>

          <div className="px-3 py-1.5 bg-[#fff1f3] text-[11px] text-slate-700 border-t border-slate-200">
            Informational only — medical eligibility & crossmatch must be verified by a doctor or blood bank.
          </div>

          <form onSubmit={send} className="p-2 bg-white border-t border-slate-200 flex items-center gap-2">
            <input
              id="ai-chatbot-input"
              name="aiChatbotInput"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about donation or compatibility..."
              className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#0b3b82]"
            />
            <button
              type="submit"
              disabled={loading}
              aria-label="Send AI message"
              className="h-9 w-9 rounded-xl bg-[#b10d2f] text-white flex items-center justify-center hover:opacity-95 disabled:opacity-60"
            >
              <FaPaperPlane className="text-xs" />
            </button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-2 rounded-full px-4 py-3 text-sm font-extrabold text-white bg-[#0b3b82] hover:opacity-95 shadow-[0_14px_35px_rgba(11,59,130,0.35)]"
        >
          <FaRobot />
          AI Assistant
        </button>
      )}
    </div>
  );
}
