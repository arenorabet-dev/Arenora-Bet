import { useState } from "react";
import { Trophy, Upload } from "lucide-react";
import { Tournament, TournamentRegistration, formatInr } from "../types";
import {
  createTournament,
  distributeTournamentPrize,
  updateTournamentRoom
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

  return (
    <div className="space-y-6">
      <form onSubmit={handleCreateTournament} className="rounded-2xl border border-amber-500/35 bg-slatecard p-4 space-y-3">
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
          <input value={tMap} onChange={(e) => setTMap(e.target.value)} placeholder="Map" className="rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white" />
          <input value={tTime} onChange={(e) => setTTime(e.target.value)} placeholder="Start Time" className="rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white col-span-2" />
          <input type="number" value={tEntry} onChange={(e) => setTEntry(e.target.value)} placeholder="Entry INR" className="rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white" />
          <input type="number" value={tPrize} onChange={(e) => setTPrize(e.target.value)} placeholder="Prize INR" className="rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white" />
          <input type="number" value={tKill} onChange={(e) => setTKill(e.target.value)} placeholder="Per Kill" className="rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white" />
          <input type="number" value={tSlots} onChange={(e) => setTSlots(e.target.value)} placeholder="Slots" className="rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white" />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-xs font-semibold text-slate-200 hover:border-amber-400">
            <Upload className="h-4 w-4 text-amber-400" />
            <span>{tBanner ? "Replace Tournament Image" : "Upload Tournament Banner (Optional)"}</span>
            <input type="file" accept="image/*" onChange={handleBannerUpload} className="hidden" />
          </label>
          {tBanner && (
            <button type="button" onClick={() => setTBanner("")} className="text-xs font-semibold text-red-400">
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

      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-slate-300">Active &amp; Past Tournaments ({tournaments.length})</h3>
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
                  src={t.bannerImageBase64.startsWith("data:") ? t.bannerImageBase64 : `data:image/jpeg;base64,${t.bannerImageBase64}`}
                  alt={t.title}
                  className="max-h-36 w-full rounded-xl object-cover border border-slate-800"
                />
              )}
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-bold text-white">{t.title}</div>
                  <div className="text-xs text-slate-400">
                    {t.mode} &bull; {t.mapName} &bull; {t.filledSlots}/{t.maxSlots} joined &bull; Prize {formatInr(t.prizePool)}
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
                <div className="grid grid-cols-3 gap-2">
                  <label className="text-xs text-slate-400">
                    Position #
                    <input type="number" min={1} value={prizePosition} onChange={(e) => setPrizePosition(e.target.value)} placeholder="1" className="mt-1 w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white" />
                  </label>
                  <label className="text-xs text-slate-400">
                    Kills
                    <input type="number" min={0} value={prizeKills} onChange={(e) => setPrizeKills(e.target.value)} placeholder="Kills" className="mt-1 w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white" />
                  </label>
                  <label className="text-xs text-slate-400">
                    Prize ₹
                    <input type="number" min={0} value={prizeAmt} onChange={(e) => setPrizeAmt(e.target.value)} placeholder="Prize INR" className="mt-1 w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white" />
                  </label>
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
