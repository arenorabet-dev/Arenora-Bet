import { useState } from "react";
import { signOut } from "firebase/auth";
import { AlertOctagon, LogOut, Send, ShieldAlert } from "lucide-react";
import { auth } from "../../firebase";
import { SupportTicket, UserProfile, formatTs } from "../../types";
import { createSupportTicket } from "../../services/playerFirestore";

interface BannedScreenProps {
  profile: UserProfile;
  tickets: SupportTicket[];
  notify: (msg: string, isError?: boolean) => void;
}

export function BannedScreen({ profile, tickets, notify }: BannedScreenProps) {
  const [subject, setSubject] = useState("Account Ban Appeal");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const appealTickets = tickets.slice(0, 5);

  async function handleSubmitAppeal(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await createSupportTicket({
        userName: profile.name,
        category: "APPEAL",
        referenceId: profile.publicId || profile.userId,
        subject,
        message
      });
      setMessage("");
      notify("Ban appeal submitted to Arenora Support.");
    } catch (err) {
      notify((err as Error).message, true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen arena-bg px-4 py-8 safe-top safe-bottom flex items-center justify-center">
      <div className="w-full max-w-md space-y-4">
        <div className="gaming-card p-6 space-y-4 border-[#EF4444]/50 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#EF4444]/20 border border-[#EF4444]/40 text-[#EF4444]">
            <AlertOctagon className="h-9 w-9" />
          </div>

          <div>
            <h1 className="font-display text-xl font-black text-white">Account Suspended</h1>
            <p className="mt-1 text-xs text-[#8F8CB8]">
              {profile.name} {profile.publicId ? `(${profile.publicId})` : ""}
            </p>
          </div>

          <div className="rounded-2xl border border-[#EF4444]/35 bg-[#15123A] p-3.5 text-left space-y-2 text-xs">
            <div className="flex items-center gap-1.5 font-bold text-[#EF4444]">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span>Restriction Reason</span>
            </div>
            <p className="text-white/90">
              {profile.banReason || "Policy Violation or 3x False Result Declarations."}
            </p>
            {(profile.wrongClaims || 0) > 0 && (
              <div className="text-[11px] font-bold text-[#FFC933]">
                Fair-Play Strikes: {profile.wrongClaims}/3
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => signOut(auth)}
            className="touch-target inline-flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#15123A] py-2.5 text-xs font-bold text-white hover:border-[#EF4444]"
          >
            <LogOut className="h-4 w-4 text-[#EF4444]" /> Sign Out
          </button>
        </div>

        <form onSubmit={handleSubmitAppeal} className="gaming-card p-4 space-y-3">
          <div className="font-display text-xs font-bold uppercase tracking-wider text-[#FFC933]">
            Appeal Ban / Contact Arenora Support
          </div>
          <input
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Appeal subject"
            className="w-full rounded-xl border border-white/10 bg-[#15123A] px-3.5 py-2.5 text-xs text-white outline-none focus:border-[#7C83FF]"
          />
          <textarea
            required
            rows={3}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Explain your case or attach tournament reference details..."
            className="w-full rounded-xl border border-white/10 bg-[#15123A] px-3.5 py-2.5 text-xs text-white outline-none focus:border-[#7C83FF]"
          />
          <button
            type="submit"
            disabled={busy}
            className="touch-target flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7C83FF] to-[#A855F7] py-2.5 font-display text-xs font-extrabold text-white disabled:opacity-40"
          >
            <Send className="h-3.5 w-3.5" /> Submit Appeal
          </button>
        </form>

        {appealTickets.length > 0 && (
          <div className="gaming-card p-4 space-y-2.5">
            <div className="text-[11px] font-bold uppercase text-[#8F8CB8]">Recent Support Replies</div>
            {appealTickets.map((t) => (
              <div key={t.id} className="rounded-xl bg-[#15123A] p-3 text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="font-bold text-white">{t.subject}</span>
                  <span className="text-[10px] font-bold text-[#7C83FF]">{t.status}</span>
                </div>
                <div className="text-[10px] text-[#8F8CB8]">{formatTs(t.createdAt)}</div>
                <p className="text-white/80">{t.message}</p>
                {t.adminReply && (
                  <div className="mt-1.5 rounded-lg bg-[#22C55E]/15 border border-[#22C55E]/30 p-2 text-[#22C55E]">
                    <strong>Arenora Support:</strong> {t.adminReply}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
