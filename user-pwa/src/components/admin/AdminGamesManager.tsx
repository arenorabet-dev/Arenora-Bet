import { useEffect, useState } from "react";
import { History, RefreshCw, Save, Search, Sparkles, Zap } from "lucide-react";
import {
  ArenaConfig,
  DEFAULT_GAME_FILTERS,
  GameEntry,
  GameRound,
  formatInr,
  formatTs
} from "../../types";
import { ensureLiveLobbiesAndSettle } from "../../services/playerFirestore";
import {
  saveArenaConfig,
  setRoundSettlementMode,
  settleGameRound,
  summarizePool,
  triggerAutoSettleExpired
} from "./adminService";

interface Props {
  arenaConfig: ArenaConfig | null;
  rounds: GameRound[];
  entries: GameEntry[];
  notify: (msg: string, isError?: boolean) => void;
}

const DEFAULT_MINIGAMES: NonNullable<ArenaConfig["miniGames"]> = {
  bigSmall: { enabled: true, minCoins: 10, maxCoins: 5000 },
  colorWin: { enabled: true, minCoins: 10, maxCoins: 5000 },
  galiDisawar: { enabled: true, minCoins: 10, maxCoins: 5000 }
};

function getDigitChipColor(digit: string): string {
  const d = parseInt(digit, 10);
  if (d === 0) return "linear-gradient(135deg, #EF4444 50%, #A855F7 50%)";
  if (d === 5) return "linear-gradient(135deg, #22C55E 50%, #A855F7 50%)";
  return d % 2 === 1 ? "#22C55E" : "#EF4444";
}

