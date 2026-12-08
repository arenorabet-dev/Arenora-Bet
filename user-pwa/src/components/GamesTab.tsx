import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Clock,
  History,
  Lock,
  Sparkles,
  Trophy,
  Zap
} from "lucide-react";
import {
  AppConfig,
  ArenaConfig,
  GameEntry,
  GameRound,
  UserProfile,
  formatInr,
  formatTs
} from "../types";
import {
  ensureLiveLobbiesAndSettle,
  getTodayIstKey,
  placeGameEntry
} from "../services/playerFirestore";
import { PlayGameSection } from "./HomeTab";
import { CoinPill } from "./ui/CoinPill";
import { Modal } from "./ui/Modal";
import { RecentActivityTicker } from "./ui/RecentActivityTicker";

interface GamesTabProps {
  initialGame: PlayGameSection | null;
  onClearInitialGame: () => void;
  profile: UserProfile;
  appConfig: AppConfig | null;
  arenaConfig: ArenaConfig | null;
  rounds: GameRound[];
  myEntries: GameEntry[];
  onOpenWallet: () => void;
  onOpenTournaments: () => void;
  notify: (msg: string, isError?: boolean) => void;
}

function getBallStyle(digitStr: string): {
  bg: string;
  ring: string;
  labelColor: string;
  dotColors: string[];
} {
  const d = parseInt(digitStr, 10);
  if (d === 0) {
    return {
      bg: "linear-gradient(135deg, #EF4444 0%, #EF4444 50%, #A855F7 50%, #A855F7 100%)",
      ring: "ring-2 ring-[#A855F7]/70 shadow-[0_6px_18px_rgba(239,68,68,0.45)]",
      labelColor: "text-white",
      dotColors: ["#EF4444", "#A855F7"]
    };
  }
  if (d === 5) {
    return {
      bg: "linear-gradient(135deg, #22C55E 0%, #22C55E 50%, #A855F7 50%, #A855F7 100%)",
      ring: "ring-2 ring-[#A855F7]/70 shadow-[0_6px_18px_rgba(34,197,94,0.45)]",
      labelColor: "text-white",
      dotColors: ["#22C55E", "#A855F7"]
    };
  }
  if (d % 2 === 1) {
    return {
      bg: "radial-gradient(circle at 30% 25%, #86EFAC 0%, #22C55E 48%, #15803D 100%)",
      ring: "shadow-[0_6px_18px_rgba(34,197,94,0.4)]",
      labelColor: "text-white",
      dotColors: ["#22C55E"]
    };
  }
  return {
    bg: "radial-gradient(circle at 30% 25%, #FCA5A5 0%, #EF4444 48%, #B91C1C 100%)",
    ring: "shadow-[0_6px_18px_rgba(239,68,68,0.4)]",
    labelColor: "text-white",
    dotColors: ["#EF4444"]
  };
}

function OutcomeBadge({ outcome }: { outcome: string }) {
  const clean = (outcome || "").trim().toUpperCase();
  if (/^[0-9]$/.test(clean)) {
    const st = getBallStyle(clean);
    return (
      <span className="inline-flex items-center gap-1.5">
        <span
          className="inline-flex h-6 w-6 items-center justify-center rounded-full font-numbers text-xs font-black text-white shadow"
          style={{ background: st.bg }}
        >
          {clean}
        </span>
        <span className="flex gap-1">
          {st.dotColors.map((c, i) => (
            <span
              key={i}
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: c }}
            />
          ))}
        </span>
      </span>
    );
  }
  const colorMap: Record<string, string> = {
    GREEN: "bg-[#22C55E]/20 text-[#22C55E] border-[#22C55E]/40",
    RED: "bg-[#EF4444]/20 text-[#EF4444] border-[#EF4444]/40",
    VIOLET: "bg-[#A855F7]/20 text-[#C084FC] border-[#A855F7]/40",
    BIG: "bg-[#FFC933]/20 text-[#FFC933] border-[#FFC933]/40",
    SMALL: "bg-[#7C83FF]/20 text-[#7C83FF] border-[#7C83FF]/40"
  };
  const cls = colorMap[clean] || "bg-[#FFC933]/20 text-[#FFC933] border-[#FFC933]/40";
  return (
    <span className={`inline-flex items-center rounded-lg border px-2 py-0.5 font-numbers text-xs font-black ${cls}`}>
      #{clean}
    </span>
  );
}

