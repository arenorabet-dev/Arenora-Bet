import { ArrowDownLeft, ArrowUpRight, Dices, Flame, Megaphone, Palette, Sparkles, Trophy } from "lucide-react";
import { Announcement, Tournament, UserProfile, formatInr } from "../types";

export type PlayGameSection = "FREE_FIRE" | "BIG_SMALL" | "COLOR_PREDICTION" | "NUMBER_DRAW";

interface Props {
  profile: UserProfile;
  announcements: Announcement[];
  tournaments: Tournament[];
  onOpenWallet: (mode: "DEPOSIT" | "WITHDRAW") => void;
  onOpenGame: (game: PlayGameSection) => void;
}

export function HomeTab({ profile, announcements, tournaments, onOpenWallet, onOpenGame }: Props) {
  const totalBalance = (profile.depositBalance || 0) + (profile.winningBalance || 0);
  const liveBanners = announcements.filter((a) => a.active);
  const upcomingTournaments = tournaments.filter((t) => t.status === "UPCOMING" || t.status === "LIVE").slice(0, 4);

  return (
    <div className="space-y-5">
      {/* Real INR Wallet Hero */}
      <div className="rounded-3xl border border-amber-500/30 bg-gradient-to-br from-slatecard via-slatecard to-slate-elevated p-5 shadow-xl space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Total Playable Cash
            </div>
            <div className="mt-1 text-3xl font-black tabular-nums text-white">
              {formatInr(totalBalance, true)}
            </div>
          </div>
          <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 text-[11px] font-bold text-emerald-300">
            INR &amp; Crypto Ready
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2 rounded-2xl border border-slate-800 bg-obsidian-deep/80 p-3 text-xs">
          <div>
            <div className="text-slate-400">Deposit</div>
            <div className="font-bold tabular-nums text-white">{formatInr(profile.depositBalance)}</div>
          </div>
          <div>
            <div className="text-slate-400">Winning</div>
            <div className="font-bold tabular-nums text-emerald-300">{formatInr(profile.winningBalance)}</div>
          </div>
          <div>
            <div className="text-slate-400">Bonus</div>
            <div className="font-bold tabular-nums text-amber-300">{formatInr(profile.bonusBalance)}</div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            onClick={() => onOpenWallet("DEPOSIT")}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-amber-500 py-2.5 text-sm font-extrabold text-slate-950 hover:bg-amber-400"
          >
            <ArrowDownLeft className="h-4 w-4" /> Deposit INR
          </button>
          <button
            onClick={() => onOpenWallet("WITHDRAW")}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 py-2.5 text-sm font-extrabold text-emerald-300 hover:bg-emerald-500/25"
          >
            <ArrowUpRight className="h-4 w-4" /> Withdraw
          </button>
        </div>
      </div>

      {/* Live Admin Offer Banners & Announcements */}
      {liveBanners.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
            <Megaphone className="h-4 w-4" />
            <span>Offers &amp; Announcements</span>
          </div>
          <div className="space-y-2.5">
            {liveBanners.map((b) => (
              <div
                key={b.id}
                className="overflow-hidden rounded-2xl border border-amber-500/30 bg-slatecard"
              >
                {b.imageBase64 && (
                  <img
                    src={`data:image/jpeg;base64,${b.imageBase64}`}
                    alt={b.title}
                    className="max-h-44 w-full object-cover"
                  />
                )}
                <div className="p-3.5 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-300 border border-sky-500/30">
                      {b.bannerType || "OFFER"}
                    </span>
                    <div className="font-bold text-white text-sm">{b.title}</div>
                  </div>
                  <p className="text-xs text-slate-300">{b.message}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Quick Arena Launch Grid */}
      <div className="space-y-2.5">
        <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
          Arenora Games
        </div>
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={() => onOpenGame("FREE_FIRE")}
            className="rounded-2xl border border-amber-500/35 bg-slatecard p-4 text-left hover:border-amber-400 transition space-y-1.5"
          >
            <Flame className="h-6 w-6 text-amber-400" />
            <div className="font-extrabold text-white text-sm">Free Fire Rooms</div>
            <div className="text-[11px] text-slate-400">Solo / Duo / Squad INR Prizes</div>
          </button>

          <button
            onClick={() => onOpenGame("BIG_SMALL")}
            className="rounded-2xl border border-sky-500/35 bg-slatecard p-4 text-left hover:border-sky-400 transition space-y-1.5"
          >
            <Sparkles className="h-6 w-6 text-sky-400" />
            <div className="font-extrabold text-white text-sm">Big / Small 3-Min</div>
            <div className="text-[11px] text-slate-400">Big/Small 1.95x &bull; Numbers 9x</div>
          </button>

          <button
            onClick={() => onOpenGame("COLOR_PREDICTION")}
            className="rounded-2xl border border-emerald-500/35 bg-slatecard p-4 text-left hover:border-emerald-400 transition space-y-1.5"
          >
            <Palette className="h-6 w-6 text-emerald-400" />
            <div className="font-extrabold text-white text-sm">Color Win 3-Min</div>
            <div className="text-[11px] text-slate-400">Green/Red 2x &bull; Violet 4.5x</div>
          </button>

          <button
            onClick={() => onOpenGame("NUMBER_DRAW")}
            className="rounded-2xl border border-slate-700 bg-slatecard p-4 text-left hover:border-amber-400 transition space-y-1.5"
          >
            <Dices className="h-6 w-6 text-amber-300" />
            <div className="font-extrabold text-white text-sm">Gali / Disawar</div>
            <div className="text-[11px] text-slate-400">00–99 Super Jodi (90x)</div>
          </button>
        </div>
      </div>

      {/* Upcoming Tournaments */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">
            <Trophy className="h-4 w-4 text-amber-400" />
            <span>Featured Free Fire Matches</span>
          </div>
          <button
            onClick={() => onOpenGame("FREE_FIRE")}
            className="text-xs font-bold text-amber-400 hover:underline"
          >
            View All
          </button>
        </div>
        {upcomingTournaments.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-slatecard p-4 text-xs text-slate-400">
            New Free Fire custom rooms are scheduled daily. Check Play tab shortly!
          </div>
        ) : (
          <div className="space-y-2.5">
            {upcomingTournaments.map((t) => (
              <div
                key={t.id}
                onClick={() => onOpenGame("FREE_FIRE")}
                className="cursor-pointer overflow-hidden rounded-2xl border border-slate-800 bg-slatecard hover:border-amber-500/40 transition"
              >
                {t.bannerImageBase64 && (
                  <img
                    src={`data:image/jpeg;base64,${t.bannerImageBase64}`}
                    alt={t.title}
                    className="max-h-36 w-full object-cover"
                  />
                )}
                <div className="p-3.5 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-white text-sm">{t.title}</div>
                    <div className="text-xs text-slate-400">
                      {t.mode} &bull; {t.mapName} &bull; {t.startTimeLabel}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-extrabold text-emerald-300">{formatInr(t.prizePool)} Prize</div>
                    <div className="text-[11px] text-amber-300">Entry {formatInr(t.entryFee)}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
