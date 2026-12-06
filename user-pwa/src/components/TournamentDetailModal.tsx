import { useEffect, useState } from "react";
import { collection, getDocs, query, where } from "firebase/firestore";
import { Copy, KeyRound, Share2, ShieldAlert, Star, Trophy, Users } from "lucide-react";
import { db } from "../firebase";
import { Tournament, TournamentRegistration, UserProfile, formatCoins } from "../types";
import { joinTournament } from "../services/playerFirestore";
import { Modal } from "./ui/Modal";

interface Props {
  tournament: Tournament | null;
  profile: UserProfile;
  myRegistrations: TournamentRegistration[];
  isFavorite: boolean;
  onToggleFavorite: (id: string) => void;
  onClose: () => void;
  notify: (msg: string, isError?: boolean) => void;
}

export function TournamentDetailModal({
  tournament,
  profile,
  myRegistrations,
  isFavorite,
  onToggleFavorite,
  onClose,
  notify
}: Props) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [ign, setIgn] = useState(profile.ffIgn || "");
  const [ffUid, setFfUid] = useState(profile.ffUid || "");
  const [busy, setBusy] = useState(false);
  const [players, setPlayers] = useState<TournamentRegistration[]>([]);

  useEffect(() => {
    setIgn(profile.ffIgn || "");
    setFfUid(profile.ffUid || "");
    setConfirmOpen(false);
  }, [tournament?.id, profile.ffIgn, profile.ffUid]);

  useEffect(() => {
    if (!tournament) {
      setPlayers([]);
      return;
    }
    const mine = myRegistrations.filter((r) => r.tournamentId === tournament.id);
    setPlayers(mine);
    getDocs(
      query(collection(db, "tournament_registrations"), where("tournamentId", "==", tournament.id))
    )
      .then((snap) => {
        if (!snap.empty) {
          setPlayers(snap.docs.map((d) => ({ id: d.id, ...d.data() } as TournamentRegistration)));
        }
      })
      .catch(() => {
        // Fallback smoothly to current user's registration if list is scoped
      });
  }, [tournament, myRegistrations]);

  if (!tournament) return null;

  const myReg = myRegistrations.find((r) => r.tournamentId === tournament.id);
  const roomVisible = Boolean(myReg && tournament.roomReleased && tournament.roomId);

  useEffect(() => {
    const bridge = (window as unknown as {
      ArenoraNative?: { setSecureScreen?: (enabled: boolean) => void; shareText?: (title: string, text: string, url: string) => void };
    }).ArenoraNative;
    bridge?.setSecureScreen?.(roomVisible);
    return () => {
      bridge?.setSecureScreen?.(false);
    };
  }, [roomVisible]);

  const isFull = tournament.filledSlots >= tournament.maxSlots;
  const totalCoins =
    (profile.depositBalance || 0) + (profile.winningBalance || 0) + (profile.bonusBalance || 0);

  async function handleConfirmJoin() {
    if (!tournament) return;
    setBusy(true);
    try {
      await joinTournament({ tournament, ign, uid: ffUid });
      setConfirmOpen(false);
      notify("Slot confirmed! Room ID unlocks 10 mins before start.");
    } catch (err) {
      notify((err as Error).message, true);
    } finally {
      setBusy(false);
    }
  }

  function handleShare() {
    if (!tournament) return;
    const tournamentUrl = `${window.location.origin}/tournament/${tournament.id}`;
    const shareText = `Join "${tournament.title}" on Arenora Bet! Prize Pool: ${formatCoins(tournament.prizePool)}.`;
    const bridge = (window as unknown as {
      ArenoraNative?: { shareText?: (title: string, text: string, url: string) => void };
    }).ArenoraNative;

    if (bridge?.shareText) {
      bridge.shareText(tournament.title, shareText, tournamentUrl);
    } else if (navigator.share) {
      navigator.share({ title: tournament.title, text: shareText, url: tournamentUrl }).catch(() => {});
    } else {
      navigator.clipboard?.writeText(`${shareText} ${tournamentUrl}`);
      notify("Tournament link copied!");
    }
  }

  return (
    <Modal
      open={Boolean(tournament)}
      onClose={onClose}
      title={tournament.title}
      subtitle={`${tournament.gameName || "Free Fire"} • ${tournament.mode} • ${tournament.mapName}`}
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-4">
        {tournament.bannerImageBase64 && (
          <img
            src={`data:image/jpeg;base64,${tournament.bannerImageBase64}`}
            alt={tournament.title}
            className="h-44 w-full rounded-2xl object-cover border border-white/10"
          />
        )}

        {/* Top quick stats */}
        <div className="grid grid-cols-3 gap-2.5 rounded-2xl bg-[#15123A] p-3 border border-white/[0.06]">
          <div className="text-center">
            <div className="text-[10px] uppercase text-[#8F8CB8]">Entry Fee</div>
            <div className="mt-0.5 font-numbers text-base font-bold text-white">
              {tournament.entryFee === 0 ? "FREE" : formatCoins(tournament.entryFee)}
            </div>
          </div>
          <div className="text-center border-x border-white/[0.06]">
            <div className="text-[10px] uppercase text-[#8F8CB8]">Prize Pool</div>
            <div className="mt-0.5 font-numbers text-base font-bold text-[#FFC933]">
              {formatCoins(tournament.prizePool)}
            </div>
          </div>
          <div className="text-center">
            <div className="text-[10px] uppercase text-[#8F8CB8]">Per Kill</div>
            <div className="mt-0.5 font-numbers text-base font-bold text-[#22C55E]">
              {formatCoins(tournament.perKillReward)}
            </div>
          </div>
        </div>

        {/* Action row: Favorite + Share */}
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs text-[#8F8CB8]">
            Start: <strong className="text-white">{tournament.startTimeLabel}</strong> &bull; Slots{" "}
            <strong className="text-[#7C83FF]">
              {tournament.filledSlots}/{tournament.maxSlots}
            </strong>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onToggleFavorite(tournament.id)}
              aria-label="Favorite tournament"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#241F57] hover:bg-[#7C83FF]/30 transition"
            >
              <Star
                className={`h-4 w-4 ${isFavorite ? "fill-[#FFC933] text-[#FFC933]" : "text-[#8F8CB8]"}`}
              />
            </button>
            <button
              type="button"
              onClick={handleShare}
              aria-label="Share tournament"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#241F57] text-[#8F8CB8] hover:text-white transition"
            >
              <Share2 className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Room ID & Password Box */}
        <div className="rounded-2xl border border-[#7C83FF]/30 bg-[#15123A] p-3.5 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-[#7C83FF]">
            <KeyRound className="h-4 w-4" />
            <span>Custom Room Credentials</span>
          </div>
          {myReg ? (
            tournament.roomReleased && tournament.roomId ? (
              <div className="flex items-center justify-between gap-2 rounded-xl bg-[#0D0B24] px-3 py-2.5 text-xs">
                <div>
                  <div>
                    Room ID: <strong className="font-numbers text-sm text-[#FFC933]">{tournament.roomId}</strong>
                  </div>
                  <div>
                    Password: <strong className="font-numbers text-sm text-[#22C55E]">{tournament.roomPassword}</strong>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(`Room: ${tournament.roomId} | Pass: ${tournament.roomPassword}`);
                    notify("Room credentials copied!");
                  }}
                  className="rounded-lg bg-[#241F57] px-2.5 py-1.5 text-[11px] font-bold text-white inline-flex items-center gap-1"
                >
                  <Copy className="h-3.5 w-3.5" /> Copy
                </button>
              </div>
            ) : (
              <p className="text-xs text-[#8F8CB8]">
                Joined as <strong className="text-white">{myReg.ign}</strong> (UID: {myReg.uid}). Room ID &amp;
                Password automatically reveal here 10 minutes before match start.
              </p>
            )
          ) : (
            <p className="text-xs text-[#8F8CB8]">
              Join this tournament to unlock Room ID &amp; Password 10 minutes before start.
            </p>
          )}
        </div>

        {/* Prize Distribution & Rules */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl bg-[#15123A] p-3 border border-white/[0.06] space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#FFC933]">
              <Trophy className="h-3.5 w-3.5" /> Prize Distribution
            </div>
            <p className="text-xs text-[#8F8CB8] whitespace-pre-line">
              {tournament.prizeTable ||
                `1st Place: 60% Pool\n2nd Place: 25% Pool\n3rd Place: 15% Pool\nPer Kill: ${formatCoins(tournament.perKillReward)}`}
            </p>
          </div>
          <div className="rounded-2xl bg-[#15123A] p-3 border border-white/[0.06] space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#7C83FF]">
              <ShieldAlert className="h-3.5 w-3.5" /> Match Rules
            </div>
            <p className="text-xs text-[#8F8CB8] whitespace-pre-line">
              {tournament.rules ||
                "1. Fair play only — no hacks, teaming, or emulators.\n2. Join custom room 5 mins early with registered IGN.\n3. Admin match result is final."}
            </p>
          </div>
        </div>

        {/* Joined Players */}
        <div className="rounded-2xl bg-[#15123A] p-3 border border-white/[0.06] space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-white">
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 text-[#7C83FF]" />
              Joined Players ({tournament.filledSlots}/{tournament.maxSlots})
            </span>
          </div>
          {players.length === 0 ? (
            <p className="text-[11px] text-[#8F8CB8]">
              {tournament.filledSlots > 0
                ? `${tournament.filledSlots} players locked in. Join to appear on the roster!`
                : "Be the first player to reserve a slot."}
            </p>
          ) : (
            <div className="max-h-28 overflow-y-auto space-y-1">
              {players.map((p, idx) => (
                <div key={p.id} className="flex items-center justify-between text-xs rounded-lg bg-[#0D0B24]/60 px-2.5 py-1.5">
                  <span className="font-semibold text-white">
                    #{p.position && p.position > 0 ? p.position : idx + 1} {p.ign}
                  </span>
                  <span className="font-numbers text-[11px] text-[#8F8CB8]">
                    UID {p.uid}{p.prizeWon > 0 ? ` • ${formatCoins(p.prizeWon)}` : ""}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {tournament.resultSummary && (
          <div className="rounded-xl border border-[#22C55E]/30 bg-[#22C55E]/10 px-3 py-2 text-xs font-semibold text-[#22C55E]">
            Result: {tournament.resultSummary}
          </div>
        )}

        {/* Balance Confirmation Form */}
        {!myReg && tournament.status === "UPCOMING" && !isFull && (
          confirmOpen ? (
            <div className="rounded-2xl border border-[#7C83FF]/50 bg-[#241F57] p-4 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-white">Confirm Entry &amp; Deduct Balance</span>
                <span className="font-numbers font-bold text-[#FFC933]">
                  -{formatCoins(tournament.entryFee)}
                </span>
              </div>
              <div className="text-[11px] text-[#8F8CB8]">
                Your Balance: <strong className="text-white">{formatCoins(totalCoins)}</strong>
              </div>
              <input
                value={ign}
                onChange={(e) => setIgn(e.target.value)}
                placeholder="In-Game Name (IGN)"
                className="w-full rounded-xl border border-white/10 bg-[#0D0B24] px-3 py-2.5 text-sm text-white outline-none focus:border-[#7C83FF]"
              />
              <input
                value={ffUid}
                onChange={(e) => setFfUid(e.target.value)}
                placeholder="Player Numeric UID"
                className="w-full rounded-xl border border-white/10 bg-[#0D0B24] px-3 py-2.5 text-sm text-white outline-none focus:border-[#7C83FF]"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmOpen(false)}
                  className="flex-1 rounded-xl bg-[#15123A] py-2.5 text-xs font-bold text-[#8F8CB8]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busy || ign.trim().length < 2 || ffUid.trim().length < 5}
                  onClick={handleConfirmJoin}
                  className="flex-1 rounded-xl bg-gradient-to-r from-[#22C55E] to-[#16A34A] py-2.5 font-display text-xs font-extrabold text-white disabled:opacity-40"
                >
                  {busy ? "Joining..." : "Confirm Join"}
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              className="touch-target w-full rounded-2xl bg-gradient-to-r from-[#7C83FF] to-[#A855F7] py-3 font-display text-sm font-extrabold text-white shadow-[0_10px_26px_rgba(124,131,255,0.35)] gaming-glow-btn"
            >
              JOIN TOURNAMENT ({tournament.entryFee === 0 ? "FREE" : formatCoins(tournament.entryFee)})
            </button>
          )
        )}
      </div>
    </Modal>
  );
}
