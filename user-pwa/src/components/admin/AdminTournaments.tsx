import { useState } from "react";
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Edit3,
  Eye,
  Plus,
  StopCircle,
  Trash2,
  Trophy,
  X,
  XCircle
} from "lucide-react";
import {
  DEFAULT_GAME_FILTERS,
  GameFilterItem,
  Tournament,
  TournamentRegistration,
  formatInr
} from "../../types";
import {
  createOrUpdateTournament,
  deleteTournament,
  distributeTournamentPrize,
  endTournamentMatch,
  updateTournamentRoom,
  verifyTournamentPlayerClaim
} from "./adminService";

interface Props {
  tournaments: Tournament[];
  registrations: TournamentRegistration[];
  gameFilters: GameFilterItem[];
  notify: (msg: string, isError?: boolean) => void;
}

export function AdminTournaments({ tournaments, registrations, gameFilters, notify }: Props) {
  const availableGames = gameFilters.length > 0 ? gameFilters : DEFAULT_GAME_FILTERS;
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [title, setTitle] = useState("");
  const [gameName, setGameName] = useState(availableGames[0]?.name || "Free Fire");
  const [mode, setMode] = useState<"SOLO" | "DUO" | "SQUAD">("SOLO");
  const [mapName, setMapName] = useState("Bermuda");
  const [entryFee, setEntryFee] = useState("50");
  const [prizePool, setPrizePool] = useState("1000");
  const [perKill, setPerKill] = useState("15");
  const [maxSlots, setMaxSlots] = useState("48");
  const [startTimeLabel, setStartTimeLabel] = useState("Tonight 8:00 PM");
  const [rules, setRules] = useState(
    "Fair play only. Galat result dene par 3 baar me account ban. Match end screenshot compulsory."
  );
  const [prizeTable, setPrizeTable] = useState("1st: 60% • 2nd: 25% • 3rd: 15%");
  const [bannerB64, setBannerB64] = useState("");
  const [busy, setBusy] = useState(false);

  const [roomEdits, setRoomEdits] = useState<
    Record<string, { id: string; pass: string; status: string }>
  >({});

  // Tournament Results & Pay Winners state
  const [selectedResultsTid, setSelectedResultsTid] = useState<string>(tournaments[0]?.id || "");
  const [zoomImage, setZoomImage] = useState<string | null>(null);
  const [payModal, setPayModal] = useState<{
    tournament: Tournament;
    regId: string;
    position: string;
    kills: string;
    prize: string;
    summary: string;
  } | null>(null);

  function resetForm() {
    setEditingId(undefined);
    setTitle("");
    setGameName(availableGames[0]?.name || "Free Fire");
    setMode("SOLO");
    setMapName("Bermuda");
    setEntryFee("50");
    setPrizePool("1000");
    setPerKill("15");
    setMaxSlots("48");
    setStartTimeLabel("Tonight 8:00 PM");
    setRules(
      "Fair play only. Galat result dene par 3 baar me account ban. Match end screenshot compulsory."
    );
    setPrizeTable("1st: 60% • 2nd: 25% • 3rd: 15%");
    setBannerB64("");
  }

  function startEdit(t: Tournament) {
    setEditingId(t.id);
    setTitle(t.title);
    setGameName(t.gameName || "Free Fire");
    setMode(t.mode);
    setMapName(t.mapName);
    setEntryFee(String(t.entryFee));
    setPrizePool(String(t.prizePool));
    setPerKill(String(t.perKillReward));
    setMaxSlots(String(t.maxSlots));
    setStartTimeLabel(t.startTimeLabel);
    setRules(t.rules || "");
    setPrizeTable(t.prizeTable || "");
    setBannerB64(t.bannerImageBase64 || "");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result || "");
      const pure = res.includes(",") ? res.split(",")[1] : res;
      if (pure.length > 280000) {
        notify("Image too large (keep under 200 KB).", true);
        return;
      }
      setBannerB64(pure);
    };
    reader.readAsDataURL(file);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await createOrUpdateTournament({
        id: editingId,
        title,
        gameName,
        mode,
        mapName,
        rules,
        prizeTable,
        bannerImageBase64: bannerB64,
        entryFee: Number(entryFee) || 0,
        prizePool: Number(prizePool) || 0,
        perKillReward: Number(perKill) || 0,
        maxSlots: Number(maxSlots) || 48,
        startTimeLabel
      });
      notify(editingId ? "Tournament updated!" : "Tournament created!");
      resetForm();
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
    <div className="space-y-5">
      {/* Create / Edit Tournament */}
      <form onSubmit={handleSave} className="gaming-card p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-display text-sm font-bold text-white">
            <Plus className="h-4 w-4 text-[#FFC933]" />
            <span>{editingId ? "Edit Tournament" : "Create Tournament"}</span>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-bold text-[#8F8CB8] hover:text-white"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Tournament Title"
            className="rounded-xl border border-white/10 bg-[#15123A] px-3 py-2 text-sm text-white"
          />
          <select
            value={gameName}
            onChange={(e) => setGameName(e.target.value)}
            className="rounded-xl border border-white/10 bg-[#15123A] px-3 py-2 text-sm text-white"
          >
            {availableGames.map((g) => (
              <option key={g.id} value={g.name}>
                {g.name}
              </option>
            ))}
          </select>
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value as "SOLO" | "DUO" | "SQUAD")}
            className="rounded-xl border border-white/10 bg-[#15123A] px-3 py-2 text-sm text-white"
          >
            <option value="SOLO">SOLO</option>
            <option value="DUO">DUO</option>
            <option value="SQUAD">SQUAD</option>
          </select>
        </div>

        <div className="grid gap-3 sm:grid-cols-5">
          <input
            value={mapName}
            onChange={(e) => setMapName(e.target.value)}
            placeholder="Map"
            className="rounded-xl border border-white/10 bg-[#15123A] px-3 py-2 text-sm text-white"
          />
          <input
            type="number"
            value={entryFee}
            onChange={(e) => setEntryFee(e.target.value)}
            placeholder="Entry INR (₹)"
            className="rounded-xl border border-white/10 bg-[#15123A] px-3 py-2 text-sm text-white"
          />
          <input
            type="number"
            value={prizePool}
            onChange={(e) => setPrizePool(e.target.value)}
            placeholder="Prize Pool (₹)"
            className="rounded-xl border border-white/10 bg-[#15123A] px-3 py-2 text-sm text-white"
          />
          <input
            type="number"
            value={perKill}
            onChange={(e) => setPerKill(e.target.value)}
            placeholder="Per Kill (₹)"
            className="rounded-xl border border-white/10 bg-[#15123A] px-3 py-2 text-sm text-white"
          />
          <input
            type="number"
            value={maxSlots}
            onChange={(e) => setMaxSlots(e.target.value)}
            placeholder="Max Slots"
            className="rounded-xl border border-white/10 bg-[#15123A] px-3 py-2 text-sm text-white"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <input
            value={startTimeLabel}
            onChange={(e) => setStartTimeLabel(e.target.value)}
            placeholder="Start Time (e.g. Today 8 PM)"
            className="rounded-xl border border-white/10 bg-[#15123A] px-3 py-2 text-sm text-white"
          />
          <label className="flex items-center justify-between rounded-xl border border-white/10 bg-[#15123A] px-3 py-2 text-xs text-[#8F8CB8] cursor-pointer">
            <span>{bannerB64 ? "Banner Image Ready" : "Upload Banner Image (Optional)"}</span>
            <input type="file" accept="image/*" onChange={handleImage} className="hidden" />
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <textarea
            rows={2}
            value={rules}
            onChange={(e) => setRules(e.target.value)}
            placeholder="Match Rules"
            className="rounded-xl border border-white/10 bg-[#15123A] px-3 py-2 text-xs text-white"
          />
          <textarea
            rows={2}
            value={prizeTable}
            onChange={(e) => setPrizeTable(e.target.value)}
            placeholder="Prize Table"
            className="rounded-xl border border-white/10 bg-[#15123A] px-3 py-2 text-xs text-white"
          />
        </div>

        <button
          disabled={busy}
          className="rounded-xl bg-gradient-to-r from-[#7C83FF] to-[#A855F7] px-5 py-2.5 font-display text-xs font-extrabold text-white"
        >
          {editingId ? "Update Tournament" : "Create Tournament"}
        </button>
      </form>

      {/* Tournament Results & Player Declarations Panel */}
      {tournaments.length > 0 && (
        <div className="gaming-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 font-display text-sm font-bold text-[#FFC933]">
              <Trophy className="h-4 w-4" />
              <span>Tournament Results &amp; Pay Winners</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={activeResultsTournament?.id || ""}
                onChange={(e) => setSelectedResultsTid(e.target.value)}
                className="rounded-xl border border-white/10 bg-[#15123A] px-3 py-2 text-xs text-white"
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
                  onClick={() =>
                    setPayModal({
                      tournament: activeResultsTournament,
                      regId: resultsRegs[0]?.id || "",
                      position: "1",
                      kills: "5",
                      prize: String(Math.round(activeResultsTournament.prizePool)),
                      summary: ""
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#22C55E] to-[#16A34A] px-3.5 py-2 text-xs font-extrabold text-white"
                >
                  <Award className="h-3.5 w-3.5" /> Pay Tournament Winners
                </button>
              )}
            </div>
          </div>

          {resultsRegs.length === 0 ? (
            <div className="rounded-xl bg-[#15123A] p-4 text-center text-xs text-[#8F8CB8]">
              No players joined this tournament yet.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-white/[0.06]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#15123A] text-[10px] uppercase text-[#8F8CB8]">
                  <tr>
                    <th className="px-3 py-2.5">Player</th>
                    <th className="px-3 py-2.5">ARN ID / UID</th>
                    <th className="px-3 py-2.5">Claim</th>
                    <th className="px-3 py-2.5">Screenshot</th>
                    <th className="px-3 py-2.5">Submitted</th>
                    <th className="px-3 py-2.5">Verify / Strike</th>
                  </tr>
                </thead>
                <tbody>
                  {resultsRegs.map((r, idx) => {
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
                      <tr
                        key={r.id}
                        className={idx % 2 === 0 ? "bg-[#1B1744]" : "bg-[#15123A]/70"}
                      >
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-2">
                            {r.userAvatar ? (
                              <img
                                src={r.userAvatar}
                                alt={r.userName}
                                className="h-8 w-8 rounded-lg object-cover border border-white/10"
                              />
                            ) : (
                              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#241F57] text-[11px] font-bold text-[#FFC933]">
                                {(r.ign || r.userName || "P").slice(0, 2).toUpperCase()}
                              </div>
                            )}
                            <div>
                              <div className="font-bold text-white">{r.ign}</div>
                              <div className="text-[10px] text-[#8F8CB8]">{r.userName}</div>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-numbers font-bold text-[#7C83FF]">
                            {r.userPublicId || "ARN—"}
                          </div>
                          <div className="font-numbers text-[10px] text-[#8F8CB8]">UID {r.uid}</div>
                        </td>
                        <td className="px-3 py-2.5">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              r.declaredResult === "WIN"
                                ? "bg-[#22C55E]/20 text-[#22C55E]"
                                : r.declaredResult === "LOSS"
                                  ? "bg-[#8F8CB8]/20 text-[#8F8CB8]"
                                  : "bg-[#241F57] text-[#FFC933]"
                            }`}
                          >
                            {r.declaredResult && r.declaredResult !== "NONE"
                              ? r.declaredResult
                              : "NOT DECLARED"}
                          </span>
                          <div className="mt-0.5 text-[10px] text-[#8F8CB8]">
                            {r.verificationStatus || "PENDING"}
                            {r.prizeWon > 0 ? ` • Paid ${formatInr(r.prizeWon)}` : ""}
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          {shotSrc ? (
                            <button
                              type="button"
                              onClick={() => setZoomImage(shotSrc)}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#7C83FF]/40 bg-[#0D0B24] px-2 py-1 text-[10px] font-bold text-[#7C83FF]"
                            >
                              <Eye className="h-3 w-3" /> View Shot
                            </button>
                          ) : (
                            <span className="text-[10px] text-[#8F8CB8]">None</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-[11px] text-[#8F8CB8] whitespace-nowrap">
                          {submittedLabel}
                        </td>
                        <td className="px-3 py-2.5">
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
                                    notify(`${r.ign} marked Verified Win.`);
                                    setPayModal({
                                      tournament: activeResultsTournament,
                                      regId: r.id,
                                      position: "1",
                                      kills: String(r.kills || 0),
                                      prize: String(Math.round(activeResultsTournament.prizePool)),
                                      summary: ""
                                    });
                                  })
                                  .catch((e) => notify((e as Error).message, true))
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-[#22C55E]/20 px-2 py-1 text-[10px] font-bold text-[#22C55E]"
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
                                  .then(() => notify(`${r.ign} marked Verified Loss.`))
                                  .catch((e) => notify((e as Error).message, true))
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-[#241F57] px-2 py-1 text-[10px] font-bold text-[#8F8CB8]"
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
                                    notify(
                                      `Flagged ${r.ign} False Claim (+1 strike; 3 strikes auto-bans).`
                                    )
                                  )
                                  .catch((e) => notify((e as Error).message, true))
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-[#EF4444]/20 px-2 py-1 text-[10px] font-bold text-[#EF4444]"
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

      {/* Active & Past Tournaments Room Management */}
      <div className="space-y-3">
        {tournaments.length === 0 ? (
          <div className="gaming-card p-6 text-center text-xs text-[#8F8CB8]">
            No tournaments created yet.
          </div>
        ) : (
          tournaments.map((t) => {
            const edit = roomEdits[t.id] || {
              id: t.roomId,
              pass: t.roomPassword,
              status: t.status
            };
            return (
              <div key={t.id} className="gaming-card p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-display text-sm font-extrabold text-white">
                      {t.title} ({t.gameName || "Free Fire"} • {t.mode})
                    </div>
                    <div className="text-xs text-[#8F8CB8]">
                      Slots {t.filledSlots}/{t.maxSlots} &bull; Entry {formatInr(t.entryFee)} &bull;
                      Prize {formatInr(t.prizePool)}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="rounded-full bg-[#241F57] px-2.5 py-0.5 text-[10px] font-bold text-[#FFC933]">
                      {t.status}
                    </span>
                    {t.status === "LIVE" && (
                      <button
                        type="button"
                        onClick={() =>
                          endTournamentMatch(t.id)
                            .then(() => {
                              setSelectedResultsTid(t.id);
                              notify("Match ended! 15-min player result countdown started.");
                            })
                            .catch((e) => notify((e as Error).message, true))
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-[#FFC933] px-2.5 py-1 text-[10px] font-extrabold text-[#0D0B24]"
                      >
                        <StopCircle className="h-3.5 w-3.5" /> End Match (15m)
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => startEdit(t)}
                      className="rounded-lg bg-[#241F57] p-1.5 text-[#7C83FF] hover:text-white"
                      aria-label="Edit"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        deleteTournament(t.id, t.title)
                          .then(() => notify("Deleted"))
                          .catch((e) => notify((e as Error).message, true))
                      }
                      className="rounded-lg bg-[#EF4444]/15 p-1.5 text-[#EF4444]"
                      aria-label="Delete"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="grid gap-2 sm:grid-cols-4">
                  <input
                    value={edit.id}
                    onChange={(e) =>
                      setRoomEdits({ ...roomEdits, [t.id]: { ...edit, id: e.target.value } })
                    }
                    placeholder="Room ID"
                    className="rounded-xl border border-white/10 bg-[#15123A] px-3 py-2 text-xs text-white"
                  />
                  <input
                    value={edit.pass}
                    onChange={(e) =>
                      setRoomEdits({ ...roomEdits, [t.id]: { ...edit, pass: e.target.value } })
                    }
                    placeholder="Password"
                    className="rounded-xl border border-white/10 bg-[#15123A] px-3 py-2 text-xs text-white"
                  />
                  <select
                    value={edit.status}
                    onChange={(e) =>
                      setRoomEdits({ ...roomEdits, [t.id]: { ...edit, status: e.target.value } })
                    }
                    className="rounded-xl border border-white/10 bg-[#15123A] px-3 py-2 text-xs text-white"
                  >
                    <option value="UPCOMING">UPCOMING</option>
                    <option value="LIVE">LIVE</option>
                    <option value="ENDED">ENDED (15m Results)</option>
                    <option value="COMPLETED">COMPLETED</option>
                    <option value="CANCELLED">CANCELLED</option>
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      updateTournamentRoom(t.id, edit.id, edit.pass, Boolean(edit.id), edit.status)
                        .then(() => notify("Room & Status updated!"))
                        .catch((e) => notify((e as Error).message, true))
                    }
                    className="rounded-xl bg-[#7C83FF] px-3 py-2 text-xs font-bold text-white"
                  >
                    Update Room
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Screenshot Lightbox */}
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
              alt="Player Match Screenshot"
              className="max-h-[80vh] w-full rounded-2xl object-contain border border-white/20 bg-black"
            />
          </div>
        </div>
      )}

      {/* Pay Tournament Winners Confirmation Modal */}
      {payModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-md rounded-3xl border border-[#22C55E]/40 bg-[#1B1744] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="font-display text-base font-black text-white">
                Pay Tournament Winner
              </div>
              <button
                type="button"
                onClick={() => setPayModal(null)}
                className="rounded-lg p-1 text-[#8F8CB8] hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-xs text-[#8F8CB8]">
              Confirm winner payout for <strong className="text-white">{payModal.tournament.title}</strong>.
              Amount credits immediately to player&apos;s Winning INR Wallet.
            </p>

            <select
              value={payModal.regId}
              onChange={(e) => setPayModal({ ...payModal, regId: e.target.value })}
              className="w-full rounded-xl border border-white/10 bg-[#0D0B24] px-3 py-2.5 text-xs text-white"
            >
              {registrations
                .filter((r) => r.tournamentId === payModal.tournament.id)
                .map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.ign} ({r.userPublicId || r.uid}) — Claim: {r.declaredResult || "NONE"}
                  </option>
                ))}
            </select>

            <div className="grid grid-cols-3 gap-2">
              <label className="text-[11px] text-[#8F8CB8]">
                Position #
                <input
                  type="number"
                  min={1}
                  value={payModal.position}
                  onChange={(e) => setPayModal({ ...payModal, position: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-white/10 bg-[#0D0B24] px-2.5 py-2 text-xs text-white"
                />
              </label>
              <label className="text-[11px] text-[#8F8CB8]">
                Kills
                <input
                  type="number"
                  min={0}
                  value={payModal.kills}
                  onChange={(e) => setPayModal({ ...payModal, kills: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-white/10 bg-[#0D0B24] px-2.5 py-2 text-xs text-white"
                />
              </label>
              <label className="text-[11px] text-[#8F8CB8]">
                Prize (₹)
                <input
                  type="number"
                  min={0}
                  value={payModal.prize}
                  onChange={(e) => setPayModal({ ...payModal, prize: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-white/10 bg-[#0D0B24] px-2.5 py-2 text-xs text-white"
                />
              </label>
            </div>

            <input
              value={payModal.summary}
              onChange={(e) => setPayModal({ ...payModal, summary: e.target.value })}
              placeholder="Result Summary (optional)"
              className="w-full rounded-xl border border-white/10 bg-[#0D0B24] px-3 py-2 text-xs text-white"
            />

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPayModal(null)}
                className="flex-1 rounded-xl bg-[#15123A] py-2.5 text-xs font-bold text-[#8F8CB8]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy || !payModal.regId}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await distributeTournamentPrize(
                      payModal.tournament.id,
                      payModal.regId,
                      Number(payModal.position || 1),
                      Number(payModal.kills || 0),
                      Number(payModal.prize || 0),
                      payModal.summary
                    );
                    notify("Winner paid! INR credited & notification sent.");
                    setPayModal(null);
                  } catch (err) {
                    notify((err as Error).message, true);
                  } finally {
                    setBusy(false);
                  }
                }}
                className="flex-1 rounded-xl bg-gradient-to-r from-[#22C55E] to-[#16A34A] py-2.5 text-xs font-extrabold text-white"
              >
                Confirm &amp; Pay ₹
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
