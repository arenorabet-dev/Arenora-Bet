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
  const [category, setCategory] = useState("DEPOSIT");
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
    <div className="space-y-5">
      <form onSubmit={handleSubmit} className="rounded-2xl border border-slate-800 bg-slatecard p-4 space-y-3">
        <div className="flex items-center gap-2 font-bold text-white">
          <LifeBuoy className="h-5 w-5 text-sky-400" />
          <span>24/7 Player Support</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {["DEPOSIT", "WITHDRAWAL", "GAMES", "PROMO", "OTHER"].map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
                category === c ? "bg-amber-500 text-slate-950" : "bg-obsidian-deep text-slate-300 border border-slate-800"
              }`}
            >
              {c}
            </button>
          ))}
        </div>
        <input
          value={referenceId}
          onChange={(e) => setReferenceId(e.target.value)}
          placeholder="UTR / Round / Match ID (optional)"
          className="w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3.5 py-2.5 text-sm text-white"
        />
        <input
          required
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="Subject"
          className="w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3.5 py-2.5 text-sm text-white"
        />
        <textarea
          required
          rows={3}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Describe your issue..."
          className="w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3.5 py-2.5 text-sm text-white"
        />
        <button
          disabled={busy}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 py-2.5 text-sm font-extrabold text-slate-950 disabled:opacity-40"
        >
          <Send className="h-4 w-4" /> Submit Ticket
        </button>
      </form>

      <div className="space-y-2.5">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">My Tickets ({tickets.length})</h3>
        {tickets.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-slatecard p-4 text-xs text-slate-400">
            No support tickets submitted yet.
          </div>
        ) : (
          tickets.map((t) => (
            <div key={t.id} className="rounded-2xl border border-slate-800 bg-slatecard p-4 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-white text-sm">{t.subject}</span>
                <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
                  {t.status}
                </span>
              </div>
              <div className="text-[11px] text-slate-400">
                {t.category} &bull; {formatTs(t.createdAt)}
              </div>
              <p className="text-xs text-slate-300">{t.message}</p>
              {t.adminReply && (
                <div className="mt-2 rounded-xl border border-emerald-500/30 bg-emerald-950/30 p-2.5 text-xs text-emerald-200">
                  <strong>Admin Reply:</strong> {t.adminReply}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
