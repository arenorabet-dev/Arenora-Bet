import { Gamepad2, LifeBuoy, Trophy, Users } from "lucide-react";
import { SupportTicket, Tournament, UserProfile, WalletTransaction, formatCoins } from "../../types";
import { CoinBadgeIcon } from "../ui/GamingCard";

interface AdminDashboardProps {
  users: UserProfile[];
  tournaments: Tournament[];
  transactions: WalletTransaction[];
  tickets: SupportTicket[];
}

export function AdminDashboard({
  users,
  tournaments,
  transactions,
  tickets
}: AdminDashboardProps) {
  const liveTourneys = tournaments.filter((t) => t.status === "LIVE" || t.status === "UPCOMING").length;
  const openTickets = tickets.filter((t) => t.status !== "CLOSED").length;

  const creditTypes = new Set([
    "DEPOSIT",
    "PROMO_BONUS",
    "DAILY_REWARD",
    "TASK_REWARD",
    "SPIN_WIN",
    "QUIZ_WIN",
    "TOURNAMENT_WIN",
    "GAME_WIN",
    "REFERRAL_BONUS",
    "ADMIN_BONUS"
  ]);

  let coinsIssued = 0;
  let coinsSpent = 0;
  for (const tx of transactions) {
    const val = Number(tx.netAmount || tx.amount || 0);
    if (creditTypes.has(tx.type)) coinsIssued += val;
    else coinsSpent += val;
  }

  // Build real 7-day activity buckets from transactions
  const days: { label: string; earned: number; spent: number }[] = [];
  const now = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const key = d.toDateString();
    const label = d.toLocaleDateString("en-IN", { weekday: "short" });
    let earned = 0;
    let spent = 0;
    for (const tx of transactions) {
      const td = tx.createdAt?.toDate?.();
      if (td && td.toDateString() === key) {
        const amt = Number(tx.netAmount || tx.amount || 0);
        if (creditTypes.has(tx.type)) earned += amt;
        else spent += amt;
      }
    }
    days.push({ label, earned, spent });
  }

  const maxVal = Math.max(100, ...days.map((d) => Math.max(d.earned, d.spent)));

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          { label: "Total Players", value: String(users.length), icon: <Users className="h-4 w-4 text-[#7C83FF]" /> },
          { label: "Active Rooms", value: String(liveTourneys), icon: <Trophy className="h-4 w-4 text-[#FFC933]" /> },
          { label: "INR Credited", value: formatCoins(coinsIssued), icon: <CoinBadgeIcon className="h-4 w-4" /> },
          { label: "INR Spent", value: formatCoins(coinsSpent), icon: <Gamepad2 className="h-4 w-4 text-[#A855F7]" /> },
          { label: "Open Tickets", value: String(openTickets), icon: <LifeBuoy className="h-4 w-4 text-[#22C55E]" /> }
        ].map((card) => (
          <div key={card.label} className="gaming-card p-4 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-[#8F8CB8]">
              <span>{card.label}</span>
              {card.icon}
            </div>
            <div className="font-numbers text-2xl font-black text-white">{card.value}</div>
          </div>
        ))}
      </div>

      {/* 7-Day INR Economy Bar Chart */}
      <div className="gaming-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-display text-sm font-extrabold text-white">7-Day INR Economy</h3>
            <p className="text-xs text-[#8F8CB8]">Live INR credited vs spent across the arena</p>
          </div>
          <div className="flex items-center gap-3 text-[11px]">
            <span className="inline-flex items-center gap-1.5 text-[#22C55E]">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#22C55E]" /> Credited
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#7C83FF]">
              <span className="h-2.5 w-2.5 rounded-sm bg-[#7C83FF]" /> Spent
            </span>
          </div>
        </div>

        <div className="h-44 flex items-end justify-between gap-2 pt-4 border-b border-white/[0.06] pb-2">
          {days.map((d) => {
            const hEarned = Math.max(4, Math.round((d.earned / maxVal) * 130));
            const hSpent = Math.max(4, Math.round((d.spent / maxVal) * 130));
            return (
              <div key={d.label} className="flex-1 flex flex-col items-center gap-2">
                <div className="flex items-end gap-1 h-32">
                  <div
                    title={`Issued: ${formatCoins(d.earned)}`}
                    className="w-3 sm:w-4 rounded-t-md bg-gradient-to-t from-[#22C55E]/60 to-[#22C55E]"
                    style={{ height: `${hEarned}px` }}
                  />
                  <div
                    title={`Spent: ${formatCoins(d.spent)}`}
                    className="w-3 sm:w-4 rounded-t-md bg-gradient-to-t from-[#7C83FF]/60 to-[#7C83FF]"
                    style={{ height: `${hSpent}px` }}
                  />
                </div>
                <span className="text-[10px] font-semibold text-[#8F8CB8]">{d.label}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
