import { useState } from "react";
import { LifeBuoy, Send } from "lucide-react";
import { SupportTicket, UserProfile, formatTs } from "../types";
import { createSupportTicket } from "../services/playerFirestore";

interface Props {
  profile: UserProfile;
  tickets: SupportTicket[];
  notify: (msg: string, isError?: boolean) => void;
}

export function SupportTab({ profile, tickets, notify }: Props) {
  const [category, setCategory] = useState("TOURNAMENTS");
  const [referenceId, setReferenceId] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await createSupportTicket({
        userName: profile.name,
        category,
        referenceId,
        subject,
        message
      });
      setReferenceId("");
      setSubject("");
      setMessage("");
      notify("Support ticket submitted.");
    } catch (err) {
      notify((err as Error).message, true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <form onSubmit={handleSubmit} className="gaming-card p-4 space-y-3">
        <div className="flex items-center gap-2 font-display text-sm font-bold text-white">
          <LifeBuoy className="h-5 w-5 text-[#7C83FF]" />
          <span>24/7 Player Support</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {["TOURNAMENTS", "MINI GAMES", "DEPOSIT / WITHDRAW", "ACCOUNT", "OTHER"].map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={`rounded-xl px-3 py-1.5 text-[11px] font-bold transition ${
                category === c
                  ? "bg-[#7C83FF] text-white"
                  : "bg-[#15123A] text-[#8F8CB8] border border-white/[0.06]"
              }`}
            >
              {c}
            </button>
          ))}
        </div>
        <input
          value={referenceId}
          onChange={(e) => setReferenceId(e.target.value)}
          placeholder="Match / Round / Promo ID (optional)"
          className="w-full rounded-xl border border-white/10 bg-[#15123A] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#7C83FF]"
        />
        <input
          required
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="Subject"
          className="w-full rounded-xl border border-white/10 bg-[#15123A] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#7C83FF]"
        />
        <textarea
          required
          rows={3}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Describe your question..."
          className="w-full rounded-xl border border-white/10 bg-[#15123A] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#7C83FF]"
        />
        <button
          disabled={busy}
          className="touch-target flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#7C83FF] to-[#A855F7] py-3 font-display text-xs font-extrabold text-white disabled:opacity-40 gaming-glow-btn"
        >
          <Send className="h-4 w-4" /> Submit Ticket
        </button>
      </form>

      <div className="space-y-2.5">
        <h3 className="font-display text-xs font-bold uppercase tracking-wider text-[#8F8CB8]">
          My Tickets ({tickets.length})
        </h3>
        {tickets.length === 0 ? (
          <div className="gaming-card p-5 text-xs text-[#8F8CB8]">
            No support tickets submitted yet.
          </div>
        ) : (
          tickets.map((t) => (
            <div key={t.id} className="gaming-card p-4 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-white text-sm">{t.subject}</span>
                <span className="rounded-full bg-[#7C83FF]/20 px-2.5 py-0.5 text-[10px] font-bold text-[#7C83FF]">
                  {t.status}
                </span>
              </div>
              <div className="text-[11px] text-[#8F8CB8]">
                {t.category} &bull; {formatTs(t.createdAt)}
              </div>
              <p className="text-xs text-white/85">{t.message}</p>
              {t.adminReply && (
                <div className="mt-2 rounded-xl border border-[#22C55E]/30 bg-[#22C55E]/10 p-2.5 text-xs text-[#22C55E]">
                  <strong>Arenora Support:</strong> {t.adminReply}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