export function GamesTab({
  initialGame,
  onClearInitialGame,
  profile,
  appConfig,
  arenaConfig,
  rounds,
  myEntries,
  onOpenWallet,
  onOpenTournaments,
  notify
}: GamesTabProps) {
  const [activeGame, setActiveGame] = useState<PlayGameSection | null>(initialGame);
  const [nowMs, setNowMs] = useState(Date.now());
  const [busy, setBusy] = useState(false);

  const [subView, setSubView] = useState<"PLAY" | "RULES" | "HISTORY">("PLAY");
  const [selectedPick, setSelectedPick] = useState<string>("BIG");
  const [baseStake, setBaseStake] = useState<number>(10);
  const [mult, setMult] = useState<number>(1);
  const [oneClickBet, setOneClickBet] = useState<boolean>(false);

  // Gali/Disawar State
  const [jodiInput, setJodiInput] = useState<Record<string, string>>({});
  const [jodiStake, setJodiStake] = useState<number>(20);

  // Bet confirmation popup (when 1-Click Bet is OFF)
  const [confirmBet, setConfirmBet] = useState<{
    round: GameRound;
    selection: string;
    stake: number;
    potentialWin: number;
  } | null>(null);

  // Auto Result Popup
  const [resultModal, setResultModal] = useState<{
    won: boolean;
    title: string;
    message: string;
    amountInr?: number;
  } | null>(null);

  // Track OPEN -> WON/LOST transitions for instant live popup
  const entryStatusRef = useRef<Map<string, string>>(new Map());
  const seededRef = useRef(false);

  useEffect(() => {
    if (!seededRef.current) {
      myEntries.forEach((e) => entryStatusRef.current.set(e.id, e.status));
      seededRef.current = true;
      return;
    }

    for (const e of myEntries) {
      const prev = entryStatusRef.current.get(e.id);
      if (prev === "OPEN" && (e.status === "WON" || e.status === "LOST")) {
        const round = rounds.find((r) => r.id === e.roundId);
        const outcomeLabel = round?.winningOutcome ? `Outcome #${round.winningOutcome}` : "Round settled";
        setResultModal({
          won: e.status === "WON",
          title: e.status === "WON" ? "Winner! INR Credited" : "Round Settled",
          amountInr: e.status === "WON" ? e.payout : 0,
          message:
            e.status === "WON"
              ? `${outcomeLabel} matched your pick (${e.selection}). ${formatInr(e.payout)} added to your Winning Balance!`
              : `${outcomeLabel}. Better luck on the next round (your pick: ${e.selection}).`
        });
      }
      entryStatusRef.current.set(e.id, e.status);
    }
  }, [myEntries, rounds]);

  useEffect(() => {
    if (initialGame) setActiveGame(initialGame);
  }, [initialGame]);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    setSubView("PLAY");
    if (activeGame === "BIG_SMALL") setSelectedPick("BIG");
    if (activeGame === "COLOR_PREDICTION") setSelectedPick("GREEN");
    if (activeGame) {
      ensureLiveLobbiesAndSettle().catch(() => {});
    }
  }, [activeGame]);

  const bsRound = rounds.find((r) => r.status === "OPEN" && r.gameType === "BIG_SMALL");
  const cpRound = rounds.find((r) => r.status === "OPEN" && r.gameType === "COLOR_PREDICTION");
  const drawRounds = rounds.filter((r) => r.status === "OPEN" && r.gameType === "NUMBER_DRAW");
  const activeRound =
    activeGame === "BIG_SMALL" ? bsRound : activeGame === "COLOR_PREDICTION" ? cpRound : undefined;

  const remSec =
    activeRound?.endsAtMillis && activeRound.endsAtMillis > 0
      ? Math.max(0, Math.floor((activeRound.endsAtMillis - nowMs) / 1000))
      : 0;
  const isLocked = activeRound ? remSec <= 30 : false;
  const mm = String(Math.floor(remSec / 60)).padStart(2, "0");
  const ss = String(remSec % 60).padStart(2, "0");

  // Daily bet limit calculation
  const todayIst = getTodayIstKey();
  const dailyLimit = appConfig?.dailyBetLimit ?? 25000;
  const usedToday = profile.dailyBetDate === todayIst ? Number(profile.dailyBetTotal || 0) : 0;
  const remainingDailyLimit = Math.max(0, dailyLimit - usedToday);
  const dailyPct = dailyLimit > 0 ? Math.min(100, Math.round((usedToday / dailyLimit) * 100)) : 0;

  useEffect(() => {
    if (
      (activeGame === "BIG_SMALL" || activeGame === "COLOR_PREDICTION") &&
      activeRound?.endsAtMillis &&
      nowMs >= activeRound.endsAtMillis
    ) {
      ensureLiveLobbiesAndSettle().catch(() => {});
    }
  }, [activeGame, activeRound, nowMs]);

  function computePotentialWin(round: GameRound, selection: string, stake: number): number {
    const sel = selection.trim().toUpperCase();
    let m = round.payoutMultiplier;
    if (round.gameType === "BIG_SMALL") {
      m = /^[0-9]$/.test(sel) ? round.singleNumberMultiplier || 9.0 : 1.95;
    } else if (round.gameType === "COLOR_PREDICTION") {
      if (/^[0-9]$/.test(sel)) m = round.singleNumberMultiplier || 9.0;
      else if (sel === "VIOLET") m = 4.5;
      else m = 2.0;
    }
    return Math.round(stake * m * 100) / 100;
  }

  async function executeBet(round: GameRound, selection: string, stake: number) {
    if (stake > remainingDailyLimit) {
      notify(
        `Daily bet limit of ${formatInr(dailyLimit)} reached. Remaining today: ${formatInr(remainingDailyLimit)}.`,
        true
      );
      return;
    }
    setBusy(true);
    try {
      await placeGameEntry({ round, selection, stake });
      if (round.gameType === "NUMBER_DRAW") {
        setJodiInput((prev) => ({ ...prev, [round.id]: "" }));
      }
      notify(`Entry locked: ${selection} for ${formatInr(stake)}!`);
    } catch (err) {
      notify((err as Error).message, true);
    } finally {
      setBusy(false);
    }
  }

  async function request3MinBet(round: GameRound | undefined) {
    if (!round) {
      await ensureLiveLobbiesAndSettle();
      notify("Syncing live 3-min lobby, tap again in a second.");
      return;
    }
    const total = baseStake * mult;
    if (total > remainingDailyLimit) {
      notify(
        `Stake exceeds your daily limit remaining (${formatInr(remainingDailyLimit)}).`,
        true
      );
      return;
    }
    if (oneClickBet) {
      await executeBet(round, selectedPick, total);
    } else {
      setConfirmBet({
        round,
        selection: selectedPick,
        stake: total,
        potentialWin: computePotentialWin(round, selectedPick, total)
      });
    }
  }

  const miniSettings = arenaConfig?.miniGames;

  // Games Hub: Strictly 3 Real-Money Mini Games
  if (!activeGame) {
    const cards: {
      id: PlayGameSection;
      title: string;
      subtitle: string;
      minInr: number;
      maxInr: number;
      enabled: boolean;
      gradient: string;
      svg: React.ReactNode;
    }[] = [
      {
        id: "COLOR_PREDICTION",
        title: "Color Win 3-Min",
        subtitle: "Green/Red 2x • Violet 4.5x • Digits 9x",
        minInr: miniSettings?.colorWin?.minCoins ?? 10,
        maxInr: miniSettings?.colorWin?.maxCoins ?? 10000,
        enabled: (miniSettings?.colorWin?.enabled ?? true) && appConfig?.colorPredictionEnabled !== false,
        gradient: "from-[#241F57] to-[#2C184A]",
        svg: (
          <svg viewBox="0 0 48 48" className="h-11 w-11" aria-hidden="true">
            <circle cx="17" cy="20" r="10" fill="#22C55E" />
            <circle cx="31" cy="20" r="10" fill="#EF4444" />
            <circle cx="24" cy="31" r="10" fill="#A855F7" />
          </svg>
        )
      },
      {
        id: "BIG_SMALL",
        title: "Big / Small 3-Min",
        subtitle: "Big/Small 1.95x • Exact Numbers 9x",
        minInr: miniSettings?.bigSmall?.minCoins ?? 10,
        maxInr: miniSettings?.bigSmall?.maxCoins ?? 10000,
        enabled: (miniSettings?.bigSmall?.enabled ?? true) && appConfig?.bigSmallEnabled !== false,
        gradient: "from-[#241F57] to-[#1A2958]",
        svg: (
          <svg viewBox="0 0 48 48" className="h-11 w-11" aria-hidden="true">
            <circle cx="18" cy="22" r="11" fill="#FFC933" />
            <circle cx="31" cy="27" r="10" fill="#7C83FF" />
            <text x="18" y="26" textAnchor="middle" fill="#0D0B24" fontSize="11" fontWeight="900">
              B
            </text>
            <text x="31" y="31" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="900">
              S
            </text>
          </svg>
        )
      },
      {
        id: "NUMBER_DRAW",
        title: "Gali / Disawar",
        subtitle: "00–99 Super Jodi • 90x INR Payout",
        minInr: miniSettings?.galiDisawar?.minCoins ?? 10,
        maxInr: miniSettings?.galiDisawar?.maxCoins ?? 10000,
        enabled: (miniSettings?.galiDisawar?.enabled ?? true) && appConfig?.numberDrawEnabled !== false,
        gradient: "from-[#241F57] to-[#2B2018]",
        svg: (
          <svg viewBox="0 0 48 48" className="h-11 w-11" aria-hidden="true">
            <rect x="7" y="10" width="22" height="22" rx="6" fill="#7C83FF" />
            <rect x="19" y="16" width="22" height="22" rx="6" fill="#FFC933" />
            <circle cx="26" cy="23" r="2.5" fill="#0D0B24" />
            <circle cx="34" cy="31" r="2.5" fill="#0D0B24" />
          </svg>
        )
      }
    ];

    const liveCount = cards.filter((c) => c.enabled).length;

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-black text-white">MINI GAMES</h2>
            <p className="text-xs text-[#8F8CB8]">Real Money INR (₹) Instant Arena</p>
          </div>
          <span className="rounded-full bg-[#241F57] border border-[#22C55E]/35 px-3 py-1 text-[11px] font-bold text-[#22C55E]">
            {liveCount} Live
          </span>
        </div>

        <RecentActivityTicker />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {cards.map((c) => (
            <div
              key={c.id}
              className={`gaming-card-interactive p-4 flex flex-col justify-between gap-3 bg-gradient-to-br ${c.gradient}`}
            >
              <div className="flex items-start justify-between gap-2">
                {c.svg}
                <span className="rounded-lg bg-[#0D0B24]/70 px-2.5 py-1 font-numbers text-[11px] font-bold text-[#FFC933]">
                  {formatInr(c.minInr)}–{formatInr(c.maxInr)}
                </span>
              </div>

              <div>
                <div className="font-display text-sm font-extrabold text-white">{c.title}</div>
                <div className="text-[11px] text-[#8F8CB8] mt-0.5">{c.subtitle}</div>
              </div>

              <button
                type="button"
                disabled={!c.enabled}
                onClick={() => setActiveGame(c.id)}
                className="touch-target w-full rounded-xl bg-gradient-to-r from-[#7C83FF] to-[#A855F7] py-2.5 font-display text-xs font-extrabold text-white disabled:opacity-40 gaming-glow-btn"
              >
                {c.enabled ? "PLAY NOW" : "PAUSED"}
              </button>
            </div>
          ))}
        </div>

        {/* Separate shortcut to Free Fire Tournaments tab */}
        <div className="gaming-card p-4 flex items-center justify-between gap-3 border-[#FFC933]/30 bg-gradient-to-r from-[#1B1744] to-[#2B1A4A]">
          <div className="min-w-0">
            <div className="font-display text-sm font-extrabold text-[#FFC933]">
              FREE FIRE TOURNAMENTS
            </div>
            <p className="text-xs text-[#8F8CB8]">
              Looking for custom Solo/Duo/Squad rooms with kill rewards?
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenTournaments}
            className="touch-target shrink-0 rounded-xl bg-[#FFC933] px-3.5 py-2 font-display text-xs font-black text-[#0D0B24]"
          >
            Rooms
          </button>
        </div>
      </div>
    );
  }

  const settledGameHistory = rounds
    .filter((r) => r.status === "SETTLED" && r.gameType === activeGame)
    .slice(0, 15);
  const myFilteredEntries = myEntries.filter((e) => e.gameType === activeGame).slice(0, 20);
  const totalStake = baseStake * mult;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            setActiveGame(null);
            onClearInitialGame();
          }}
          className="touch-target inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#1B1744] px-3 py-2 text-xs font-bold text-white hover:border-[#7C83FF] transition"
        >
          <ArrowLeft className="h-4 w-4" /> All Games
        </button>

        <CoinPill profile={profile} onOpenWallet={onOpenWallet} />
      </div>

      <RecentActivityTicker />

      {/* Daily Limit & 1-Click Mode Strip */}
      <div className="gaming-card p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex-1 min-w-[170px] space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-[#8F8CB8]">Daily Limit Used</span>
            <span className="font-numbers font-bold text-white">
              {formatInr(usedToday)} / {formatInr(dailyLimit)}
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-[#15123A] overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${
                dailyPct >= 90 ? "bg-[#EF4444]" : "bg-gradient-to-r from-[#22C55E] to-[#7C83FF]"
              }`}
              style={{ width: `${dailyPct}%` }}
            />
          </div>
        </div>

        <button
          type="button"
          onClick={() => setOneClickBet((v) => !v)}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-bold transition ${
            oneClickBet
              ? "border-[#FFC933]/60 bg-[#FFC933]/15 text-[#FFC933]"
              : "border-white/10 bg-[#15123A] text-[#8F8CB8]"
          }`}
        >
          <Zap className="h-3.5 w-3.5" />
          1-Click Bet: {oneClickBet ? "ON" : "OFF"}
        </button>
      </div>

      {/* Sub-tabs across all 3 games */}
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-[#15123A] p-1 border border-white/[0.06]">
        {(
          [
            { id: "PLAY", label: "Play", icon: <Sparkles className="h-3.5 w-3.5" /> },
            { id: "RULES", label: "Rules", icon: <BookOpen className="h-3.5 w-3.5" /> },
            { id: "HISTORY", label: "History", icon: <History className="h-3.5 w-3.5" /> }
          ] as const
        ).map((st) => (
          <button
            key={st.id}
            type="button"
            onClick={() => setSubView(st.id)}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition ${
              subView === st.id ? "bg-[#7C83FF] text-white" : "text-[#8F8CB8]"
            }`}
          >
            {st.icon} {st.label}
          </button>
        ))}
      </div>

      {/* 1 & 2. BIG/SMALL 3-MIN & COLOR WIN 3-MIN */}
      {(activeGame === "BIG_SMALL" || activeGame === "COLOR_PREDICTION") && (
        <div className="space-y-4">
          <div className="gaming-card p-4 flex items-center justify-between gap-3 border-[#7C83FF]/35">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#FFC933] uppercase">
                <Clock className="h-3.5 w-3.5" />
                <span>{activeGame === "BIG_SMALL" ? "Big / Small 3-Min" : "Color Win 3-Min"}</span>
              </div>
              <div className="mt-1 font-numbers text-base font-bold text-white">
                {activeRound?.periodCode || "Syncing Lobby..."}
              </div>
              <div className="text-[11px] text-[#8F8CB8]">
                Auto Least-Payout Engine &bull; Last 30s Lock
              </div>
            </div>
            <div className="text-right">
              <div className="text-[10px] font-semibold uppercase text-[#8F8CB8]">Time Left</div>
              <div
                className={`font-numbers text-3xl font-black ${
                  isLocked ? "text-[#EF4444]" : "text-[#22C55E]"
                }`}
              >
                {mm}:{ss}
              </div>
              {isLocked && (
                <span className="inline-flex items-center gap-1 rounded-md bg-[#EF4444]/20 px-2 py-0.5 text-[10px] font-bold text-[#EF4444]">
                  <Lock className="h-3 w-3" /> Last 30s Locked
                </span>
              )}
            </div>
          </div>

          {subView === "PLAY" && (
            <div className="gaming-card p-4 space-y-4">
              {activeGame === "BIG_SMALL" ? (
                <div className="grid grid-cols-2 gap-3">
                  {/* BIG 3D Casino Coin Button */}
                  <button
                    type="button"
                    onClick={() => setSelectedPick("BIG")}
                    className={`touch-target relative overflow-hidden rounded-2xl p-3 border text-left transition ${
                      selectedPick === "BIG"
                        ? "bg-gradient-to-br from-[#FFC933] via-[#F59E0B] to-[#D97706] text-[#0D0B24] border-white/60 shadow-[0_10px_28px_rgba(255,201,51,0.4)] scale-[1.02]"
                        : "bg-gradient-to-br from-[#2B2214] to-[#1B1744] text-[#FFC933] border-[#FFC933]/35 hover:border-[#FFC933]/70"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="font-display text-base font-black">BIG</div>
                        <div className="text-[11px] font-bold opacity-85">Digits 5–9</div>
                        <div className="mt-1 inline-block rounded-lg bg-black/20 px-2 py-0.5 font-numbers text-[11px] font-black">
                          1.95x INR
                        </div>
                      </div>
                      <svg viewBox="0 0 48 48" className="h-12 w-12 shrink-0 drop-shadow-md" aria-hidden="true">
                        <defs>
                          <radialGradient id="bigCoin3D" cx="32%" cy="28%" r="70%">
                            <stop offset="0%" stopColor="#FEF08A" />
                            <stop offset="55%" stopColor="#F59E0B" />
                            <stop offset="100%" stopColor="#92400E" />
                          </radialGradient>
                        </defs>
                        <circle cx="24" cy="24" r="20" fill="url(#bigCoin3D)" stroke="#FFFBEB" strokeOpacity="0.6" strokeWidth="2" />
                        <circle cx="24" cy="24" r="14" fill="none" stroke="#FEF9C3" strokeOpacity="0.45" strokeWidth="1.5" strokeDasharray="3 2" />
                        <text x="24" y="29" textAnchor="middle" fill="#451A03" fontSize="14" fontWeight="900">
                          B
                        </text>
                      </svg>
                    </div>
                  </button>

                  {/* SMALL 3D Casino Coin Button */}
                  <button
                    type="button"
                    onClick={() => setSelectedPick("SMALL")}
                    className={`touch-target relative overflow-hidden rounded-2xl p-3 border text-left transition ${
                      selectedPick === "SMALL"
                        ? "bg-gradient-to-br from-[#7C83FF] via-[#6366F1] to-[#4338CA] text-white border-white/60 shadow-[0_10px_28px_rgba(124,131,255,0.45)] scale-[1.02]"
                        : "bg-gradient-to-br from-[#191E46] to-[#15123A] text-[#A5B4FC] border-[#7C83FF]/35 hover:border-[#7C83FF]/70"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="font-display text-base font-black">SMALL</div>
                        <div className="text-[11px] font-bold opacity-85">Digits 0–4</div>
                        <div className="mt-1 inline-block rounded-lg bg-black/25 px-2 py-0.5 font-numbers text-[11px] font-black">
                          1.95x INR
                        </div>
                      </div>
                      <svg viewBox="0 0 48 48" className="h-12 w-12 shrink-0 drop-shadow-md" aria-hidden="true">
                        <defs>
                          <radialGradient id="smallCoin3D" cx="32%" cy="28%" r="70%">
                            <stop offset="0%" stopColor="#E0E7FF" />
                            <stop offset="55%" stopColor="#6366F1" />
                            <stop offset="100%" stopColor="#312E81" />
                          </radialGradient>
                        </defs>
                        <circle cx="24" cy="24" r="20" fill="url(#smallCoin3D)" stroke="#E0E7FF" strokeOpacity="0.6" strokeWidth="2" />
                        <circle cx="24" cy="24" r="14" fill="none" stroke="#E0E7FF" strokeOpacity="0.45" strokeWidth="1.5" strokeDasharray="3 2" />
                        <text x="24" y="29" textAnchor="middle" fill="#FFFFFF" fontSize="14" fontWeight="900">
                          S
                        </text>
                      </svg>
                    </div>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2.5">
                  {(
                    [
                      {
                        id: "GREEN",
                        multLabel: "2.0x",
                        gradient: "radial-gradient(circle at 30% 25%, #86EFAC 0%, #22C55E 50%, #15803D 100%)",
                        ring: "ring-[#22C55E]",
                        glow: "shadow-[0_10px_24px_rgba(34,197,94,0.45)]"
                      },
                      {
                        id: "VIOLET",
                        multLabel: "4.5x",
                        gradient: "radial-gradient(circle at 30% 25%, #E9D5FF 0%, #A855F7 50%, #6B21A8 100%)",
                        ring: "ring-[#A855F7]",
                        glow: "shadow-[0_10px_24px_rgba(168,85,247,0.45)]"
                      },
                      {
                        id: "RED",
                        multLabel: "2.0x",
                        gradient: "radial-gradient(circle at 30% 25%, #FCA5A5 0%, #EF4444 50%, #B91C1C 100%)",
                        ring: "ring-[#EF4444]",
                        glow: "shadow-[0_10px_24px_rgba(239,68,68,0.45)]"
                      }
                    ] as const
                  ).map((chip) => {
                    const isSel = selectedPick === chip.id;
                    return (
                      <button
                        key={chip.id}
                        type="button"
                        onClick={() => setSelectedPick(chip.id)}
                        className={`touch-target flex flex-col items-center justify-center gap-1.5 rounded-2xl border p-2.5 transition ${
                          isSel
                            ? `bg-[#241F57] border-white/60 ring-2 ${chip.ring} ${chip.glow} scale-[1.03]`
                            : "bg-[#15123A] border-white/10 hover:border-white/30"
                        }`}
                      >
                        <span
                          className="relative flex h-11 w-11 items-center justify-center rounded-full border-2 border-white/50 shadow-inner"
                          style={{ background: chip.gradient }}
                        >
                          <span className="h-7 w-7 rounded-full border border-dashed border-white/65" />
                        </span>
                        <span className="font-display text-xs font-black text-white">{chip.id}</span>
                        <span className="font-numbers text-[11px] font-bold text-[#FFC933]">
                          {chip.multLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              <div>
                <div className="mb-2 flex items-center justify-between text-xs text-[#8F8CB8]">
                  <span>Exact Number (0–9)</span>
                  <span className="font-bold text-[#FFC933]">9x INR Payout</span>
                </div>
                <div className="grid grid-cols-5 gap-2.5">
                  {Array.from({ length: 10 }, (_, i) => String(i)).map((num) => {
                    const isSel = selectedPick === num;
                    const ball = getBallStyle(num);
                    return (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setSelectedPick(num)}
                        className={`relative flex h-12 w-full items-center justify-center rounded-full font-numbers text-lg font-black transition ${
                          ball.labelColor
                        } ${ball.ring} ${
                          isSel
                            ? "ring-4 ring-[#FFC933] scale-110 z-10"
                            : "opacity-90 hover:opacity-100 hover:scale-105"
                        }`}
                        style={{ background: ball.bg }}
                      >
                        <span className="pointer-events-none absolute top-1 left-2.5 h-2 w-4 rounded-full bg-white/35 blur-[1px]" />
                        {num}
                      </button>
                    );
                  })}
                </div>
                <div className="mt-2 flex items-center justify-center gap-3 text-[10px] text-[#8F8CB8]">
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-[#22C55E]" /> Odd (1,3,5,7,9)
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-[#EF4444]" /> Even (0,2,4,6,8)
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-[#A855F7]" /> Violet (0,5)
                  </span>
                </div>
              </div>

              <div className="space-y-2.5 pt-2 border-t border-white/[0.06]">
                <div className="flex flex-wrap gap-1.5">
                  {[10, 50, 100, 500].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setBaseStake(amt)}
                      className={`rounded-xl px-3 py-1.5 font-numbers text-xs font-bold ${
                        baseStake === amt
                          ? "bg-[#FFC933] text-[#0D0B24]"
                          : "bg-[#15123A] text-[#8F8CB8] border border-white/[0.06]"
                      }`}
                    >
                      {formatInr(amt)}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1.5">
                  {[1, 5, 10].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMult(m)}
                      className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
                        mult === m
                          ? "bg-[#7C83FF] text-white"
                          : "bg-[#15123A] text-[#8F8CB8] border border-white/[0.06]"
                      }`}
                    >
                      x{m}
                    </button>
                  ))}
                  <div className="ml-auto text-xs text-[#8F8CB8]">
                    Stake: <strong className="font-numbers text-[#22C55E]">{formatInr(totalStake)}</strong>
                  </div>
                </div>
              </div>

              {totalStake > remainingDailyLimit && (
                <div className="flex items-center gap-2 rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/15 px-3 py-2 text-[11px] font-semibold text-[#FCA5A5]">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-[#EF4444]" />
                  <span>
                    Exceeds daily limit remaining ({formatInr(remainingDailyLimit)} left today).
                  </span>
                </div>
              )}

              <button
                type="button"
                disabled={busy || isLocked || totalStake > remainingDailyLimit}
                onClick={() => request3MinBet(activeRound)}
                className="touch-target w-full rounded-2xl bg-gradient-to-r from-[#22C55E] to-[#16A34A] py-3 font-display text-sm font-black text-white disabled:opacity-40 gaming-glow-btn"
              >
                {isLocked
                  ? "Betting Locked (Last 30s)"
                  : `${oneClickBet ? "Instant Bet" : "Place Bet"} ${selectedPick} (${formatInr(totalStake)})`}
              </button>
            </div>
          )}

          {subView === "RULES" && (
            <div className="gaming-card p-4 text-xs text-[#8F8CB8] space-y-2">
              <div className="font-display text-sm font-bold text-[#FFC933]">
                {activeGame === "BIG_SMALL" ? "Big / Small 3-Min Rules" : "Color Win 3-Min Rules"}
              </div>
              <p>1. Each round runs for 3 minutes. Plays lock during the final 30 seconds.</p>
              {activeGame === "BIG_SMALL" ? (
                <>
                  <p>2. BIG (5–9) and SMALL (0–4) award 1.95x in INR Winnings.</p>
                  <p>3. Exact digit 0–9 awards 9.0x in INR Winnings.</p>
                </>
              ) : (
                <>
                  <p>2. GREEN (1,3,5,7,9) &amp; RED (0,2,4,6,8) award 2.0x in INR Winnings.</p>
                  <p>3. VIOLET (0, 5) awards 4.5x in INR. Exact digit awards 9.0x.</p>
                </>
              )}
              <p>4. If Admin hasn&apos;t chosen a manual outcome, Auto Least-Payout settles at 00:00.</p>
              <p>5. Daily betting limit: {formatInr(dailyLimit)} per IST calendar day.</p>
            </div>
          )}
        </div>
      )}

      {/* 3. GALI / DISAWAR */}
      {activeGame === "NUMBER_DRAW" && (
        <div className="space-y-4">
          {subView === "PLAY" && (
            <>
              <div className="gaming-card p-3.5 flex items-center justify-between gap-2 text-xs">
                <span className="text-[#8F8CB8]">
                  Jodi (00–99) &bull; <strong className="text-[#FFC933]">90x INR Payout</strong>
                </span>
                <div className="flex gap-1.5">
                  {[10, 20, 50, 100].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setJodiStake(s)}
                      className={`rounded-lg px-2.5 py-1 font-numbers font-bold ${
                        jodiStake === s ? "bg-[#FFC933] text-[#0D0B24]" : "bg-[#15123A] text-white"
                      }`}
                    >
                      ₹{s}
                    </button>
                  ))}
                </div>
              </div>

              {drawRounds.length === 0 ? (
                <div className="gaming-card p-6 text-center text-xs text-[#8F8CB8]">
                  No open Jodi markets right now. Check back soon.
                </div>
              ) : (
                drawRounds.map((r) => {
                  const val = jodiInput[r.id] || "";
                  return (
                    <div key={r.id} className="gaming-card p-4 space-y-3 border-[#FFC933]/30">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="font-display text-sm font-bold text-white">{r.title}</div>
                          <div className="text-xs text-[#8F8CB8]">
                            {r.periodCode} &bull; 90x Payout
                          </div>
                        </div>
                        <span className="rounded-full bg-[#22C55E]/20 px-2.5 py-0.5 text-[11px] font-bold text-[#22C55E]">
                          OPEN
                        </span>
                      </div>
                      <div className="flex gap-2">
                        <input
                          value={val}
                          maxLength={2}
                          onChange={(e) =>
                            setJodiInput({ ...jodiInput, [r.id]: e.target.value.replace(/\D/g, "") })
                          }
                          placeholder="00–99"
                          className="w-24 rounded-xl border border-white/10 bg-[#15123A] px-3 py-2.5 text-center font-numbers text-lg font-bold text-[#FFC933]"
                        />
                        <button
                          type="button"
                          disabled={busy || val.length < 1 || jodiStake > remainingDailyLimit}
                          onClick={async () => {
                            const padded = val.padStart(2, "0");
                            if (oneClickBet) {
                              await executeBet(r, padded, jodiStake);
                            } else {
                              setConfirmBet({
                                round: r,
                                selection: padded,
                                stake: jodiStake,
                                potentialWin: jodiStake * 90
                              });
                            }
                          }}
                          className="touch-target flex-1 rounded-xl bg-gradient-to-r from-[#7C83FF] to-[#A855F7] py-2.5 font-display text-xs font-extrabold text-white disabled:opacity-40"
                        >
                          Bet {formatInr(jodiStake)} (Win {formatInr(jodiStake * 90)})
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </>
          )}

          {subView === "RULES" && (
            <div className="gaming-card p-4 text-xs text-[#8F8CB8] space-y-2">
              <div className="font-display text-sm font-bold text-[#FFC933]">
                Gali / Disawar Jodi Rules
              </div>
              <p>1. Pick any 2-digit Jodi number between 00 and 99.</p>
              <p>2. Winning Jodi awards 90x your stake directly to Winning INR Balance.</p>
              <p>3. Admin opens the winning Jodi manually or via Auto Least-Payout mode.</p>
            </div>
          )}
        </div>
      )}

      {/* History Sub-view shared across all 3 games */}
      {subView === "HISTORY" && (
        <div className="space-y-3">
          <div className="gaming-card p-3.5 space-y-2">
            <div className="text-xs font-bold uppercase text-[#8F8CB8]">Recent Round Outcomes</div>
            {settledGameHistory.length === 0 ? (
              <p className="text-xs text-[#8F8CB8]">No settled rounds yet.</p>
            ) : (
              settledGameHistory.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between text-xs border-b border-white/[0.06] pb-2 last:border-0 last:pb-0"
                >
                  <div>
                    <span className="font-numbers font-bold text-white">{r.periodCode}</span>
                    <span className="ml-2 rounded-md bg-[#15123A] px-1.5 py-0.5 text-[10px] text-[#8F8CB8]">
                      {r.settlementMode || "AUTO"}
                    </span>
                  </div>
                  <OutcomeBadge outcome={r.winningOutcome} />
                </div>
              ))
            )}
          </div>

          <div className="gaming-card p-3.5 space-y-2">
            <div className="text-xs font-bold uppercase text-[#8F8CB8]">My Plays</div>
            {myFilteredEntries.length === 0 ? (
              <p className="text-xs text-[#8F8CB8]">No plays recorded in this game yet.</p>
            ) : (
              myFilteredEntries.map((e) => {
                const round = rounds.find((r) => r.id === e.roundId);
                return (
                  <div
                    key={e.id}
                    className="flex justify-between items-center text-xs rounded-xl bg-[#15123A] px-3 py-2.5 border border-white/[0.05]"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <OutcomeBadge outcome={e.selection} />
                        {round?.periodCode && (
                          <span className="font-numbers text-[11px] text-[#8F8CB8]">
                            {round.periodCode}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#8F8CB8]">
                        {formatTs(e.createdAt)} &bull; Stake {formatInr(e.stake)}
                      </div>
                    </div>
                    <span
                      className={`font-numbers text-sm font-black ${
                        e.status === "WON"
                          ? "text-[#22C55E]"
                          : e.status === "LOST"
                            ? "text-[#EF4444]"
                            : "text-[#FFC933]"
                      }`}
                    >
                      {e.status === "WON"
                        ? `+${formatInr(e.payout)}`
                        : e.status === "LOST"
                          ? `-${formatInr(e.stake)}`
                          : "OPEN"}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Bet Confirmation Modal (when 1-Click Bet is OFF) */}
      <Modal
        open={Boolean(confirmBet)}
        onClose={() => setConfirmBet(null)}
        title="Confirm Bet — Are You Sure?"
      >
        {confirmBet && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-[#15123A] border border-white/[0.06] p-3.5 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[#8F8CB8]">Game</span>
                <span className="font-bold text-white">{confirmBet.round.title}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#8F8CB8]">Period Code</span>
                <span className="font-numbers font-bold text-[#FFC933]">
                  {confirmBet.round.periodCode}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[#8F8CB8]">Your Pick</span>
                <OutcomeBadge outcome={confirmBet.selection} />
              </div>
              <div className="flex justify-between">
                <span className="text-[#8F8CB8]">Stake Deducted</span>
                <span className="font-numbers font-bold text-[#EF4444]">
                  {formatInr(confirmBet.stake)}
                </span>
              </div>
              <div className="flex justify-between border-t border-white/[0.06] pt-2">
                <span className="text-[#8F8CB8]">Potential INR Win</span>
                <span className="font-numbers font-black text-[#22C55E]">
                  +{formatInr(confirmBet.potentialWin)}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmBet(null)}
                className="touch-target rounded-xl border border-white/10 bg-[#15123A] py-2.5 text-xs font-bold text-[#8F8CB8]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  const pending = confirmBet;
                  setConfirmBet(null);
                  await executeBet(pending.round, pending.selection, pending.stake);
                }}
                className="touch-target rounded-xl bg-gradient-to-r from-[#22C55E] to-[#16A34A] py-2.5 font-display text-xs font-black text-white disabled:opacity-40"
              >
                Confirm &amp; Pay {formatInr(confirmBet.stake)}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Auto Result Modal */}
      <Modal
        open={Boolean(resultModal)}
        onClose={() => setResultModal(null)}
        title={resultModal?.title || "Result"}
      >
        <div className="text-center space-y-4 py-2">
          <div
            className={`mx-auto flex h-16 w-16 items-center justify-center rounded-2xl ${
              resultModal?.won ? "bg-[#22C55E]/20 text-[#22C55E]" : "bg-[#7C83FF]/20 text-[#7C83FF]"
            }`}
          >
            {resultModal?.won ? <Trophy className="h-8 w-8" /> : <Clock className="h-8 w-8" />}
          </div>

          {resultModal?.amountInr && resultModal.amountInr > 0 && (
            <div className="inline-flex items-center gap-2 rounded-2xl bg-[#15123A] px-5 py-2.5 border border-[#FFC933]/40">
              <span className="font-numbers text-2xl font-black text-[#FFC933]">
                +{formatInr(resultModal.amountInr)}
              </span>
            </div>
          )}

          <p className="text-xs text-[#8F8CB8]">{resultModal?.message}</p>

          <button
            type="button"
            onClick={() => setResultModal(null)}
            className="touch-target w-full rounded-2xl bg-gradient-to-r from-[#7C83FF] to-[#A855F7] py-3 font-display text-sm font-extrabold text-white"
          >
            Continue
          </button>
        </div>
      </Modal>
    </div>
  );
}
