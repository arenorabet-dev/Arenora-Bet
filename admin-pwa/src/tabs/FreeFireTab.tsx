import { useState } from "react";
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Eye,
  StopCircle,
  Trophy,
  Upload,
  X,
  XCircle
} from "lucide-react";
import { Tournament, TournamentRegistration, formatInr } from "../types";
import {
  createTournament,
  distributeTournamentPrize,
  endTournamentMatch,
  updateTournamentRoom,
  verifyTournamentPlayerClaim
} from "../services/adminFirestore";

interface Props {
  tournaments: Tournament[];
  registrations: TournamentRegistration[];
  notify: (msg: string, isError?: boolean) => void;
}

export function FreeFireTab({ tournaments, registrations, notify }: Props) {
  const [busy, setBusy] = useState(false);

  const [tTitle, setTTitle] = useState("");
  const [tMode, setTMode] = useState<"SOLO" | "DUO" | "SQUAD">("SOLO");
  const [tMap, setTMap] = useState("Bermuda");
  const [tBanner, setTBanner] = useState("");
  const [tEntry, setTEntry] = useState("50");
  const [tPrize, setTPrize] = useState("1000");
  const [tKill, setTKill] = useState("15");
  const [tSlots, setTSlots] = useState("48");
  const [tTime, setTTime] = useState("Tonight 9:00 PM");

  const [roomDrafts, setRoomDrafts] = useState<
    Record<string, { roomId: string; roomPassword: string; roomReleased: boolean; status: string }>
  >({});

  const [selectedResultsTid, setSelectedResultsTid] = useState<string>(tournaments[0]?.id || "");
  const [zoomImage, setZoomImage] = useState<string | null>(null);

  const [prizeTarget, setPrizeTarget] = useState<Tournament | null>(null);
  const [prizeRegId, setPrizeRegId] = useState("");
  const [prizePosition, setPrizePosition] = useState("1");
  const [prizeKills, setPrizeKills] = useState("5");
  const [prizeAmt, setPrizeAmt] = useState("500");
  const [prizeSummary, setPrizeSummary] = useState("");

  function handleBannerUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result || "");
      const pureB64 = res.includes(",") ? res.split(",")[1] : res;
      if (pureB64.length > 280000) {
        notify("Tournament image is too large (keep under ~200 KB).", true);
        return;
      }
      setTBanner(pureB64);
      notify("Tournament banner loaded.");
    };
    reader.readAsDataURL(file);
  }

  async function handleCreateTournament(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await createTournament({
        title: tTitle,
        mode: tMode,
        mapName: tMap,
        bannerImageBase64: tBanner,
        entryFee: Number(tEntry) || 0,
        prizePool: Number(tPrize) || 0,
        perKillReward: Number(tKill) || 0,
        maxSlots: Number(tSlots) || 48,
        startTimeLabel: tTime
      });
      setTTitle("");
      setTBanner("");
      notify("Tournament published!");
    } catch (err) {
      notify((err as Error).message, true);
    } finally {
      setBusy(false);
    }
  }

  const activeResultsTournament =
    tournaments.find((t) => t.id === selectedResultsTid) || tournaments[0] || null;
  const resultsRegs = activeResultsTournament
    ? registrations.filter((r) => r.tournamentId === activeResultsTournament.id)
    : [];

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleCreateTournament}
        className="rounded-2xl border border-amber-500/35 bg-slatecard p-4 space-y-3"
      >
        <div className="flex items-center gap-2 font-bold text-white">
          <Trophy className="h-5 w-5 text-amber-400" />
          <span>Create Free Fire Custom Tournament</span>
        </div>
        <input
          value={tTitle}
          onChange={(e) => setTTitle(e.target.value)}
          placeholder="Tournament Title"
          className="w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white"
        />
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <select
            value={tMode}
            onChange={(e) => setTMode(e.target.value as "SOLO" | "DUO" | "SQUAD")}
            className="rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white"
          >
            <option value="SOLO">SOLO</option>
            <option value="DUO">DUO</option>
            <option value="SQUAD">SQUAD</option>
          </select>
          <input
            value={tMap}
            onChange={(e) => setTMap(e.target.value)}
            placeholder="Map"
            className="rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white"
          />
          <input
            value={tTime}
            onChange={(e) => setTTime(e.target.value)}
            placeholder="Start Time"
            className="rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white col-span-2"
          />
          <input
            type="number"
            value={tEntry}
            onChange={(e) => setTEntry(e.target.value)}
            placeholder="Entry INR"
            className="rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white"
          />
          <input
            type="number"
            value={tPrize}
            onChange={(e) => setTPrize(e.target.value)}
            placeholder="Prize INR"
            className="rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white"
          />
          <input
            type="number"
            value={tKill}
            onChange={(e) => setTKill(e.target.value)}
            placeholder="Per Kill"
            className="rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white"
          />
          <input
            type="number"
            value={tSlots}
            onChange={(e) => setTSlots(e.target.value)}
            placeholder="Slots"
            className="rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-xs font-semibold text-slate-200 hover:border-amber-400">
            <Upload className="h-4 w-4 text-amber-400" />
            <span>{tBanner ? "Replace Tournament Image" : "Upload Tournament Banner (Optional)"}</span>
            <input type="file" accept="image/*" onChange={handleBannerUpload} className="hidden" />
          </label>
          {tBanner && (
            <button
              type="button"
              onClick={() => setTBanner("")}
              className="text-xs font-semibold text-red-400"
            >
              Remove Image
            </button>
          )}
        </div>
        {tBanner && (
          <img
            src={`data:image/jpeg;base64,${tBanner}`}
            alt="Tournament preview"
            className="max-h-36 w-full rounded-xl object-cover border border-slate-800"
          />
        )}

        <button
          disabled={busy || tTitle.trim().length < 3}
          className="w-full rounded-xl bg-amber-500 py-2.5 text-sm font-bold text-slate-950 disabled:opacity-40"
        >
          Publish Tournament
        </button>
      </form>

      {/* Tournament Results & Claims Verification Section */}
      {tournaments.length > 0 && (
        <div className="rounded-2xl border border-emerald-500/35 bg-slatecard p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-bold text-amber-300">
              <Trophy className="h-5 w-5" />
              <span>Tournament Results &amp; Pay Winners</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={activeResultsTournament?.id || ""}
                onChange={(e) => setSelectedResultsTid(e.target.value)}
                className="rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-1.5 text-xs text-white"
              >
                {tournaments.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title} ({t.status})
                  </option>
                ))}
              </select>
              {activeResultsTournament && resultsRegs.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setPrizeTarget(activeResultsTournament);
                    setPrizeRegId(resultsRegs[0]?.id || "");
                    setPrizeAmt(String(Math.round(activeResultsTournament.prizePool)));
                  }}
                  className="inline-flex items-center gap-1 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950"
                >
                  <Award className="h-3.5 w-3.5" /> Pay Tournament Winners
                </button>
              )}
            </div>
          </div>

          {resultsRegs.length === 0 ? (
            <div className="rounded-xl bg-obsidian-deep p-4 text-center text-xs text-slate-400">
              No joined players for this tournament yet.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-800">
              <table className="w-full text-left text-xs">
                <thead className="bg-obsidian-deep text-[10px] uppercase text-slate-400">
                  <tr>
                    <th className="px-3 py-2">Player</th>
                    <th className="px-3 py-2">ARN / UID</th>
                    <th className="px-3 py-2">Claim</th>
                    <th className="px-3 py-2">Screenshot</th>
                    <th className="px-3 py-2">Submitted</th>
                    <th className="px-3 py-2">Verify</th>
                  </tr>
                </thead>
                <tbody>
                  {resultsRegs.map((r) => {
                    const shotSrc = r.resultScreenshotBase64
                      ? r.resultScreenshotBase64.startsWith("data:")
                        ? r.resultScreenshotBase64
                        : `data:image/jpeg;base64,${r.resultScreenshotBase64}`
                      : "";
                    const submittedLabel = r.declaredAtMillis
                      ? new Date(r.declaredAtMillis).toLocaleTimeString("en-IN", {
                          hour: "2-digit",
                          minute: "2-digit"
                        })
                      : "—";

                    return (
                      <tr key={r.id} className="border-t border-slate-800/80">
                        <td className="px-3 py-2">
                          <div className="flex items-center gap-2">
                            {r.userAvatar ? (
                              <img
                                src={r.userAvatar}
                                alt={r.userName}
                                className="h-8 w-8 rounded-lg object-cover border border-slate-700"
                              />
                            ) : (
                              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-800 text-[10px] font-bold text-amber-300">
                                {(r.ign || "FF").slice(0, 2).toUpperCase()}
                              </div>
                            )}
                            <div>
                              <div className="font-bold text-white">{r.ign}</div>
                              <div className="text-[10px] text-slate-400">{r.userName}</div>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-2">
                          <div className="font-bold text-sky-400">{r.userPublicId || "ARN—"}</div>
                          <div className="text-[10px] text-slate-400">UID {r.uid}</div>
                        </td>
                        <td className="px-3 py-2">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              r.declaredResult === "WIN"
                                ? "bg-emerald-500/20 text-emerald-300"
                                : r.declaredResult === "LOSS"
                                  ? "bg-slate-700 text-slate-300"
                                  : "bg-amber-500/20 text-amber-300"
                            }`}
                          >
                            {r.declaredResult && r.declaredResult !== "NONE"
                              ? r.declaredResult
                              : "NONE"}
                          </span>
                          <div className="text-[10px] text-slate-400 mt-0.5">
                            {r.verificationStatus || "PENDING"}
                            {r.prizeWon > 0 ? ` • Paid ${formatInr(r.prizeWon)}` : ""}
                          </div>
                        </td>
                        <td className="px-3 py-2">
                          {shotSrc ? (
                            <button
                              type="button"
                              onClick={() => setZoomImage(shotSrc)}
                              className="inline-flex items-center gap-1 rounded-lg border border-sky-500/40 bg-obsidian-deep px-2 py-1 text-[10px] font-bold text-sky-300"
                            >
                              <Eye className="h-3 w-3" /> View
                            </button>
                          ) : (
                            <span className="text-[10px] text-slate-500">None</span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-[10px] text-slate-400">{submittedLabel}</td>
                        <td className="px-3 py-2">
                          <div className="flex flex-wrap gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                verifyTournamentPlayerClaim({
                                  tournamentId: activeResultsTournament.id,
                                  registrationId: r.id,
                                  verdict: "VERIFIED_WIN"
                                })
                                  .then(() => {
                                    notify(`${r.ign} verified as WIN.`);
                                    setPrizeTarget(activeResultsTournament);
                                    setPrizeRegId(r.id);
                                    setPrizeAmt(String(Math.round(activeResultsTournament.prizePool)));
                                  })
                                  .catch((e) => notify((e as Error).message, true))
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 px-2 py-1 text-[10px] font-bold text-emerald-300"
                            >
                              <CheckCircle2 className="h-3 w-3" /> Win
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                verifyTournamentPlayerClaim({
                                  tournamentId: activeResultsTournament.id,
                                  registrationId: r.id,
                                  verdict: "VERIFIED_LOSS"
                                })
                                  .then(() => notify(`${r.ign} verified LOSS.`))
                                  .catch((e) => notify((e as Error).message, true))
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2 py-1 text-[10px] font-bold text-slate-300"
                            >
                              <XCircle className="h-3 w-3" /> Loss
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                verifyTournamentPlayerClaim({
                                  tournamentId: activeResultsTournament.id,
                                  registrationId: r.id,
                                  verdict: "FALSE_CLAIM"
                                })
                                  .then(() =>
                                    notify(`False Claim logged for ${r.ign} (+1 strike, auto-ban at 3).`)
                                  )
                                  .catch((e) => notify((e as Error).message, true))
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-red-500/20 px-2 py-1 text-[10px] font-bold text-red-300"
                            >
                              <AlertTriangle className="h-3 w-3" /> False Claim
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-slate-300">
          Active &amp; Past Tournaments ({tournaments.length})
        </h3>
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
              {t.bannerImageBase64 && (
                <img
                  src={
                    t.bannerImageBase64.startsWith("data:")
                      ? t.bannerImageBase64
                      : `data:image/jpeg;base64,${t.bannerImageBase64}`
                  }
                  alt={t.title}
                  className="max-h-36 w-full rounded-xl object-cover border border-slate-800"
                />
              )}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-white">{t.title}</div>
                  <div className="text-xs text-slate-400">
                    {t.mode} &bull; {t.mapName} &bull; {t.filledSlots}/{t.maxSlots} joined &bull; Prize{" "}
                    {formatInr(t.prizePool)}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {t.status === "LIVE" && (
                    <button
                      type="button"
                      onClick={() =>
                        endTournamentMatch(t.id)
                          .then(() => {
                            setSelectedResultsTid(t.id);
                            notify("Match ended! 15-min declaration countdown active.");
                          })
                          .catch((e) => notify((e as Error).message, true))
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-amber-400 px-2.5 py-1 text-[11px] font-extrabold text-slate-950"
                    >
                      <StopCircle className="h-3.5 w-3.5" /> End Match (15m)
                    </button>
                  )}
                  <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-xs font-bold text-amber-300">
                    {t.status}
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={draft.roomId}
                  onChange={(e) =>
                    setRoomDrafts({ ...roomDrafts, [t.id]: { ...draft, roomId: e.target.value } })
                  }
                  placeholder="Room ID"
                  className="rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white"
                />
                <input
                  value={draft.roomPassword}
                  onChange={(e) =>
                    setRoomDrafts({
                      ...roomDrafts,
                      [t.id]: { ...draft, roomPassword: e.target.value }
                    })
                  }
                  placeholder="Password"
                  className="rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={draft.roomReleased}
                    onChange={(e) =>
                      setRoomDrafts({
                        ...roomDrafts,
                        [t.id]: { ...draft, roomReleased: e.target.checked }
                      })
                    }
                  />
                  <span>Reveal Room to Joined Players</span>
                </label>
                <select
                  value={draft.status}
                  onChange={(e) =>
                    setRoomDrafts({ ...roomDrafts, [t.id]: { ...draft, status: e.target.value } })
                  }
                  className="rounded-lg border border-slate-700 bg-obsidian-deep px-2 py-1 text-xs text-white"
                >
                  <option value="UPCOMING">UPCOMING</option>
                  <option value="LIVE">LIVE</option>
                  <option value="ENDED">ENDED (15m Results)</option>
                  <option value="COMPLETED">COMPLETED</option>
                  <option value="CANCELLED">CANCELLED</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await updateTournamentRoom(
                        t.id,
                        draft.roomId,
                        draft.roomPassword,
                        draft.roomReleased,
                        draft.status
                      );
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

      {zoomImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
          onClick={() => setZoomImage(null)}
        >
          <div className="relative max-w-2xl w-full" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setZoomImage(null)}
              className="absolute -top-10 right-0 rounded-full bg-white/10 p-2 text-white"
            >
              <X className="h-5 w-5" />
            </button>
            <img
              src={zoomImage}
              alt="Screenshot"
              className="max-h-[80vh] w-full rounded-2xl object-contain border border-slate-700 bg-black"
            />
          </div>
        </div>
      )}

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
                        {r.ign} ({r.userPublicId || r.uid}) — Claim: {r.declaredResult || "NONE"}
                      </option>
                    ))}
                </select>
                <div className="grid grid-cols-3 gap-2">
                  <label className="text-xs text-slate-400">
                    Position #
                    <input
                      type="number"
                      min={1}
                      value={prizePosition}
                      onChange={(e) => setPrizePosition(e.target.value)}
                      placeholder="1"
                      className="mt-1 w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white"
                    />
                  </label>
                  <label className="text-xs text-slate-400">
                    Kills
                    <input
                      type="number"
                      min={0}
                      value={prizeKills}
                      onChange={(e) => setPrizeKills(e.target.value)}
                      placeholder="Kills"
                      className="mt-1 w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white"
                    />
                  </label>
                  <label className="text-xs text-slate-400">
                    Prize ₹
                    <input
                      type="number"
                      min={0}
                      value={prizeAmt}
                      onChange={(e) => setPrizeAmt(e.target.value)}
                      placeholder="Prize INR"
                      className="mt-1 w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white"
                    />
                  </label>
                </div>
                <input
                  value={prizeSummary}
                  onChange={(e) => setPrizeSummary(e.target.value)}
                  placeholder="Summary (optional)"
                  className="w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white"
                />
              </>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setPrizeTarget(null)}
                className="rounded-xl px-4 py-2 text-sm text-slate-300"
              >
                Close
              </button>
              {prizeRegId && (
                <button
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await distributeTournamentPrize(
                        prizeTarget.id,
                        prizeRegId,
                        Number(prizePosition) || 1,
                        Number(prizeKills) || 0,
                        Number(prizeAmt) || 0,
                        prizeSummary
                      );
                      setPrizeTarget(null);
                      notify("Prize credited to winner's Winning Balance & Rank updated.");
                    } catch (err) {
                      notify((err as Error).message, true);
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="rounded-xl bg-emerald-500 px-4 py-2 text-sm font-bold text-slate-950"
                >
                  Confirm &amp; Pay Winner
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
