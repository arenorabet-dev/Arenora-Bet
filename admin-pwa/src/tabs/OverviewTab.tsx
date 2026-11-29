import { useState } from "react";
import { Megaphone, Users, Wallet, Trophy, Ticket, Coins } from "lucide-react";
import { Announcement, DepositRequest, SupportTicket, Tournament, UserProfile, WithdrawalRequest, formatInr } from "../types";
import { createAnnouncement, toggleAnnouncement } from "../services/adminFirestore";

interface Props {
  users: UserProfile[];
  deposits: DepositRequest[];
  withdrawals: WithdrawalRequest[];
  tournaments: Tournament[];
  announcements: Announcement[];
  tickets: SupportTicket[];
  notify: (msg: string, isError?: boolean) => void;
}

export function OverviewTab({
  users,
  deposits,
  withdrawals,
  tournaments,
  announcements,
  tickets,
  notify
}: Props) {
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const pendingDep = deposits.filter((d) => d.status === "PENDING");
  const pendingWd = withdrawals.filter((w) => w.status === "PENDING");
  const pendingKyc = users.filter((u) => u.kycStatus === "PENDING").length;
  const openTickets = tickets.filter((t) => t.status !== "CLOSED").length;
  const totalUserBal = users.reduce(
    (sum, u) => sum + (u.depositBalance || 0) + (u.winningBalance || 0) + (u.bonusBalance || 0),
    0
  );

  async function handlePublish(e: React.FormEvent) {
    e.preventDefault();
    if (title.trim().length < 2 || message.trim().length < 2) return;
    setBusy(true);
    try {
      await createAnnouncement(title, message);
      setTitle("");
      setMessage("");
      notify("Live announcement published.");
    } catch (err) {
      notify((err as Error).message, true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-800 bg-slatecard p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Players</span>
            <Users className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-1 text-2xl font-extrabold tabular-nums text-white">{users.length}</div>
          <div className="text-xs text-amber-300">{pendingKyc} KYC pending</div>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slatecard p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Pending Cashflow</span>
            <Wallet className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-1 text-2xl font-extrabold tabular-nums text-emerald-300">
            {pendingDep.length} / {pendingWd.length}
          </div>
          <div className="text-xs text-slate-400">Dep / Withdraw queue</div>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slatecard p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>User Float</span>
            <Coins className="h-4 w-4 text-sky-400" />
          </div>
          <div className="mt-1 text-xl font-extrabold tabular-nums text-white">{formatInr(totalUserBal)}</div>
          <div className="text-xs text-slate-400">Total wallet balances</div>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slatecard p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Arena &amp; Support</span>
            <Trophy className="h-4 w-4 text-purple-400" />
          </div>
          <div className="mt-1 text-2xl font-extrabold tabular-nums text-white">{tournaments.length}</div>
          <div className="flex items-center gap-1 text-xs text-slate-400">
            <Ticket className="h-3 w-3" /> {openTickets} open tickets
          </div>
        </div>
      </div>

      <form onSubmit={handlePublish} className="rounded-2xl border border-amber-500/35 bg-slatecard p-4 space-y-3">
        <div className="flex items-center gap-2 text-base font-bold text-amber-300">
          <Megaphone className="h-5 w-5" />
          <span>Publish Live Announcement</span>
        </div>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value.slice(0, 120))}
          placeholder="Announcement Title"
          className="w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3.5 py-2.5 text-sm text-white outline-none focus:border-amber-500"
        />
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value.slice(0, 1000))}
          placeholder="Broadcast message to all Arenora players..."
          rows={2}
          className="w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3.5 py-2.5 text-sm text-white outline-none focus:border-amber-500"
        />
        <button
          disabled={busy || title.trim().length < 2 || message.trim().length < 2}
          className="w-full rounded-xl bg-amber-500 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-amber-400 disabled:opacity-50"
        >
          Publish Banner
        </button>
      </form>

      <div className="space-y-2">
        <h3 className="text-sm font-semibold text-slate-300">Announcements ({announcements.length})</h3>
        {announcements.map((a) => (
          <div key={a.id} className="flex items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slatecard p-3.5">
            <div className="min-w-0">
              <div className="font-semibold text-white">{a.title}</div>
              <div className="text-xs text-slate-400">{a.message}</div>
            </div>
            <button
              onClick={async () => {
                try {
                  await toggleAnnouncement(a.id, !a.active);
                  notify(`Banner ${!a.active ? "activated" : "paused"}.`);
                } catch (err) {
                  notify((err as Error).message, true);
                }
              }}
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${
                a.active ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40" : "bg-slate-800 text-slate-400"
              }`}
            >
              {a.active ? "LIVE" : "HIDDEN"}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
