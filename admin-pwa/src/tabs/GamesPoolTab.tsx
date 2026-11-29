import { useState } from "react";
import { RefreshCw, Sparkles, Gavel, Dices, Trophy } from "lucide-react";
import {
  GameEntry,
  GameRound,
  Tournament,
  TournamentRegistration,
  formatInr,
  summarizeRoundPool
} from "../types";
import {
  autoSettleLeastPayoutRound,
  createGameRound,
  createTournament,
  distributeTournamentPrize,
  setRoundSettlementMode,
  settleGameRound,
  syncLiveGameRounds,
  updateTournamentRoom
} from "../services/adminFirestore";

interface Props {
  rounds: GameRound[];
  allEntries: GameEntry[];
  tournaments: Tournament[];
  registrations: TournamentRegistration[];
  notify: (msg: string, isError?: boolean) => void;
}

export function GamesPoolTab({ rounds, allEntries, tournaments, registrations, notify }: Props) {
  const [busy, setBusy] = useState(false);
  const [manualOutcomes, setManualOutcomes] = useState<Record<string, string>>({});

  // Custom round form
  const [rMarket, setRMarket] = useState("BIG_SMALL");
  const [rType, setRType] = useState<"BIG_SMALL" | "NUMBER_DRAW">("BIG_SMALL");
  const [rTitle, setRTitle] = useState("Big / Small 3-Min Arena");
  const [rPeriod, setRPeriod] = useState("");
  const [rMult, setRMult] = useState("1.95");

  // Tournament form
  const [tTitle, setTTitle] = useState("");
  const [tMode, setTMode] = useState<"SOLO" | "DUO" | "SQUAD">("SOLO");
  const [tMap, setTMap] = useState("Bermuda");
  const [tEntry, setTEntry] = useState("50");
  const [tPrize, setTPrize] = useState("1000");
  const [tKill, setTKill] = useState("15");
  const [tSlots, setTSlots] = useState("48");
  const [tTime, setTTime] = useState("Tonight 9:00 PM");

  // Room & prize state per tournament
  const [roomDrafts, setRoomDrafts] = useState<Record<string, { roomId: string; roomPassword: string; roomReleased: boolean; status: string }>>({});
  const [prizeTarget, setPrizeTarget] = useState<Tournament | null>(null);
  const [prizeRegId, setPrizeRegId] = useState("");
  const [prizeKills, setPrizeKills] = useState("5");
  const [prizeAmt, setPrizeAmt] = useState("500");
  const [prizeSummary, setPrizeSummary] = useState("");

  const openRounds = rounds.filter((r) => r.status === "OPEN");

  async function handleCreateRound(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await createGameRound({
        gameType: rType,
        market: rMarket,
        title: rTitle,
        periodCode: rPeriod,
        multiplier: Number(rMult) || (rType === "BIG_SMALL" ? 1.95 : 90),
        minStake: 10,
        maxStake: 10000
      });
      setRPeriod("");
      notify("Custom round opened.");
    } catch (err) {
      notify((err as Error).message, true);
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateTournament(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await createTournament({
        title: tTitle,
        mode: tMode,
        mapName: tMap,
        entryFee: Number(tEntry) || 0,
        prizePool: Number(tPrize) || 0,
        perKillReward: Number(tKill) || 0,
        maxSlots: Number(tSlots) || 48,
        startTimeLabel: tTime
      });
      setTTitle("");
      notify("Tournament published!");
    } catch (err) {
      notify((err as Error).message, true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Round Sync + Custom Creator */}
      <div className="rounded-2xl border border-sky-500/35 bg-slatecard p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-white">Big / Small &amp; Gali / Disawar Live Pools</h2>
            <p className="text-xs text-slate-400">
              Inspect exact money staked per option, toggle Manual vs Auto (Least Payout), and settle rounds.
            </p>
          </div>
          <button
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await syncLiveGameRounds();
                notify("Live Big/Small + Gali & Disawar slots synced!");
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
        </div>

        <form onSubmit={handleCreateRound} className="grid gap-2 sm:grid-cols-4 pt-2 border-t border-slate-800">
          <select
            value={rMarket}
            onChange={(e) => {
              const m = e.target.value;
              setRMarket(m);
              const t = m === "BIG_SMALL" ? "BIG_SMALL" : "NUMBER_DRAW";
              setRType(t);
              setRMult(t === "BIG_SMALL" ? "1.95" : "90");
              setRTitle(
                m === "BIG_SMALL"
                  ? "Big / Small 3-Min Arena"
                  : m === "GALI"
                    ? "Gali Super Jodi"
                    : m === "DISAWAR"
                      ? "Disawar Royal Jodi"
                      : "Faridabad Special Jodi"
              );
            }}
            className="rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white"
          >
            <option value="BIG_SMALL">Big / Small</option>
            <option value="GALI">Gali</option>
            <option value="DISAWAR">Disawar</option>
            <option value="FARIDABAD">Faridabad</option>
          </select>
          <input
            value={rTitle}
            onChange={(e) => setRTitle(e.target.value)}
            placeholder="Round Title"
            className="rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white"
          />
          <input
            value={rPeriod}
            onChange={(e) => setRPeriod(e.target.value)}
            placeholder="Period Code (e.g. GALI-29NOV)"
            className="rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white"
          />
          <button
            disabled={busy || rPeriod.trim().length < 2}
            className="rounded-xl bg-purple-600 px-3 py-2 text-sm font-bold text-white hover:bg-purple-500 disabled:opacity-40"
          >
            Open Round ({rMult}x)
          </button>
        </form>
      </div>

      {/* Live Open Rounds with Real-Time Stake Pool Breakdown */}
      <div className="space-y-4">
        {openRounds.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-slatecard p-4 text-sm text-slate-400">
            No OPEN rounds right now. Click &quot;Sync Live Slots&quot; above.
          </div>
        ) : (
          openRounds.map((round) => {
            const entries = allEntries.filter((e) => e.roundId === round.id && e.status === "OPEN");
            const pool = summarizeRoundPool(round.gameType, entries);
            const mode = round.settlementMode || "MANUAL";
            const outcomeInput = manualOutcomes[round.id] ?? pool.leastPayoutOutcome;
            const minPay = Math.min(...pool.outcomeLiabilities.map((o) => o.totalPayoutLiability));

            return (
              <div
                key={round.id}
                className={`rounded-2xl border p-4 space-y-3 bg-slatecard ${
                  mode === "AUTO" ? "border-purple-500/60" : "border-amber-500/40"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-base font-bold text-white">{round.title}</div>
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
                          notify("Mode set to MANUAL.");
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
                          ? "bg-purple-500 text-white"
                          : "bg-slate-800 text-slate-300"
                      }`}
                    >
                      <Sparkles className="h-3.5 w-3.5" /> Auto (Least Payout)
                    </button>
                  </div>
                </div>

                {/* Suggested Least-Payout Banner */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/40 px-3 py-2 text-xs">
                  <span className="text-slate-200">
                    Suggested Least Payout Winner:{" "}
                    <strong className="text-emerald-300 text-sm">#{pool.leastPayoutOutcome}</strong>
                  </span>
                  <span className="font-bold tabular-nums text-emerald-300">
                    Total Payout Liability: {formatInr(pool.leastPayoutAmount)}
                  </span>
                </div>

                {/* Live Money Breakdown */}
                {round.gameType === "BIG_SMALL" ? (
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <div className="rounded-xl border border-amber-500/30 bg-obsidian-deep p-2.5">
                        <div className="text-xs text-amber-300">BIG (5–9)</div>
                        <div className="font-bold tabular-nums text-white">{formatInr(pool.stakeBySelection["BIG"] || 0)}</div>
                        <div className="text-[11px] text-slate-400">{pool.ticketsBySelection["BIG"] || 0} ticket(s)</div>
                      </div>
                      <div className="rounded-xl border border-sky-500/30 bg-obsidian-deep p-2.5">
                        <div className="text-xs text-sky-300">SMALL (0–4)</div>
                        <div className="font-bold tabular-nums text-white">{formatInr(pool.stakeBySelection["SMALL"] || 0)}</div>
                        <div className="text-[11px] text-slate-400">{pool.ticketsBySelection["SMALL"] || 0} ticket(s)</div>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div className="rounded-xl border border-emerald-500/30 bg-obsidian-deep p-2">
                        <div className="text-[11px] text-emerald-300">JADE (Odd)</div>
                        <div className="text-sm font-bold tabular-nums text-white">{formatInr(pool.stakeBySelection["JADE"] || 0)}</div>
                        <div className="text-[10px] text-slate-400">{pool.ticketsBySelection["JADE"] || 0} ticket(s)</div>
                      </div>
                      <div className="rounded-xl border border-purple-500/30 bg-obsidian-deep p-2">
                        <div className="text-[11px] text-purple-300">VIOLET (0,5)</div>
                        <div className="text-sm font-bold tabular-nums text-white">{formatInr(pool.stakeBySelection["VIOLET"] || 0)}</div>
                        <div className="text-[10px] text-slate-400">{pool.ticketsBySelection["VIOLET"] || 0} ticket(s)</div>
                      </div>
                      <div className="rounded-xl border border-cyan-500/30 bg-obsidian-deep p-2">
                        <div className="text-[11px] text-cyan-300">CYAN (Even)</div>
                        <div className="text-sm font-bold tabular-nums text-white">{formatInr(pool.stakeBySelection["CYAN"] || 0)}</div>
                        <div className="text-[10px] text-slate-400">{pool.ticketsBySelection["CYAN"] || 0} ticket(s)</div>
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
                            <div className="text-sm font-extrabold text-white">{o.outcome}</div>
                            <div className="text-[11px] text-amber-300 tabular-nums">₹{Math.round(o.directStake)}</div>
                            <div className="text-[10px] text-slate-400 tabular-nums">Pay ₹{Math.round(o.totalPayoutLiability)}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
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

                {/* 1-Tap Auto-Settle + Manual Settle */}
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
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-purple-600 py-2.5 text-sm font-bold text-white hover:bg-purple-500 disabled:opacity-40"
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
                    placeholder={round.gameType === "BIG_SMALL" ? "0-9, BIG or SMALL" : "00-99 Jodi"}
                    className="flex-1 min-w-[140px] rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const rand =
                        round.gameType === "BIG_SMALL"
                          ? String(Math.floor(Math.random() * 10))
                          : String(Math.floor(Math.random() * 100)).padStart(2, "0");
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

      {/* Free Fire Tournaments Management */}
      <form onSubmit={handleCreateTournament} className="rounded-2xl border border-amber-500/35 bg-slatecard p-4 space-y-3">
        <div className="flex items-center gap-2 font-bold text-white">
          <Trophy className="h-5 w-5 text-amber-400" />
          <span>Create Free Fire Tournament</span>
        </div>
        <input
          value={tTitle}
          onChange={(e) => setTTitle(e.target.value)}
          placeholder="Tournament Title"
          className="w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white"
        />
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <select value={tMode} onChange={(e) => setTMode(e.target.value as "SOLO" | "DUO" | "SQUAD")} className="rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white">
            <option value="SOLO">SOLO</option>
            <option value="DUO">DUO</option>
            <option value="SQUAD">SQUAD</option>
          </select>
          <input value={tMap} onChange={(e) => setTMap(e.target.value)} placeholder="Map" className="rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white" />
          <input value={tTime} onChange={(e) => setTTime(e.target.value)} placeholder="Start Time" className="rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white col-span-2" />
          <input type="number" value={tEntry} onChange={(e) => setTEntry(e.target.value)} placeholder="Entry INR" className="rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white" />
          <input type="number" value={tPrize} onChange={(e) => setTPrize(e.target.value)} placeholder="Prize INR" className="rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white" />
          <input type="number" value={tKill} onChange={(e) => setTKill(e.target.value)} placeholder="Per Kill" className="rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white" />
          <input type="number" value={tSlots} onChange={(e) => setTSlots(e.target.value)} placeholder="Slots" className="rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white" />
        </div>
        <button disabled={busy || tTitle.trim().length < 3} className="w-full rounded-xl bg-amber-500 py-2.5 text-sm font-bold text-slate-950 disabled:opacity-40">
          Publish Tournament
        </button>
      </form>

      <div className="space-y-3">
        {tournaments.map((t) => {
          const draft = roomDrafts[t.id] || {
            roomId: t.roomId || "",
            roomPassword: t.roomPassword || "",
            roomReleased: t.roomReleased,
            status: t.status
          };
          const regs = registrations.filter((r) => r.tournamentId === t.id);

          return (
            <div key={t.id} className="rounded-2xl border border-slate-800 bg-slatecard p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-bold text-white">{t.title}</div>
                  <div className="text-xs text-slate-400">
                    {t.mode} &bull; {t.filledSlots}/{t.maxSlots} joined &bull; Prize {formatInr(t.prizePool)}
                  </div>
                </div>
                <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-xs font-bold text-amber-300">{t.status}</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={draft.roomId}
                  onChange={(e) => setRoomDrafts({ ...roomDrafts, [t.id]: { ...draft, roomId: e.target.value } })}
                  placeholder="Room ID"
                  className="rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white"
                />
                <input
                  value={draft.roomPassword}
                  onChange={(e) => setRoomDrafts({ ...roomDrafts, [t.id]: { ...draft, roomPassword: e.target.value } })}
                  placeholder="Password"
                  className="rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={draft.roomReleased}
                    onChange={(e) => setRoomDrafts({ ...roomDrafts, [t.id]: { ...draft, roomReleased: e.target.checked } })}
                  />
                  <span>Reveal Room to Joined Players</span>
                </label>
                <select
                  value={draft.status}
                  onChange={(e) => setRoomDrafts({ ...roomDrafts, [t.id]: { ...draft, status: e.target.value } })}
                  className="rounded-lg border border-slate-700 bg-obsidian-deep px-2 py-1 text-xs text-white"
                >
                  <option value="UPCOMING">UPCOMING</option>
                  <option value="LIVE">LIVE</option>
                  <option value="COMPLETED">COMPLETED</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await updateTournamentRoom(t.id, draft.roomId, draft.roomPassword, draft.roomReleased, draft.status);
                      notify("Room updated.");
                    } catch (err) {
                      notify((err as Error).message, true);
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="rounded-xl bg-emerald-500 py-2 text-sm font-bold text-slate-950"
                >
                  Save Room
                </button>
                <button
                  onClick={() => {
                    setPrizeTarget(t);
                    setPrizeRegId(regs[0]?.id || "");
                    setPrizeAmt(String(Math.round(t.prizePool)));
                  }}
                  className="rounded-xl border border-slate-700 py-2 text-sm font-semibold text-white"
                >
                  Pay Winner ({regs.length})
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {prizeTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slatecard p-5 space-y-3">
            <h3 className="text-base font-bold text-white">Pay Winner: {prizeTarget.title}</h3>
            {registrations.filter((r) => r.tournamentId === prizeTarget.id).length === 0 ? (
              <p className="text-sm text-slate-400">No players registered yet.</p>
            ) : (
              <>
                <select
                  value={prizeRegId}
                  onChange={(e) => setPrizeRegId(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white"
                >
                  {registrations
                    .filter((r) => r.tournamentId === prizeTarget.id)
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.ign} ({r.uid})
                      </option>
                    ))}
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <input type="number" value={prizeKills} onChange={(e) => setPrizeKills(e.target.value)} placeholder="Kills" className="rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white" />
                  <input type="number" value={prizeAmt} onChange={(e) => setPrizeAmt(e.target.value)} placeholder="Prize INR" className="rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white" />
                </div>
                <input value={prizeSummary} onChange={(e) => setPrizeSummary(e.target.value)} placeholder="Summary (optional)" className="w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white" />
              </>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setPrizeTarget(null)} className="rounded-xl px-4 py-2 text-sm text-slate-300">
                Close
              </button>
              {prizeRegId && (
                <button
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await distributeTournamentPrize(prizeTarget.id, prizeRegId, Number(prizeKills) || 0, Number(prizeAmt) || 0, prizeSummary);
                      setPrizeTarget(null);
                      notify("Prize credited to winner's Winning Balance.");
                    } catch (err) {
                      notify((err as Error).message, true);
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="rounded-xl bg-emerald-500 px-4 py-2 text-sm font-bold text-slate-950"
                >
                  Credit Winner
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