export function AdminGamesManager({ arenaConfig, rounds, entries, notify }: Props) {
  const [subTab, setSubTab] = useState<"POOLS" | "HISTORY" | "SETTINGS">("POOLS");
  const [poolGameFilter, setPoolGameFilter] = useState<"ALL" | "BIG_SMALL" | "COLOR_PREDICTION" | "NUMBER_DRAW">("ALL");
  const [historyGameFilter, setHistoryGameFilter] = useState<"ALL" | "BIG_SMALL" | "COLOR_PREDICTION" | "NUMBER_DRAW">("ALL");
  const [historyDateFilter, setHistoryDateFilter] = useState("");
  const [historyQuery, setHistoryQuery] = useState("");

  const [dailyCoins, setDailyCoins] = useState(String(arenaConfig?.dailyRewardCoins || 25));
  const [miniGames, setMiniGames] = useState<NonNullable<ArenaConfig["miniGames"]>>(
    arenaConfig?.miniGames || DEFAULT_MINIGAMES
  );
  const [manualOut, setManualOut] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [lastSyncedLabel, setLastSyncedLabel] = useState(() =>
    new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })
  );

  useEffect(() => {
    if (arenaConfig) {
      setDailyCoins(String(arenaConfig.dailyRewardCoins || 25));
      setMiniGames({
        bigSmall: arenaConfig.miniGames?.bigSmall || DEFAULT_MINIGAMES.bigSmall,
        colorWin: arenaConfig.miniGames?.colorWin || DEFAULT_MINIGAMES.colorWin,
        galiDisawar: arenaConfig.miniGames?.galiDisawar || DEFAULT_MINIGAMES.galiDisawar
      });
    }
  }, [arenaConfig]);

  useEffect(() => {
    const id = window.setInterval(() => {
      ensureLiveLobbiesAndSettle().catch(() => {});
      triggerAutoSettleExpired().catch(() => {});
      setLastSyncedLabel(
        new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })
      );
    }, 30000);
    return () => window.clearInterval(id);
  }, []);

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await saveArenaConfig({
        gameFilters: arenaConfig?.gameFilters?.length ? arenaConfig.gameFilters : DEFAULT_GAME_FILTERS,
        dailyRewardCoins: Number(dailyCoins) || 25,
        miniGames
      });
      notify("Mini-game settings & INR limits saved!");
    } catch (err) {
      notify((err as Error).message, true);
    } finally {
      setBusy(false);
    }
  }

  function updateGameField(
    key: "bigSmall" | "colorWin" | "galiDisawar",
    field: "enabled" | "minCoins" | "maxCoins",
    value: boolean | number
  ) {
    setMiniGames((prev) => {
      const current = prev[key] || { enabled: true, minCoins: 10, maxCoins: 5000 };
      return {
        ...prev,
        [key]: {
          ...current,
          [field]: value
        }
      };
    });
  }

  const openRounds = rounds.filter(
    (r) => r.status === "OPEN" && (poolGameFilter === "ALL" || r.gameType === poolGameFilter)
  );

  const settledRounds = rounds.filter((r) => {
    if (r.status !== "SETTLED") return false;
    if (historyGameFilter !== "ALL" && r.gameType !== historyGameFilter) return false;
    if (historyDateFilter && r.createdAt?.toDate) {
      const iso = r.createdAt.toDate().toISOString().slice(0, 10);
      if (iso !== historyDateFilter) return false;
    }
    const q = historyQuery.trim().toLowerCase();
    if (q) {
      const roundEntries = entries.filter((e) => e.roundId === r.id);
      const matchPeriod = r.periodCode.toLowerCase().includes(q) || r.title.toLowerCase().includes(q);
      const matchUser = roundEntries.some(
        (e) => e.userId.toLowerCase().includes(q) || e.selection.toLowerCase().includes(q)
      );
      return matchPeriod || matchUser;
    }
    return true;
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5 rounded-2xl bg-[#15123A] p-1 border border-white/[0.06]">
        {(
          [
            { id: "POOLS", label: "Live Pools & Control" },
            { id: "HISTORY", label: `Settled History (${rounds.filter((r) => r.status === "SETTLED").length})` },
            { id: "SETTINGS", label: "Game Limits & Toggles" }
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              subTab === t.id ? "bg-[#7C83FF] text-white" : "text-[#8F8CB8] hover:text-white"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {subTab === "SETTINGS" && (
        <form onSubmit={handleSaveSettings} className="gaming-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-display text-sm font-bold text-white">
              <Sparkles className="h-4 w-4 text-[#FFC933]" />
              <span>Live Mini-Games Config (3 Active Games)</span>
            </div>
            <label className="flex items-center gap-2 text-xs text-[#8F8CB8]">
              <span>Daily Check-in Bonus (₹):</span>
              <input
                type="number"
                min={10}
                max={250}
                value={dailyCoins}
                onChange={(e) => setDailyCoins(e.target.value)}
                className="w-24 rounded-xl border border-white/10 bg-[#15123A] px-2.5 py-1.5 font-numbers font-bold text-[#FFC933]"
              />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            {(
              [
                { key: "bigSmall", label: "Big / Small 3-Min" },
                { key: "colorWin", label: "Color Win 3-Min" },
                { key: "galiDisawar", label: "Gali / Disawar" }
              ] as const
            ).map((item) => {
              const cfg = miniGames[item.key] || { enabled: true, minCoins: 10, maxCoins: 5000 };
              return (
                <div
                  key={item.key}
                  className="rounded-2xl border border-white/[0.06] bg-[#15123A] p-3.5 space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display text-xs font-bold text-white">{item.label}</span>
                    <button
                      type="button"
                      onClick={() => updateGameField(item.key, "enabled", !cfg.enabled)}
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        cfg.enabled ? "bg-[#22C55E]/20 text-[#22C55E]" : "bg-[#EF4444]/20 text-[#EF4444]"
                      }`}
                    >
                      {cfg.enabled ? "ACTIVE" : "PAUSED"}
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <label className="text-[#8F8CB8]">
                      Min Stake (₹)
                      <input
                        type="number"
                        min={10}
                        value={cfg.minCoins}
                        onChange={(e) =>
                          updateGameField(item.key, "minCoins", Math.max(10, Number(e.target.value) || 10))
                        }
                        className="mt-1 w-full rounded-lg border border-white/10 bg-[#0D0B24] px-2 py-1 text-xs font-numbers text-white"
                      />
                    </label>
                    <label className="text-[#8F8CB8]">
                      Max Stake (₹)
                      <input
                        type="number"
                        min={10}
                        value={cfg.maxCoins}
                        onChange={(e) =>
                          updateGameField(item.key, "maxCoins", Math.max(10, Number(e.target.value) || 10))
                        }
                        className="mt-1 w-full rounded-lg border border-white/10 bg-[#0D0B24] px-2 py-1 text-xs font-numbers text-white"
                      />
                    </label>
                  </div>
                </div>
              );
            })}
          </div>

          <button
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#7C83FF] to-[#A855F7] px-5 py-2.5 font-display text-xs font-extrabold text-white disabled:opacity-50"
          >
            <Save className="h-4 w-4" /> Save Mini-Game Settings
          </button>
        </form>
      )}

      {subTab === "POOLS" && (
        <div className="gaming-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-sm font-extrabold text-white">Live Mini-Game Pools</h3>
                <span className="rounded-full bg-[#22C55E]/15 border border-[#22C55E]/30 px-2 py-0.5 text-[10px] font-bold text-[#22C55E]">
                  Auto-Refresh 30s &bull; {lastSyncedLabel}
                </span>
              </div>
              <p className="text-xs text-[#8F8CB8]">
                Inspect INR stakes per digit/color, toggle Auto/Manual mode, or settle expired rounds
              </p>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await triggerAutoSettleExpired();
                  notify("Checked and auto-settled expired rounds.");
                } catch (err) {
                  notify((err as Error).message, true);
                } finally {
                  setBusy(false);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#FFC933]/40 bg-[#FFC933]/15 px-3.5 py-2 text-xs font-bold text-[#FFC933] hover:bg-[#FFC933]/25 transition"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Trigger Auto-Settle Expired
            </button>
          </div>

          {/* Per-Game Pool Filter Chips */}
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: "ALL", label: "All Games" },
                { id: "COLOR_PREDICTION", label: "Color Win" },
                { id: "BIG_SMALL", label: "Big / Small" },
                { id: "NUMBER_DRAW", label: "Gali / Disawar" }
              ] as const
            ).map((gf) => (
              <button
                key={gf.id}
                type="button"
                onClick={() => setPoolGameFilter(gf.id)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  poolGameFilter === gf.id
                    ? "bg-[#7C83FF] text-white"
                    : "bg-[#15123A] text-[#8F8CB8] border border-white/10"
                }`}
              >
                {gf.label}
              </button>
            ))}
          </div>

          {openRounds.length === 0 ? (
            <div className="rounded-2xl bg-[#15123A] p-6 text-center text-xs text-[#8F8CB8]">
              No open rounds matching this filter right now. Open rounds are created automatically when players enter the Games tab.
            </div>
          ) : (
            <div className="space-y-4">
              {openRounds.map((r) => {
                const roundEntries = entries.filter((e) => e.roundId === r.id);
                const pool = summarizePool(r.gameType, roundEntries);
                const isManual = r.settlementMode === "MANUAL";
                const pickedOutcome = manualOut[r.id] || pool.leastOutcome;
                const minL = Math.min(...pool.liabilities.map((l) => l.liability));

                return (
                  <div
                    key={r.id}
                    className="rounded-2xl border border-white/[0.06] bg-[#15123A] p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="font-display text-xs font-extrabold text-white">
                          {r.title} &bull; #{r.periodCode}
                        </div>
                        <div className="text-[11px] text-[#8F8CB8]">
                          {r.gameType} &bull; {pool.totalTickets} tickets &bull; Total Pool{" "}
                          <span className="font-numbers font-bold text-[#FFC933]">
                            {formatInr(pool.totalStake)}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setRoundSettlementMode(r.id, isManual ? "AUTO" : "MANUAL")
                            .then(() => notify(`Round switched to ${isManual ? "AUTO" : "MANUAL"} mode`))
                            .catch((e) => notify((e as Error).message, true))
                        }
                        className={`rounded-xl px-3 py-1.5 text-[11px] font-bold ${
                          isManual
                            ? "bg-[#A855F7]/20 text-[#A855F7] border border-[#A855F7]/40"
                            : "bg-[#22C55E]/20 text-[#22C55E] border border-[#22C55E]/40"
                        }`}
                      >
                        Mode: {isManual ? "MANUAL" : "AUTO"}
                      </button>
                    </div>

                    {/* Color-coded 0-9 Outcome Grid for 3-Min Games */}
                    {(r.gameType === "BIG_SMALL" || r.gameType === "COLOR_PREDICTION") && (
                      <div className="grid grid-cols-5 gap-1.5">
                        {pool.liabilities.map((l) => {
                          const isLeast = Math.abs(l.liability - minL) < 0.01;
                          const isSel = pickedOutcome === l.outcome;
                          return (
                            <button
                              key={l.outcome}
                              type="button"
                              onClick={() => setManualOut({ ...manualOut, [r.id]: l.outcome })}
                              className={`rounded-xl border p-2 text-center transition ${
                                isSel
                                  ? "border-[#FFC933] bg-[#FFC933]/15"
                                  : isLeast
                                    ? "border-[#22C55E]/60 bg-[#22C55E]/10"
                                    : "border-white/10 bg-[#0D0B24]"
                              }`}
                            >
                              <span
                                className="mx-auto flex h-7 w-7 items-center justify-center rounded-full font-numbers text-xs font-black text-white shadow"
                                style={{ background: getDigitChipColor(l.outcome) }}
                              >
                                {l.outcome}
                              </span>
                              <div className="mt-1 font-numbers text-[10px] font-bold text-[#FFC933]">
                                Pay {formatInr(l.liability)}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="text-[#8F8CB8]">
                        Least-Payout Auto Outcome:{" "}
                        <strong className="font-numbers text-[#22C55E]">{pool.leastOutcome}</strong>
                      </span>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          settleGameRound(r.id, pool.leastOutcome, true)
                            .then((res) => notify(`Auto-settled #${r.periodCode} -> ${res}`))
                            .catch((e) => notify((e as Error).message, true))
                        }
                        className="inline-flex items-center gap-1 rounded-xl bg-[#22C55E] px-3 py-1.5 text-[11px] font-bold text-[#0D0B24]"
                      >
                        <Zap className="h-3.5 w-3.5" /> Auto Settle ({pool.leastOutcome})
                      </button>

                      <div className="flex items-center gap-1.5 ml-auto">
                        <input
                          value={manualOut[r.id] || ""}
                          onChange={(e) => setManualOut({ ...manualOut, [r.id]: e.target.value })}
                          placeholder={r.gameType === "NUMBER_DRAW" ? "00-99" : "0-9 / Color / BIG"}
                          className="w-36 rounded-xl border border-white/10 bg-[#0D0B24] px-2.5 py-1.5 text-xs text-white"
                        />
                        <button
                          type="button"
                          disabled={busy || !(manualOut[r.id] || "").trim()}
                          onClick={() =>
                            settleGameRound(r.id, manualOut[r.id] || "", false)
                              .then((res) => {
                                notify(`Manual settled #${r.periodCode} -> ${res}`);
                                setManualOut({ ...manualOut, [r.id]: "" });
                              })
                              .catch((e) => notify((e as Error).message, true))
                          }
                          className="rounded-xl bg-[#7C83FF] px-3 py-1.5 text-[11px] font-bold text-white disabled:opacity-40"
                        >
                          Manual Settle
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {subTab === "HISTORY" && (
        <div className="gaming-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-display text-sm font-extrabold text-white">
              <History className="h-4 w-4 text-[#FFC933]" />
              <span>Settled Game History</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={historyGameFilter}
                onChange={(e) => setHistoryGameFilter(e.target.value as typeof historyGameFilter)}
                className="rounded-xl border border-white/10 bg-[#15123A] px-2.5 py-1.5 text-xs text-white"
              >
                <option value="ALL">All Games</option>
                <option value="COLOR_PREDICTION">Color Win</option>
                <option value="BIG_SMALL">Big / Small</option>
                <option value="NUMBER_DRAW">Gali / Disawar</option>
              </select>
              <input
                type="date"
                value={historyDateFilter}
                onChange={(e) => setHistoryDateFilter(e.target.value)}
                className="rounded-xl border border-white/10 bg-[#15123A] px-2.5 py-1.5 text-xs text-white"
              />
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-[#8F8CB8] absolute left-2.5 top-2.5" />
                <input
                  value={historyQuery}
                  onChange={(e) => setHistoryQuery(e.target.value)}
                  placeholder="Period / UID / Pick..."
                  className="rounded-xl border border-white/10 bg-[#15123A] pl-8 pr-3 py-1.5 text-xs text-white"
                />
              </div>
            </div>
          </div>

          {settledRounds.length === 0 ? (
            <div className="rounded-2xl bg-[#15123A] p-6 text-center text-xs text-[#8F8CB8]">
              No settled rounds matching the current filter.
            </div>
          ) : (
            <div className="space-y-2.5">
              {settledRounds.slice(0, 40).map((r) => {
                const roundEntries = entries.filter((e) => e.roundId === r.id);
                const totalStaked = roundEntries.reduce((s, e) => s + (e.stake || 0), 0);
                const totalPaid = roundEntries.reduce((s, e) => s + (e.payout || 0), 0);
                const isSingleDigit = /^[0-9]$/.test((r.winningOutcome || "").trim());

                return (
                  <div
                    key={r.id}
                    className="rounded-2xl border border-white/[0.06] bg-[#15123A] p-3.5 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="font-display text-xs font-bold text-white">
                          {r.title} &bull; #{r.periodCode}
                        </div>
                        <div className="text-[11px] text-[#8F8CB8]">
                          {formatTs(r.createdAt)} &bull; Mode: {r.settlementMode || "AUTO"} &bull;{" "}
                          {roundEntries.length} bets &bull; Staked {formatInr(totalStaked)} &bull; Paid{" "}
                          <span className="text-[#FFC933] font-bold">{formatInr(totalPaid)}</span>
                        </div>
                      </div>
                      {isSingleDigit ? (
                        <span
                          className="flex h-8 w-8 items-center justify-center rounded-full font-numbers text-sm font-black text-white shadow"
                          style={{ background: getDigitChipColor(r.winningOutcome) }}
                        >
                          {r.winningOutcome}
                        </span>
                      ) : (
                        <span className="rounded-xl bg-[#22C55E]/20 border border-[#22C55E]/40 px-3 py-1 font-numbers text-xs font-black text-[#22C55E]">
                          #{r.winningOutcome}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
