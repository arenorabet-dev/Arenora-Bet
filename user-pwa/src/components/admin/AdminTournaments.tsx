import { useState } from "react";
import { Award, Edit3, Plus, Trash2, Trophy } from "lucide-react";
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
  updateTournamentRoom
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
  const [rules, setRules] = useState("Fair play only. Room ID unlocks 10 mins before start.");
  const [prizeTable, setPrizeTable] = useState("1st: 60% • 2nd: 25% • 3rd: 15%");
  const [bannerB64, setBannerB64] = useState("");
  const [busy, setBusy] = useState(false);

  const [roomEdits, setRoomEdits] = useState<Record<string, { id: string; pass: string; status: string }>>({});
  const [winnerRegId, setWinnerRegId] = useState<Record<string, string>>({});
  const [winnerPosition, setWinnerPosition] = useState<Record<string, string>>({});
  const [winnerKills, setWinnerKills] = useState<Record<string, string>>({});
  const [winnerPrize, setWinnerPrize] = useState<Record<string, string>>({});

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
    setRules("Fair play only. Room ID unlocks 10 mins before start.");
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

  return (
    <div className="space-y-5">
      <form onSubmit={handleSave} className="gaming-card p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-display text-sm font-bold text-white">
            <Plus className="h-4 w-4 text-[#FFC933]" />
            <span>{editingId ? "Edit Tournament" : "Create Tournament"}</span>
          </div>
          {editingId && (
            <button type="button" onClick={resetForm} className="text-xs font-bold text-[#8F8CB8] hover:text-white">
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
              <option key={g.id} value={g.name}>{g.name}</option>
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
          <input value={mapName} onChange={(e) => setMapName(e.target.value)} placeholder="Map" className="rounded-xl border border-white/10 bg-[#15123A] px-3 py-2 text-sm text-white" />
          <input type="number" value={entryFee} onChange={(e) => setEntryFee(e.target.value)} placeholder="Entry INR (₹)" className="rounded-xl border border-white/10 bg-[#15123A] px-3 py-2 text-sm text-white" />
          <input type="number" value={prizePool} onChange={(e) => setPrizePool(e.target.value)} placeholder="Prize Pool (₹)" className="rounded-xl border border-white/10 bg-[#15123A] px-3 py-2 text-sm text-white" />
          <input type="number" value={perKill} onChange={(e) => setPerKill(e.target.value)} placeholder="Per Kill (₹)" className="rounded-xl border border-white/10 bg-[#15123A] px-3 py-2 text-sm text-white" />
          <input type="number" value={maxSlots} onChange={(e) => setMaxSlots(e.target.value)} placeholder="Max Slots" className="rounded-xl border border-white/10 bg-[#15123A] px-3 py-2 text-sm text-white" />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <input value={startTimeLabel} onChange={(e) => setStartTimeLabel(e.target.value)} placeholder="Start Time (e.g. Today 8 PM)" className="rounded-xl border border-white/10 bg-[#15123A] px-3 py-2 text-sm text-white" />
          <label className="flex items-center justify-between rounded-xl border border-white/10 bg-[#15123A] px-3 py-2 text-xs text-[#8F8CB8] cursor-pointer">
            <span>{bannerB64 ? "Banner Image Ready" : "Upload Banner Image (Optional)"}</span>
            <input type="file" accept="image/*" onChange={handleImage} className="hidden" />
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <textarea rows={2} value={rules} onChange={(e) => setRules(e.target.value)} placeholder="Match Rules" className="rounded-xl border border-white/10 bg-[#15123A] px-3 py-2 text-xs text-white" />
          <textarea rows={2} value={prizeTable} onChange={(e) => setPrizeTable(e.target.value)} placeholder="Prize Table" className="rounded-xl border border-white/10 bg-[#15123A] px-3 py-2 text-xs text-white" />
        </div>

        <button
          disabled={busy}
          className="rounded-xl bg-gradient-to-r from-[#7C83FF] to-[#A855F7] px-5 py-2.5 font-display text-xs font-extrabold text-white"
        >
          {editingId ? "Update Tournament" : "Create Tournament"}
        </button>
      </form>

      <div className="space-y-3">
        {tournaments.length === 0 ? (
          <div className="gaming-card p-6 text-center text-xs text-[#8F8CB8]">
            No tournaments created yet.
          </div>
        ) : (
          tournaments.map((t) => {
            const regs = registrations.filter((r) => r.tournamentId === t.id);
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
                      Slots {t.filledSlots}/{t.maxSlots} &bull; Entry {formatInr(t.entryFee)} &bull; Prize {formatInr(t.prizePool)}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="rounded-full bg-[#241F57] px-2.5 py-0.5 text-[10px] font-bold text-[#FFC933]">
                      {t.status}
                    </span>
                    <button type="button" onClick={() => startEdit(t)} className="rounded-lg bg-[#241F57] p-1.5 text-[#7C83FF] hover:text-white" aria-label="Edit">
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteTournament(t.id, t.title).then(() => notify("Deleted")).catch((e) => notify(e.message, true))}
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
                    onChange={(e) => setRoomEdits({ ...roomEdits, [t.id]: { ...edit, id: e.target.value } })}
                    placeholder="Room ID"
                    className="rounded-xl border border-white/10 bg-[#15123A] px-3 py-2 text-xs text-white"
                  />
                  <input
                    value={edit.pass}
                    onChange={(e) => setRoomEdits({ ...roomEdits, [t.id]: { ...edit, pass: e.target.value } })}
                    placeholder="Password"
                    className="rounded-xl border border-white/10 bg-[#15123A] px-3 py-2 text-xs text-white"
                  />
                  <select
                    value={edit.status}
                    onChange={(e) => setRoomEdits({ ...roomEdits, [t.id]: { ...edit, status: e.target.value } })}
                    className="rounded-xl border border-white/10 bg-[#15123A] px-3 py-2 text-xs text-white"
                  >
                    <option value="UPCOMING">UPCOMING</option>
                    <option value="LIVE">LIVE</option>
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

                {regs.length > 0 && (
                  <div className="rounded-xl bg-[#15123A] p-3 border border-white/[0.06] space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#FFC933]">
                      <Trophy className="h-3.5 w-3.5" /> Award Winner Position, Kills &amp; Prize ₹ ({regs.length} Joined)
                    </div>
                    <div className="grid gap-2 sm:grid-cols-5">
                      <select
                        value={winnerRegId[t.id] || ""}
                        onChange={(e) => setWinnerRegId({ ...winnerRegId, [t.id]: e.target.value })}
                        className="rounded-xl border border-white/10 bg-[#0D0B24] px-2.5 py-2 text-xs text-white"
                      >
                        <option value="">Select Player...</option>
                        {regs.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.ign} ({r.userName})
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={winnerPosition[t.id] || ""}
                        onChange={(e) => setWinnerPosition({ ...winnerPosition, [t.id]: e.target.value })}
                        placeholder="Position (#1)"
                        className="rounded-xl border border-white/10 bg-[#0D0B24] px-2.5 py-2 text-xs text-white"
                      />
                      <input
                        type="number"
                        min={0}
                        value={winnerKills[t.id] || ""}
                        onChange={(e) => setWinnerKills({ ...winnerKills, [t.id]: e.target.value })}
                        placeholder="Kills"
                        className="rounded-xl border border-white/10 bg-[#0D0B24] px-2.5 py-2 text-xs text-white"
                      />
                      <input
                        type="number"
                        min={0}
                        value={winnerPrize[t.id] || ""}
                        onChange={(e) => setWinnerPrize({ ...winnerPrize, [t.id]: e.target.value })}
                        placeholder="Prize (₹)"
                        className="rounded-xl border border-white/10 bg-[#0D0B24] px-2.5 py-2 text-xs text-white"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const regId = winnerRegId[t.id];
                          if (!regId) return notify("Select a player first.", true);
                          distributeTournamentPrize(
                            t.id,
                            regId,
                            Number(winnerPosition[t.id] || 1),
                            Number(winnerKills[t.id] || 0),
                            Number(winnerPrize[t.id] || 0),
                            ""
                          )
                            .then(() => notify("Prize INR credited & leaderboard synced!"))
                            .catch((e) => notify((e as Error).message, true));
                        }}
                        className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#22C55E] px-3 py-2 text-xs font-bold text-[#0D0B24]"
                      >
                        <Award className="h-3.5 w-3.5" /> Credit ₹
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
