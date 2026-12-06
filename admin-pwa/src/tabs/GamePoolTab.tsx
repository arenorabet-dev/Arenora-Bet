import { useEffect, useState } from "react";
import { RefreshCw, Sparkles, Gavel, Dices, Timer, Search, History } from "lucide-react";
import {
  GameEntry,
  GameRound,
  formatInr,
  formatTs,
  summarizeRoundPool
} from "../types";
import {
  autoSettleLeastPayoutRound,
  createGameRound,
  setRoundSettlementMode,
  settleGameRound,
  syncLiveGameRounds,
  triggerAutoSettleExpired
} from "../services/adminFirestore";

function getDigitChipColor(digit: string): string {
  const d = parseInt(digit, 10);
  if (d === 0) return "linear-gradient(135deg, #EF4444 50%, #A855F7 50%)";
  if (d === 5) return "linear-gradient(135deg, #22C55E 50%, #A855F7 50%)";
  return d % 2 === 1 ? "#22C55E" : "#EF4444";
}

interface Props {
  gameType: "BIG_SMALL" | "COLOR_PREDICTION" | "NUMBER_DRAW";
  rounds: GameRound[];
  allEntries: GameEntry[];
  notify: (msg: string, isError?: boolean) => void;
}

export function GamePoolTab({ gameType, rounds, allEntries, notify }: Props) {
  const [busy, setBusy] = useState(false);
  const [nowMs, setNowMs] = useState(Date.now());
  const [manualOutcomes, setManualOutcomes] = useState<Record<string, string>>({});
  const [historyDate, setHistoryDate] = useState("");
  const [historyQuery, setHistoryQuery] = useState("");
  const [lastSyncedLabel, setLastSyncedLabel] = useState(() =>
    new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })
  );

  const [rMarket, setRMarket] = useState(
    gameType === "BIG_SMALL" ? "BS_3M" : gameType === "COLOR_PREDICTION" ? "CP_3M" : "GALI"
  );
  const [rTitle, setRTitle] = useState(
    gameType === "BIG_SMALL"
      ? "Big / Small 3-Min"
      : gameType === "COLOR_PREDICTION"
        ? "Color Prediction 3-Min"
        : "Gali Super Jodi"
  );
  const [rPeriod, setRPeriod] = useState("");

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => {
      syncLiveGameRounds().catch(() => {});
      triggerAutoSettleExpired().catch(() => {});
      setLastSyncedLabel(
        new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })
      );
    }, 30000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    setRMarket(gameType === "BIG_SMALL" ? "BS_3M" : gameType === "COLOR_PREDICTION" ? "CP_3M" : "GALI");
    setRTitle(
      gameType === "BIG_SMALL"
        ? "Big / Small 3-Min"
        : gameType === "COLOR_PREDICTION"
          ? "Color Prediction 3-Min"
          : "Gali Super Jodi"
    );
  }, [gameType]);

  const filteredRounds = rounds.filter((r) => r.gameType === gameType);
  const openRounds = filteredRounds.filter((r) => r.status === "OPEN");
  const settledRounds = filteredRounds.filter((r) => {
    if (r.status !== "SETTLED") return false;
    if (historyDate && r.createdAt?.toDate) {
      if (r.createdAt.toDate().toISOString().slice(0, 10) !== historyDate) return false;
    }
    const q = historyQuery.trim().toLowerCase();
    if (q) {
      const rEntries = allEntries.filter((e) => e.roundId === r.id);
      const matchPeriod = r.periodCode.toLowerCase().includes(q) || (r.winningOutcome || "").toLowerCase().includes(q);
      const matchEntry = rEntries.some(
        (e) => e.userId.toLowerCase().includes(q) || e.selection.toLowerCase().includes(q)
      );
      return matchPeriod || matchEntry;
    }
    return true;
  });

  const sectionLabel =
    gameType === "BIG_SMALL"
      ? "Big / Small (3-Min Auto Lobby)"
      : gameType === "COLOR_PREDICTION"
        ? "Color Prediction (3-Min Auto Lobby)"
        : "Gali / Disawar (00–99 Jodi)";

  const mult = gameType === "BIG_SMALL" ? 1.95 : gameType === "COLOR_PREDICTION" ? 2.0 : 90.0;

  async function handleCreateRound(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await createGameRound({
        gameType,
        market: rMarket,
        title: rTitle,
        periodCode: rPeriod,
        multiplier: mult,
        minStake: 10,
        maxStake: 10000
      });
      setRPeriod("");
      notify("Round opened in AUTO fallback mode.");
    } catch (err) {
      notify((err as Error).message, true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-sky-500/35 bg-slatecard p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-white">{sectionLabel}</h2>
              <span className="rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                Auto-Sync 30s &bull; {lastSyncedLabel}
              </span>
            </div>
            <p className="text-xs text-slate-400">
              {gameType === "NUMBER_DRAW"
                ? "Inspect stakes per Jodi (00–99), settle manually or trigger Least-Payout Auto settle."
                : "Single 3-Min lobby with 30s bet lock. Defaults to AUTO Least-Payout even if no Admin acts before 00:00."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await syncLiveGameRounds();
                  notify("Live lobbies synced (BS 3-Min, Color 3-Min, Gali & Disawar).");
                } catch (err) {
                  notify((err as Error).message, true);
                } finally {
                  setBusy(false);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3 py-2 text-xs font-bold text-slate-950"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Sync Live Slots
            </button>
            <button
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await triggerAutoSettleExpired();
                  notify("Expired rounds settled via Least-Payout.");
                } catch (err) {
                  notify((err as Error).message, true);
                } finally {
                  setBusy(false);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-3 py-2 text-xs font-bold text-slate-950"
            >
              <Sparkles className="h-3.5 w-3.5" /> Auto-Settle Expired
            </button>
          </div>
        </div>

        <form onSubmit={handleCreateRound} className="grid gap-2 sm:grid-cols-4 pt-2 border-t border-slate-800">
          {gameType === "NUMBER_DRAW" ? (
            <select
              value={rMarket}
              onChange={(e) => {
                const m = e.target.value;
                setRMarket(m);
                setRTitle(
                  m === "GALI"
                    ? "Gali Super Jodi"
                    : m === "DISAWAR"
                      ? "Disawar Royal Jodi"
                      : "Faridabad Special Jodi"
                );
              }}
              className="rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white"
            >
              <option value="GALI">Gali</option>
              <option value="DISAWAR">Disawar</option>
              <option value="FARIDABAD">Faridabad</option>
            </select>
          ) : (
            <input
              value={rMarket}
              readOnly
              className="rounded-xl border border-slate-800 bg-obsidian-deep px-3 py-2 text-sm text-slate-400"
            />
          )}
          <input
            value={rTitle}
            onChange={(e) => setRTitle(e.target.value)}
            placeholder="Round Title"
            className="rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white"
          />
          <input
            value={rPeriod}
            onChange={(e) => setRPeriod(e.target.value)}
            placeholder="Period Code"
            className="rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white"
          />
          <button
            disabled={busy || rPeriod.trim().length < 2}
            className="rounded-xl bg-emerald-500 px-3 py-2 text-sm font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-40"
          >
            Open Round ({mult}x)
          </button>
        </form>
      </div>

      <div className="space-y-4">
        {openRounds.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-slatecard p-4 text-sm text-slate-400">
            No OPEN rounds for this game right now. Click &quot;Sync Live Slots&quot; above.
          </div>
        ) : (
          openRounds.map((round) => {
            const entries = allEntries.filter((e) => e.roundId === round.id && e.status === "OPEN");
            const pool = summarizeRoundPool(round.gameType, entries);
            const mode = round.settlementMode || "AUTO";
            const outcomeInput = manualOutcomes[round.id] ?? pool.leastPayoutOutcome;
            const minPay = Math.min(...pool.outcomeLiabilities.map((o) => o.totalPayoutLiability));
            const remainingSec =
              round.endsAtMillis && round.endsAtMillis > 0
                ? Math.max(0, Math.floor((round.endsAtMillis - nowMs) / 1000))
                : null;
            const mm = remainingSec !== null ? String(Math.floor(remainingSec / 60)).padStart(2, "0") : null;
            const ss = remainingSec !== null ? String(remainingSec % 60).padStart(2, "0") : null;

            return (
              <div
                key={round.id}
                className={`rounded-2xl border p-4 space-y-3 bg-slatecard ${
                  mode === "AUTO" ? "border-sky-500/50" : "border-amber-500/50"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-base font-bold text-white">{round.title}</span>
                      {mm !== null && (
                        <span
                          className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-bold tabular-nums ${
                            remainingSec !== null && remainingSec <= 30
                              ? "bg-red-500/20 text-red-300 border border-red-500/40"
                              : "bg-sky-500/15 text-sky-300 border border-sky-500/30"
                          }`}
                        >
                          <Timer className="h-3 w-3" /> {mm}:{ss}
                          {remainingSec !== null && remainingSec <= 30 ? " (LOCKED)" : ""}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-400">
                      {round.periodCode} &bull; {round.market || round.gameType} &bull;{" "}
                      <span className="text-emerald-300 font-semibold">
                        {pool.totalTickets} bets / {formatInr(pool.totalStake)} pooled
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          await setRoundSettlementMode(round.id, "MANUAL");
                          notify("Mode set to MANUAL (auto-fallback if unpicked).");
                        } catch (err) {
                          notify((err as Error).message, true);
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold ${
                        mode === "MANUAL"
                          ? "bg-amber-500 text-slate-950"
                          : "bg-slate-800 text-slate-300"
                      }`}
                    >
                      <Gavel className="h-3.5 w-3.5" /> Manual
                    </button>
                    <button
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          await setRoundSettlementMode(round.id, "AUTO");
                          notify("Mode set to AUTO (Least Payout).");
                        } catch (err) {
                          notify((err as Error).message, true);
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold ${
                        mode === "AUTO"
                          ? "bg-sky-500 text-slate-950"
                          : "bg-slate-800 text-slate-300"
                      }`}
                    >
                      <Sparkles className="h-3.5 w-3.5" /> Auto (Least Payout)
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/40 px-3 py-2 text-xs">
                  <span className="text-slate-200">
                    Suggested Least Payout Winner:{" "}
                    <strong className="text-emerald-300 text-sm">#{pool.leastPayoutOutcome}</strong>
                  </span>
                  <span className="font-bold tabular-nums text-emerald-300">
                    Total Payout Liability: {formatInr(pool.leastPayoutAmount)}
                  </span>
                </div>

                {round.gameType === "BIG_SMALL" && (
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <div className="rounded-xl border border-amber-500/35 bg-obsidian-deep p-2.5">
                        <div className="text-xs font-semibold text-amber-300">BIG (5–9)</div>
                        <div className="font-bold tabular-nums text-white">{formatInr(pool.stakeBySelection["BIG"] || 0)}</div>
                        <div className="text-[11px] text-slate-400">{pool.ticketsBySelection["BIG"] || 0} ticket(s)</div>
                      </div>
                      <div className="rounded-xl border border-sky-500/35 bg-obsidian-deep p-2.5">
                        <div className="text-xs font-semibold text-sky-300">SMALL (0–4)</div>
                        <div className="font-bold tabular-nums text-white">{formatInr(pool.stakeBySelection["SMALL"] || 0)}</div>
                        <div className="text-[11px] text-slate-400">{pool.ticketsBySelection["SMALL"] || 0} ticket(s)</div>
                      </div>
                    </div>
                    <div className="grid grid-cols-5 gap-1.5">
                      {pool.outcomeLiabilities.map((o) => {
                        const isLow = Math.abs(o.totalPayoutLiability - minPay) < 0.01;
                        const isPicked = outcomeInput === o.outcome;
                        return (
                          <button
                            key={o.outcome}
                            type="button"
                            onClick={() => setManualOutcomes({ ...manualOutcomes, [round.id]: o.outcome })}
                            className={`rounded-xl border p-2 text-center transition ${
                              isPicked
                                ? "border-amber-400 bg-amber-500/20"
                                : isLow
                                  ? "border-emerald-500/70 bg-emerald-950/50"
                                  : "border-slate-800 bg-obsidian-deep"
                            }`}
                          >
                            <span
                              className="mx-auto flex h-7 w-7 items-center justify-center rounded-full text-xs font-extrabold text-white shadow"
                              style={{ background: getDigitChipColor(o.outcome) }}
                            >
                              {o.outcome}
                            </span>
                            <div className="mt-1 text-[11px] text-amber-300 tabular-nums">₹{Math.round(o.directStake)}</div>
                            <div className="text-[10px] text-slate-400 tabular-nums">Pay ₹{Math.round(o.totalPayoutLiability)}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {round.gameType === "COLOR_PREDICTION" && (
                  <div className="space-y-2">
                    <div className="grid grid-cols-3 gap-2">
                      <div className="rounded-xl border border-emerald-500/35 bg-obsidian-deep p-2.5">
                        <div className="text-xs font-semibold text-emerald-300">GREEN (1,3,5,7,9)</div>
                        <div className="text-sm font-bold tabular-nums text-white">{formatInr(pool.stakeBySelection["GREEN"] || 0)}</div>
                        <div className="text-[11px] text-slate-400">{pool.ticketsBySelection["GREEN"] || 0} ticket(s)</div>
                      </div>
                      <div className="rounded-xl border border-violet-500/40 bg-obsidian-deep p-2.5">
                        <div className="text-xs font-semibold text-violet-300">VIOLET (0,5)</div>
                        <div className="text-sm font-bold tabular-nums text-white">{formatInr(pool.stakeBySelection["VIOLET"] || 0)}</div>
                        <div className="text-[11px] text-slate-400">{pool.ticketsBySelection["VIOLET"] || 0} ticket(s)</div>
                      </div>
                      <div className="rounded-xl border border-rose-500/35 bg-obsidian-deep p-2.5">
                        <div className="text-xs font-semibold text-rose-300">RED (0,2,4,6,8)</div>
                        <div className="text-sm font-bold tabular-nums text-white">{formatInr(pool.stakeBySelection["RED"] || 0)}</div>
                        <div className="text-[11px] text-slate-400">{pool.ticketsBySelection["RED"] || 0} ticket(s)</div>
                      </div>
                    </div>
                    <div className="grid grid-cols-5 gap-1.5">
                      {pool.outcomeLiabilities.map((o) => {
                        const isLow = Math.abs(o.totalPayoutLiability - minPay) < 0.01;
                        const isPicked = outcomeInput === o.outcome;
                        return (
                          <button
                            key={o.outcome}
                            type="button"
                            onClick={() => setManualOutcomes({ ...manualOutcomes, [round.id]: o.outcome })}
                            className={`rounded-xl border p-2 text-center transition ${
                              isPicked
                                ? "border-amber-400 bg-amber-500/20"
                                : isLow
                                  ? "border-emerald-500/70 bg-emerald-950/50"
                                  : "border-slate-800 bg-obsidian-deep"
                            }`}
                          >
                            <span
                              className="mx-auto flex h-7 w-7 items-center justify-center rounded-full text-xs font-extrabold text-white shadow"
                              style={{ background: getDigitChipColor(o.outcome) }}
                            >
                              {o.outcome}
                            </span>
                            <div className="mt-1 text-[11px] text-amber-300 tabular-nums">₹{Math.round(o.directStake)}</div>
                            <div className="text-[10px] text-slate-400 tabular-nums">Pay ₹{Math.round(o.totalPayoutLiability)}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {round.gameType === "NUMBER_DRAW" && (
                  <div className="space-y-1.5">
                    {pool.outcomeLiabilities.filter((o) => o.directStake > 0).length === 0 ? (
                      <div className="rounded-xl bg-obsidian-deep p-3 text-xs text-slate-400">
                        No Jodi bets yet. Un-bet Jodis (00–99) have ₹0 payout liability.
                      </div>
                    ) : (
                      <div className="grid gap-1.5 sm:grid-cols-2">
                        {pool.outcomeLiabilities
                          .filter((o) => o.directStake > 0)
                          .sort((a, b) => b.totalPayoutLiability - a.totalPayoutLiability)
                          .slice(0, 14)
                          .map((j) => (
                            <button
                              key={j.outcome}
                              type="button"
                              onClick={() => setManualOutcomes({ ...manualOutcomes, [round.id]: j.outcome })}
                              className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs ${
                                outcomeInput === j.outcome
                                  ? "border-amber-400 bg-amber-500/20"
                                  : "border-slate-800 bg-obsidian-deep"
                              }`}
                            >
                              <span className="font-bold text-amber-300">
                                Jodi #{j.outcome} ({j.ticketCount})
                              </span>
                              <span className="tabular-nums text-slate-200">
                                Staked {formatInr(j.directStake)} &rarr; Pay {formatInr(j.totalPayoutLiability)}
                              </span>
                            </button>
                          ))}
                      </div>
                    )}
                  </div>
                )}

                <button
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      const res = await autoSettleLeastPayoutRound(round.id);
                      notify(`Auto-settled (${round.periodCode}) -> Winner #${res}`);
                    } catch (err) {
                      notify((err as Error).message, true);
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 py-2.5 text-sm font-bold text-slate-950 hover:bg-sky-400 disabled:opacity-40"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>
                    Auto-Settle Least Payout (#{pool.leastPayoutOutcome} &bull; Pay {formatInr(pool.leastPayoutAmount)})
                  </span>
                </button>

                <div className="flex flex-wrap gap-2 pt-1 border-t border-slate-800">
                  <input
                    value={outcomeInput}
                    onChange={(e) => setManualOutcomes({ ...manualOutcomes, [round.id]: e.target.value.toUpperCase() })}
                    placeholder={
                      round.gameType === "BIG_SMALL"
                        ? "0-9, BIG or SMALL"
                        : round.gameType === "COLOR_PREDICTION"
                          ? "0-9, GREEN, RED or VIOLET"
                          : "00-99 Jodi"
                    }
                    className="flex-1 min-w-[140px] rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const rand =
                        round.gameType === "NUMBER_DRAW"
                          ? String(Math.floor(Math.random() * 100)).padStart(2, "0")
                          : String(Math.floor(Math.random() * 10));
                      setManualOutcomes({ ...manualOutcomes, [round.id]: rand });
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-200"
                  >
                    <Dices className="h-4 w-4" /> Random
                  </button>
                  <button
                    disabled={busy || !outcomeInput.trim()}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        const out = await settleGameRound(round.id, outcomeInput, false);
                        notify(`Settled manually -> #${out}`);
                      } catch (err) {
                        notify((err as Error).message, true);
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="rounded-xl bg-emerald-500 px-4 py-2 text-sm font-bold text-slate-950 disabled:opacity-40"
                  >
                    Manual Settle
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="rounded-2xl border border-slate-800 bg-slatecard p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-300">
            <History className="h-4 w-4 text-amber-400" />
            <span>Settled Game History ({settledRounds.length})</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={historyDate}
              onChange={(e) => setHistoryDate(e.target.value)}
              className="rounded-xl border border-slate-700 bg-obsidian-deep px-2.5 py-1.5 text-xs text-white"
            />
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-2" />
              <input
                value={historyQuery}
                onChange={(e) => setHistoryQuery(e.target.value)}
                placeholder="Period / UID / Pick..."
                className="rounded-xl border border-slate-700 bg-obsidian-deep pl-8 pr-3 py-1.5 text-xs text-white"
              />
            </div>
          </div>
        </div>

        {settledRounds.length === 0 ? (
          <div className="text-xs text-slate-400 py-3 text-center">No settled rounds matching filter.</div>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {settledRounds.slice(0, 30).map((r) => {
              const rEntries = allEntries.filter((e) => e.roundId === r.id);
              const totalStake = rEntries.reduce((s, e) => s + (e.stake || 0), 0);
              const totalPayout = rEntries.reduce((s, e) => s + (e.payout || 0), 0);
              const isDigit = /^[0-9]$/.test((r.winningOutcome || "").trim());
              return (
                <div
                  key={r.id}
                  className="rounded-xl border border-slate-800 bg-obsidian-deep px-3 py-2.5 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-white truncate">{r.periodCode}</div>
                    <div className="text-[11px] text-slate-400">
                      {r.settlementMode || "AUTO"} &bull; {formatTs(r.createdAt)}
                    </div>
                    <div className="text-[10px] text-slate-400 tabular-nums">
                      {rEntries.length} bets &bull; Pool {formatInr(totalStake)} &rarr;{" "}
                      <span className="text-emerald-300 font-semibold">Paid {formatInr(totalPayout)}</span>
                    </div>
                  </div>
                  {isDigit ? (
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-extrabold text-white shadow"
                      style={{ background: getDigitChipColor(r.winningOutcome) }}
                    >
                      {r.winningOutcome}
                    </span>
                  ) : (
                    <span className="shrink-0 rounded-lg bg-emerald-500/20 px-2.5 py-1 font-extrabold text-emerald-300">
                      #{r.winningOutcome}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
