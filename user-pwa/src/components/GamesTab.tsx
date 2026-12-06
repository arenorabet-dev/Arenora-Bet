import { useEffect, useState } from "react";
import { ArrowLeft, BookOpen, Clock, History, Lock, Sparkles, Trophy } from "lucide-react";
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
  placeGameEntry
} from "../services/playerFirestore";
import { PlayGameSection } from "./HomeTab";
import { CoinPill } from "./ui/CoinPill";
import { Modal } from "./ui/Modal";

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

  // Sub-tab state across all 3 games
  const [subView, setSubView] = useState<"PLAY" | "RULES" | "HISTORY">("PLAY");
  const [selectedPick, setSelectedPick] = useState<string>("BIG");
  const [baseStake, setBaseStake] = useState<number>(10);
  const [mult, setMult] = useState<number>(1);

  // Gali/Disawar State
  const [jodiInput, setJodiInput] = useState<Record<string, string>>({});
  const [jodiStake, setJodiStake] = useState<number>(20);

  // Result Popup
  const [resultModal, setResultModal] = useState<{
    won: boolean;
    title: string;
    message: string;
    amountInr?: number;
  } | null>(null);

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

  useEffect(() => {
    if (
      (activeGame === "BIG_SMALL" || activeGame === "COLOR_PREDICTION") &&
      activeRound?.endsAtMillis &&
      nowMs >= activeRound.endsAtMillis
    ) {
      ensureLiveLobbiesAndSettle().catch(() => {});
    }
  }, [activeGame, activeRound, nowMs]);

  async function handlePlace3MinBet(round: GameRound | undefined) {
    if (!round) {
      await ensureLiveLobbiesAndSettle();
      notify("Syncing live 3-min lobby, tap again in a second.");
      return;
    }
    const total = baseStake * mult;
    setBusy(true);
    try {
      await placeGameEntry({ round, selection: selectedPick, stake: total });
      notify(`Entry locked: ${selectedPick} for ${formatInr(total)}!`);
    } catch (err) {
      notify((err as Error).message, true);
    } finally {
      setBusy(false);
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
            <rect x="6" y="10" width="16" height="28" rx="6" fill="#FFC933" />
            <rect x="26" y="16" width="16" height="22" rx="6" fill="#7C83FF" />
            <text x="14" y="28" textAnchor="middle" fill="#0D0B24" fontSize="11" fontWeight="900">
              B
            </text>
            <text x="34" y="31" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="900">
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
    .slice(0, 12);
  const myFilteredEntries = myEntries.filter((e) => e.gameType === activeGame).slice(0, 15);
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
                Auto Least-Payout Engine Active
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
                  <button
                    type="button"
                    onClick={() => setSelectedPick("BIG")}
                    className={`touch-target rounded-2xl py-3.5 font-display text-sm font-black border transition ${
                      selectedPick === "BIG"
                        ? "bg-[#FFC933] text-[#0D0B24] border-white/40 shadow-lg"
                        : "bg-[#FFC933]/15 text-[#FFC933] border-[#FFC933]/35"
                    }`}
                  >
                    BIG (5–9) &bull; 1.95x
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedPick("SMALL")}
                    className={`touch-target rounded-2xl py-3.5 font-display text-sm font-black border transition ${
                      selectedPick === "SMALL"
                        ? "bg-[#7C83FF] text-white border-white/40 shadow-lg"
                        : "bg-[#7C83FF]/15 text-[#7C83FF] border-[#7C83FF]/35"
                    }`}
                  >
                    SMALL (0–4) &bull; 1.95x
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setSelectedPick("GREEN")}
                    className={`touch-target rounded-2xl py-3 font-display text-xs font-extrabold border transition ${
                      selectedPick === "GREEN"
                        ? "bg-[#22C55E] text-[#0D0B24] border-white/40"
                        : "bg-[#22C55E]/15 text-[#22C55E] border-[#22C55E]/35"
                    }`}
                  >
                    GREEN <div className="text-[10px]">2.0x</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedPick("VIOLET")}
                    className={`touch-target rounded-2xl py-3 font-display text-xs font-extrabold border transition ${
                      selectedPick === "VIOLET"
                        ? "bg-[#A855F7] text-white border-white/40"
                        : "bg-[#A855F7]/15 text-[#A855F7] border-[#A855F7]/35"
                    }`}
                  >
                    VIOLET <div className="text-[10px]">4.5x</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedPick("RED")}
                    className={`touch-target rounded-2xl py-3 font-display text-xs font-extrabold border transition ${
                      selectedPick === "RED"
                        ? "bg-[#EF4444] text-white border-white/40"
                        : "bg-[#EF4444]/15 text-[#EF4444] border-[#EF4444]/35"
                    }`}
                  >
                    RED <div className="text-[10px]">2.0x</div>
                  </button>
                </div>
              )}

              <div>
                <div className="mb-2 flex items-center justify-between text-xs text-[#8F8CB8]">
                  <span>Exact Number (0–9)</span>
                  <span className="font-bold text-[#FFC933]">9x INR Payout</span>
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {Array.from({ length: 10 }, (_, i) => String(i)).map((num) => {
                    const isSel = selectedPick === num;
                    return (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setSelectedPick(num)}
                        className={`h-11 rounded-full border font-numbers text-base font-black transition ${
                          isSel
                            ? "bg-white text-[#0D0B24] border-white"
                            : "border-white/10 bg-[#15123A] text-white hover:border-[#7C83FF]"
                        }`}
                      >
                        {num}
                      </button>
                    );
                  })}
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

              <button
                type="button"
                disabled={busy || isLocked}
                onClick={() => handlePlace3MinBet(activeRound)}
                className="touch-target w-full rounded-2xl bg-gradient-to-r from-[#22C55E] to-[#16A34A] py-3 font-display text-sm font-black text-white disabled:opacity-40 gaming-glow-btn"
              >
                {isLocked
                  ? "Betting Locked (Last 30s)"
                  : `Confirm ${selectedPick} (${formatInr(totalStake)})`}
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
                          disabled={busy || val.length < 1}
                          onClick={async () => {
                            setBusy(true);
                            try {
                              const padded = val.padStart(2, "0");
                              await placeGameEntry({ round: r, selection: padded, stake: jodiStake });
                              setJodiInput({ ...jodiInput, [r.id]: "" });
                              notify(`Placed ${formatInr(jodiStake)} on Jodi #${padded}`);
                            } catch (err) {
                              notify((err as Error).message, true);
                            } finally {
                              setBusy(false);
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
            <div className="text-xs font-bold uppercase text-[#8F8CB8]">Recent Outcomes</div>
            {settledGameHistory.length === 0 ? (
              <p className="text-xs text-[#8F8CB8]">No settled rounds yet.</p>
            ) : (
              settledGameHistory.map((r) => (
                <div
                  key={r.id}
                  className="flex justify-between text-xs border-b border-white/[0.06] pb-1.5"
                >
                  <span className="font-numbers text-[#8F8CB8]">{r.periodCode}</span>
                  <span className="font-bold text-[#22C55E]">Outcome #{r.winningOutcome}</span>
                </div>
              ))
            )}
          </div>

          <div className="gaming-card p-3.5 space-y-2">
            <div className="text-xs font-bold uppercase text-[#8F8CB8]">My Plays</div>
            {myFilteredEntries.length === 0 ? (
              <p className="text-xs text-[#8F8CB8]">No plays recorded in this game yet.</p>
            ) : (
              myFilteredEntries.map((e) => (
                <div
                  key={e.id}
                  className="flex justify-between items-center text-xs rounded-xl bg-[#15123A] px-3 py-2"
                >
                  <div>
                    <div className="font-bold text-white">Pick: {e.selection}</div>
                    <div className="text-[11px] text-[#8F8CB8]">
                      {formatTs(e.createdAt)} &bull; {formatInr(e.stake)}
                    </div>
                  </div>
                  <span
                    className={`font-numbers font-bold ${
                      e.status === "WON"
                        ? "text-[#22C55E]"
                        : e.status === "LOST"
                          ? "text-[#EF4444]"
                          : "text-[#FFC933]"
                    }`}
                  >
                    {e.status === "WON" ? `+${formatInr(e.payout)}` : e.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Result Modal */}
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
