import { useEffect, useState } from "react";
import { BookOpen, Clock, Dices, Flame, History, Lock, Palette, Sparkles, Trophy } from "lucide-react";
import {
  AppConfig,
  GameEntry,
  GameRound,
  Tournament,
  TournamentRegistration,
  formatInr,
  formatTs
} from "../types";
import { ensureLiveLobbiesAndSettle, joinTournament, placeGameEntry } from "../services/playerFirestore";
import { PlayGameSection } from "./HomeTab";

interface Props {
  activeGame: PlayGameSection;
  onChangeGame: (g: PlayGameSection) => void;
  appConfig: AppConfig | null;
  tournaments: Tournament[];
  registrations: TournamentRegistration[];
  rounds: GameRound[];
  myEntries: GameEntry[];
  notify: (msg: string, isError?: boolean) => void;
}

export function PlayTab({
  activeGame,
  onChangeGame,
  appConfig,
  tournaments,
  registrations,
  rounds,
  myEntries,
  notify
}: Props) {
  const [nowMs, setNowMs] = useState(Date.now());
  const [busy, setBusy] = useState(false);

  // Free Fire Join modal
  const [joinTarget, setJoinTarget] = useState<Tournament | null>(null);
  const [ign, setIgn] = useState("");
  const [ffUid, setFfUid] = useState("");

  // 3-Min Games View State
  const [subView, setSubView] = useState<"PLAY" | "RULES" | "HISTORY">("PLAY");
  const [selectedPick, setSelectedPick] = useState<string>("BIG");
  const [baseStake, setBaseStake] = useState<number>(10);
  const [mult, setMult] = useState<number>(1);

  // Gali/Disawar State
  const [jodiInput, setJodiInput] = useState<Record<string, string>>({});
  const [jodiStake, setJodiStake] = useState<number>(20);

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

  const activeRound = activeGame === "BIG_SMALL" ? bsRound : activeGame === "COLOR_PREDICTION" ? cpRound : undefined;
  const remSec =
    activeRound?.endsAtMillis && activeRound.endsAtMillis > 0
      ? Math.max(0, Math.floor((activeRound.endsAtMillis - nowMs) / 1000))
      : 0;
  const isLocked = activeRound ? remSec <= 30 : false;
  const mm = String(Math.floor(remSec / 60)).padStart(2, "0");
  const ss = String(remSec % 60).padStart(2, "0");

  // Trigger auto-settle & next 3-min lobby creation whenever timer hits 0
  useEffect(() => {
    if (
      (activeGame === "BIG_SMALL" || activeGame === "COLOR_PREDICTION") &&
      activeRound &&
      activeRound.endsAtMillis &&
      nowMs >= activeRound.endsAtMillis
    ) {
      ensureLiveLobbiesAndSettle().catch(() => {});
    }
  }, [activeGame, activeRound, nowMs]);

  const totalStake = baseStake * mult;

  async function handlePlace3MinBet(round: GameRound | undefined) {
    if (!round) {
      await ensureLiveLobbiesAndSettle();
      notify("Refreshing active 3-min round, tap again in a second.");
      return;
    }
    setBusy(true);
    try {
      await placeGameEntry({ round, selection: selectedPick, stake: totalStake });
      notify(`Bet placed: ${selectedPick} for ${formatInr(totalStake)}`);
    } catch (err) {
      notify((err as Error).message, true);
    } finally {
      setBusy(false);
    }
  }

  const settledGameHistory = rounds
    .filter((r) => r.status === "SETTLED" && r.gameType === activeGame)
    .slice(0, 15);
  const myFilteredEntries = myEntries.filter((e) => e.gameType === activeGame).slice(0, 20);

  return (
    <div className="space-y-4">
      {/* 4 Game Tabs */}
      <div className="grid grid-cols-4 gap-1.5 rounded-2xl border border-slate-800 bg-slatecard p-1">
        {(
          [
            { id: "FREE_FIRE", label: "Free Fire", icon: <Flame className="h-3.5 w-3.5" /> },
            { id: "BIG_SMALL", label: "Big/Small", icon: <Sparkles className="h-3.5 w-3.5" /> },
            { id: "COLOR_PREDICTION", label: "Color Win", icon: <Palette className="h-3.5 w-3.5" /> },
            { id: "NUMBER_DRAW", label: "Gali/Disawar", icon: <Dices className="h-3.5 w-3.5" /> }
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            onClick={() => onChangeGame(tab.id)}
            className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-2 px-1 text-[11px] font-bold transition ${
              activeGame === tab.id ? "bg-amber-500 text-slate-950" : "text-slate-300 hover:bg-slate-elevated"
            }`}
          >
            {tab.icon}
            <span className="truncate max-w-full">{tab.label}</span>
          </button>
        ))}
      </div>

      {/* 1. FREE FIRE TOURNAMENTS */}
      {activeGame === "FREE_FIRE" && (
        <div className="space-y-3">
          {tournaments.length === 0 ? (
            <div className="rounded-2xl border border-slate-800 bg-slatecard p-6 text-center text-sm text-slate-400">
              No Free Fire tournaments posted yet.
            </div>
          ) : (
            tournaments.map((t) => {
              const myReg = registrations.find((r) => r.tournamentId === t.id);
              const isFull = t.filledSlots >= t.maxSlots;
              return (
                <div key={t.id} className="overflow-hidden rounded-2xl border border-slate-800 bg-slatecard">
                  {t.bannerImageBase64 && (
                    <img
                      src={`data:image/jpeg;base64,${t.bannerImageBase64}`}
                      alt={t.title}
                      className="max-h-44 w-full object-cover"
                    />
                  )}
                  <div className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-extrabold text-white text-base">{t.title}</div>
                        <div className="text-xs text-slate-400">
                          {t.mode} &bull; {t.mapName} &bull; {t.startTimeLabel}
                        </div>
                      </div>
                      <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-xs font-bold text-amber-300">
                        {t.status}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 rounded-xl bg-obsidian-deep p-2.5 text-xs">
                      <div>
                        <div className="text-slate-400">Prize Pool</div>
                        <div className="font-bold text-emerald-300">{formatInr(t.prizePool)}</div>
                      </div>
                      <div>
                        <div className="text-slate-400">Per Kill</div>
                        <div className="font-bold text-amber-300">{formatInr(t.perKillReward)}</div>
                      </div>
                      <div>
                        <div className="text-slate-400">Slots</div>
                        <div className="font-bold text-white">
                          {t.filledSlots}/{t.maxSlots}
                        </div>
                      </div>
                    </div>

                    {myReg ? (
                      <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/40 p-3 text-xs space-y-1">
                        <div className="font-bold text-emerald-300">
                          Joined as {myReg.ign} (UID: {myReg.uid})
                        </div>
                        {t.roomReleased && t.roomId ? (
                          <div className="text-white font-semibold">
                            Room ID: <span className="text-amber-300">{t.roomId}</span> &bull; Pass:{" "}
                            <span className="text-amber-300">{t.roomPassword}</span>
                          </div>
                        ) : (
                          <div className="text-slate-300">Room ID &amp; Password will appear here 15 mins before start.</div>
                        )}
                      </div>
                    ) : (
                      <button
                        disabled={t.status !== "UPCOMING" || isFull}
                        onClick={() => setJoinTarget(t)}
                        className="w-full rounded-xl bg-amber-500 py-2.5 text-sm font-extrabold text-slate-950 disabled:opacity-40"
                      >
                        {isFull
                          ? "Match Full"
                          : t.status !== "UPCOMING"
                            ? `Status: ${t.status}`
                            : `Join Match (${formatInr(t.entryFee)})`}
                      </button>
                    )}

                    {t.resultSummary && (
                      <div className="flex items-center gap-1.5 text-xs text-sky-300">
                        <Trophy className="h-3.5 w-3.5" /> {t.resultSummary}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* 2 & 3. BIG/SMALL 3-MIN & COLOR PREDICTION 3-MIN */}
      {(activeGame === "BIG_SMALL" || activeGame === "COLOR_PREDICTION") && (
        <div className="space-y-4">
          {((activeGame === "BIG_SMALL" && appConfig?.bigSmallEnabled === false) ||
            (activeGame === "COLOR_PREDICTION" && appConfig?.colorPredictionEnabled === false)) ? (
            <div className="rounded-2xl border border-slate-800 bg-slatecard p-6 text-center text-sm text-slate-400">
              This game lobby is temporarily paused by the operator.
            </div>
          ) : (
            <>
              {/* Ticket Header + Countdown */}
              <div className="rounded-2xl border border-amber-500/35 bg-slatecard p-4 flex items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-bold text-amber-400 uppercase">
                    <Clock className="h-3.5 w-3.5" />
                    <span>{activeGame === "BIG_SMALL" ? "Big / Small 3-Min" : "Color Win 3-Min"}</span>
                  </div>
                  <div className="mt-1 font-mono text-sm font-bold text-white">
                    {activeRound?.periodCode || "Syncing Lobby..."}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Auto Least-Payout Fallback Active
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-[10px] font-semibold uppercase text-slate-400">Time Remaining</div>
                  <div className={`mt-0.5 font-mono text-2xl font-black tabular-nums ${isLocked ? "text-red-400" : "text-emerald-300"}`}>
                    {mm}:{ss}
                  </div>
                  {isLocked && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-red-500/20 px-2 py-0.5 text-[10px] font-bold text-red-300">
                      <Lock className="h-3 w-3" /> Last 30s Locked
                    </span>
                  )}
                </div>
              </div>

              {/* Play / Rules / History Sub-tabs */}
              <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-slate-800 bg-obsidian-deep p-1">
                {(
                  [
                    { id: "PLAY", label: "Play", icon: <Sparkles className="h-3.5 w-3.5" /> },
                    { id: "RULES", label: "Rules", icon: <BookOpen className="h-3.5 w-3.5" /> },
                    { id: "HISTORY", label: "History", icon: <History className="h-3.5 w-3.5" /> }
                  ] as const
                ).map((st) => (
                  <button
                    key={st.id}
                    onClick={() => setSubView(st.id)}
                    className={`flex items-center justify-center gap-1 rounded-lg py-2 text-xs font-bold ${
                      subView === st.id ? "bg-slate-elevated text-amber-300 border border-amber-500/30" : "text-slate-400"
                    }`}
                  >
                    {st.icon} {st.label}
                  </button>
                ))}
              </div>

              {subView === "PLAY" && (
                <div className="rounded-2xl border border-slate-800 bg-slatecard p-4 space-y-4">
                  {/* Option A: BIG / SMALL ONLY */}
                  {activeGame === "BIG_SMALL" && (
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setSelectedPick("BIG")}
                        className={`rounded-2xl py-3.5 font-black text-base transition border ${
                          selectedPick === "BIG"
                            ? "bg-amber-500 text-slate-950 border-amber-300 shadow-lg"
                            : "bg-amber-500/15 text-amber-300 border-amber-500/40"
                        }`}
                      >
                        BIG (5–9) &bull; 1.95x
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedPick("SMALL")}
                        className={`rounded-2xl py-3.5 font-black text-base transition border ${
                          selectedPick === "SMALL"
                            ? "bg-sky-500 text-slate-950 border-sky-300 shadow-lg"
                            : "bg-sky-500/15 text-sky-300 border-sky-500/40"
                        }`}
                      >
                        SMALL (0–4) &bull; 1.95x
                      </button>
                    </div>
                  )}

                  {/* Option B: COLOR PREDICTION ONLY (Green / Violet / Red) */}
                  {activeGame === "COLOR_PREDICTION" && (
                    <div className="grid grid-cols-3 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setSelectedPick("GREEN")}
                        className={`rounded-2xl py-3 font-extrabold text-sm transition border ${
                          selectedPick === "GREEN"
                            ? "bg-emerald-500 text-slate-950 border-emerald-300 shadow-lg"
                            : "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
                        }`}
                      >
                        GREEN
                        <div className="text-[10px] font-bold">2x</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedPick("VIOLET")}
                        className={`rounded-2xl py-3 font-extrabold text-sm transition border ${
                          selectedPick === "VIOLET"
                            ? "bg-violet-500 text-white border-violet-300 shadow-lg"
                            : "bg-violet-500/15 text-violet-300 border-violet-500/40"
                        }`}
                      >
                        VIOLET
                        <div className="text-[10px] font-bold">4.5x</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedPick("RED")}
                        className={`rounded-2xl py-3 font-extrabold text-sm transition border ${
                          selectedPick === "RED"
                            ? "bg-rose-500 text-white border-rose-300 shadow-lg"
                            : "bg-rose-500/15 text-rose-300 border-rose-500/40"
                        }`}
                      >
                        RED
                        <div className="text-[10px] font-bold">2x</div>
                      </button>
                    </div>
                  )}

                  {/* Number Chips 0–9 (9x) */}
                  <div>
                    <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
                      <span>Or Pick Exact Number (0–9)</span>
                      <span className="font-bold text-amber-300">9x Payout</span>
                    </div>
                    <div className="grid grid-cols-5 gap-2">
                      {Array.from({ length: 10 }, (_, i) => String(i)).map((num) => {
                        const d = Number(num);
                        const isSelected = selectedPick === num;
                        const chipStyle =
                          activeGame === "BIG_SMALL"
                            ? isSelected
                              ? "bg-amber-500 text-slate-950 border-amber-300"
                              : d >= 5
                                ? "border-amber-500/35 bg-obsidian-deep text-amber-300"
                                : "border-sky-500/35 bg-obsidian-deep text-sky-300"
                            : isSelected
                              ? "bg-white text-slate-950 border-white"
                              : d === 0 || d === 5
                                ? "border-violet-500/60 bg-violet-950/40 text-violet-200"
                                : d % 2 === 1
                                  ? "border-emerald-500/50 bg-emerald-950/35 text-emerald-300"
                                  : "border-rose-500/50 bg-rose-950/35 text-rose-300";

                        return (
                          <button
                            key={num}
                            type="button"
                            onClick={() => setSelectedPick(num)}
                            className={`h-11 rounded-full border font-black text-base transition ${chipStyle}`}
                          >
                            {num}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Stake + Multiplier Controls */}
                  <div className="space-y-2.5 pt-2 border-t border-slate-800">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {[10, 50, 100, 500].map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => setBaseStake(amt)}
                          className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
                            baseStake === amt ? "bg-amber-500 text-slate-950" : "bg-obsidian-deep text-slate-300 border border-slate-800"
                          }`}
                        >
                          ₹{amt}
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
                            mult === m ? "bg-sky-500 text-slate-950" : "bg-obsidian-deep text-slate-300 border border-slate-800"
                          }`}
                        >
                          x{m}
                        </button>
                      ))}
                      <div className="ml-auto text-xs font-bold text-slate-300">
                        Total: <span className="text-emerald-300">{formatInr(totalStake)}</span>
                      </div>
                    </div>
                  </div>

                  <button
                    disabled={busy || isLocked}
                    onClick={() => handlePlace3MinBet(activeRound)}
                    className="w-full rounded-2xl bg-emerald-500 py-3 text-sm font-black text-slate-950 hover:bg-emerald-400 disabled:opacity-40"
                  >
                    {isLocked
                      ? "Betting Locked (Last 30s)"
                      : `Place Bet on ${selectedPick} (${formatInr(totalStake)})`}
                  </button>
                </div>
              )}

              {subView === "RULES" && (
                <div className="rounded-2xl border border-slate-800 bg-slatecard p-4 text-xs text-slate-300 space-y-2">
                  <div className="font-bold text-amber-300 text-sm">
                    {activeGame === "BIG_SMALL" ? "Big / Small 3-Min Rules" : "Color Prediction 3-Min Rules"}
                  </div>
                  <p>1. Every round runs for 3 minutes. Betting locks automatically when 30 seconds remain.</p>
                  {activeGame === "BIG_SMALL" ? (
                    <>
                      <p>2. <strong>BIG (5–9)</strong> pays <strong>1.95x</strong>. <strong>SMALL (0–4)</strong> pays <strong>1.95x</strong>.</p>
                      <p>3. Exact digit <strong>0–9</strong> pays <strong>9.0x</strong>.</p>
                    </>
                  ) : (
                    <>
                      <p>2. <strong>GREEN (1,3,5,7,9)</strong> &amp; <strong>RED (0,2,4,6,8)</strong> pay <strong>2.0x</strong>.</p>
                      <p>3. <strong>VIOLET (0, 5)</strong> pays <strong>4.5x</strong>. Exact digit <strong>0–9</strong> pays <strong>9.0x</strong>.</p>
                    </>
                  )}
                  <p>4. At 00:00, if Admin has not set a manual outcome, Auto Least-Payout settles the round instantly.</p>
                </div>
              )}

              {subView === "HISTORY" && (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-slate-800 bg-slatecard p-3.5 space-y-2">
                    <div className="text-xs font-bold uppercase text-slate-400">Recent Round Results</div>
                    {settledGameHistory.length === 0 ? (
                      <div className="text-xs text-slate-500">No settled rounds yet.</div>
                    ) : (
                      <div className="space-y-1.5">
                        {settledGameHistory.map((r) => (
                          <div key={r.id} className="flex items-center justify-between text-xs border-b border-slate-800/70 pb-1.5">
                            <span className="font-mono text-slate-300">{r.periodCode}</span>
                            <span className="rounded-md bg-emerald-500/20 px-2 py-0.5 font-extrabold text-emerald-300">
                              Outcome #{r.winningOutcome}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="rounded-2xl border border-slate-800 bg-slatecard p-3.5 space-y-2">
                    <div className="text-xs font-bold uppercase text-slate-400">My Bet History</div>
                    {myFilteredEntries.length === 0 ? (
                      <div className="text-xs text-slate-500">You haven&apos;t placed bets in this game yet.</div>
                    ) : (
                      <div className="space-y-2">
                        {myFilteredEntries.map((e) => (
                          <div key={e.id} className="flex items-center justify-between text-xs rounded-xl bg-obsidian-deep px-3 py-2">
                            <div>
                              <div className="font-bold text-white">Pick: {e.selection}</div>
                              <div className="text-[11px] text-slate-400">{formatTs(e.createdAt)} &bull; Stake {formatInr(e.stake)}</div>
                            </div>
                            <div className="text-right">
                              <span
                                className={`font-bold ${
                                  e.status === "WON" ? "text-emerald-300" : e.status === "LOST" ? "text-rose-400" : "text-amber-300"
                                }`}
                              >
                                {e.status === "WON" ? `+${formatInr(e.payout)}` : e.status}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* 4. GALI / DISAWAR JODI */}
      {activeGame === "NUMBER_DRAW" && (
        <div className="space-y-4">
          {appConfig?.numberDrawEnabled === false ? (
            <div className="rounded-2xl border border-slate-800 bg-slatecard p-6 text-center text-sm text-slate-400">
              Gali / Disawar markets are temporarily paused.
            </div>
          ) : (
            <>
              <div className="rounded-2xl border border-slate-800 bg-slatecard p-3.5 text-xs text-slate-300 flex items-center justify-between">
                <span>Pick a 2-digit Jodi (00–99) &bull; <strong className="text-amber-300">90x Payout</strong></span>
                <div className="flex items-center gap-1.5">
                  {[10, 20, 50, 100].map((s) => (
                    <button
                      key={s}
                      onClick={() => setJodiStake(s)}
                      className={`rounded-lg px-2 py-1 font-bold ${
                        jodiStake === s ? "bg-amber-500 text-slate-950" : "bg-obsidian-deep text-slate-300"
                      }`}
                    >
                      ₹{s}
                    </button>
                  ))}
                </div>
              </div>

              {drawRounds.length === 0 ? (
                <div className="rounded-2xl border border-slate-800 bg-slatecard p-5 text-center text-xs text-slate-400">
                  No open Gali / Disawar draws right now.
                </div>
              ) : (
                drawRounds.map((r) => {
                  const val = jodiInput[r.id] || "";
                  return (
                    <div key={r.id} className="rounded-2xl border border-amber-500/35 bg-slatecard p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="font-extrabold text-white">{r.title}</div>
                          <div className="text-xs text-slate-400">{r.periodCode} &bull; 90x Payout</div>
                        </div>
                        <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-xs font-bold text-emerald-300">OPEN</span>
                      </div>
                      <div className="flex gap-2">
                        <input
                          value={val}
                          maxLength={2}
                          onChange={(e) => setJodiInput({ ...jodiInput, [r.id]: e.target.value.replace(/\D/g, "") })}
                          placeholder="00–99"
                          className="w-28 rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-center font-mono text-lg font-bold text-amber-300"
                        />
                        <button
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
                          className="flex-1 rounded-xl bg-amber-500 py-2.5 text-sm font-extrabold text-slate-950 disabled:opacity-40"
                        >
                          Bet {formatInr(jodiStake)} (Win {formatInr(jodiStake * 90)})
                        </button>
                      </div>
                    </div>
                  );
                })
              )}

              {myFilteredEntries.length > 0 && (
                <div className="rounded-2xl border border-slate-800 bg-slatecard p-3.5 space-y-2">
                  <div className="text-xs font-bold uppercase text-slate-400">My Jodi Bets</div>
                  {myFilteredEntries.map((e) => (
                    <div key={e.id} className="flex items-center justify-between text-xs rounded-xl bg-obsidian-deep px-3 py-2">
                      <div>
                        <span className="font-bold text-amber-300">Jodi #{e.selection}</span> &bull; {formatInr(e.stake)}
                      </div>
                      <span className={e.status === "WON" ? "text-emerald-300 font-bold" : "text-slate-300"}>{e.status}</span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Join Tournament Modal */}
      {joinTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slatecard p-5 space-y-3">
            <h3 className="text-base font-bold text-white">Join {joinTarget.title}</h3>
            <p className="text-xs text-slate-400">
              Entry Fee: <strong className="text-amber-300">{formatInr(joinTarget.entryFee)}</strong> (up to 15% Bonus Cash allowed)
            </p>
            <input
              value={ign}
              onChange={(e) => setIgn(e.target.value)}
              placeholder="Free Fire In-Game Name (IGN)"
              className="w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2.5 text-sm text-white"
            />
            <input
              value={ffUid}
              onChange={(e) => setFfUid(e.target.value)}
              placeholder="Free Fire Numeric UID"
              className="w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2.5 text-sm text-white"
            />
            <div className="flex justify-end gap-2 pt-1">
              <button onClick={() => setJoinTarget(null)} className="rounded-xl px-4 py-2 text-sm text-slate-300">
                Cancel
              </button>
              <button
                disabled={busy || ign.trim().length < 2 || ffUid.trim().length < 5}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await joinTournament({ tournament: joinTarget, ign, uid: ffUid });
                    setJoinTarget(null);
                    setIgn("");
                    setFfUid("");
                    notify("Tournament slot confirmed!");
                  } catch (err) {
                    notify((err as Error).message, true);
                  } finally {
                    setBusy(false);
                  }
                }}
                className="rounded-xl bg-emerald-500 px-4 py-2 text-sm font-bold text-slate-950 disabled:opacity-40"
              >
                Confirm Join
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
