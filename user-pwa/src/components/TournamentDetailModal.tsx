import { useEffect, useRef, useState } from "react";
import { collection, getDocs, limit, query, where } from "firebase/firestore";
import {
  CheckCircle2,
  Clock,
  Copy,
  KeyRound,
  Share2,
  ShieldAlert,
  Star,
  Timer,
  Trophy,
  Upload,
  Users,
  XCircle
} from "lucide-react";
import { db } from "../firebase";
import { Tournament, TournamentRegistration, UserProfile, formatCoins } from "../types";
import { joinTournament, submitTournamentResultDeclaration } from "../services/playerFirestore";
import { compressReceiptImageToBase64 } from "../utils/avatars";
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

const MANDATORY_FAIR_PLAY_RULES = [
  "Galat result dene par 3 baar me account ban ho jayega (Wrong result declaration 3 times = permanent account ban).",
  "Match khatam hone ke baad WIN claim karne par game result ka screenshot bhejna compulsory hai.",
  "Joined room ID & password kisi ke sath share na karein; emulator/hacking strictly banned."
];

function formatCountdown(ms: number): string {
  const safe = Math.max(0, Math.floor(ms / 1000));
  const m = String(Math.floor(safe / 60)).padStart(2, "0");
  const s = String(safe % 60).padStart(2, "0");
  return `${m}:${s}`;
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
  const [nowMs, setNowMs] = useState(() => Date.now());

  const [declareModalOpen, setDeclareModalOpen] = useState(false);
  const [claimChoice, setClaimChoice] = useState<"WIN" | "LOSS" | null>(null);
  const [screenshotB64, setScreenshotB64] = useState("");
  const [submittingResult, setSubmittingResult] = useState(false);
  const autoPopupTriggeredRef = useRef<string>("");

  useEffect(() => {
    setIgn(profile.ffIgn || "");
    setFfUid(profile.ffUid || "");
    setConfirmOpen(false);
    setDeclareModalOpen(false);
    setClaimChoice(null);
    setScreenshotB64("");
  }, [tournament?.id, profile.ffIgn, profile.ffUid]);

  useEffect(() => {
    const tmr = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(tmr);
  }, []);

  useEffect(() => {
    if (!tournament) {
      setPlayers([]);
      return;
    }
    const mine = myRegistrations.filter((r) => r.tournamentId === tournament.id);
    setPlayers(mine);
    getDocs(
      query(
        collection(db, "tournament_registrations"),
        where("tournamentId", "==", tournament.id),
        limit(50)
      )
    )
      .then((snap) => {
        if (!snap.empty) {
          setPlayers(snap.docs.map((d) => ({ id: d.id, ...d.data() } as TournamentRegistration)));
        }
      })
      .catch(() => {});
  }, [tournament, myRegistrations]);

  const myReg = tournament
    ? myRegistrations.find((r) => r.tournamentId === tournament.id)
    : undefined;
  const roomVisible = Boolean(myReg && tournament?.roomReleased && tournament?.roomId);

  const deadlineMs = tournament?.resultDeadlineMillis || 0;
  const remainingMs = deadlineMs > 0 ? Math.max(0, deadlineMs - nowMs) : 0;
  const needsDeclaration = Boolean(
    tournament &&
      myReg &&
      tournament.status === "ENDED" &&
      (!myReg.declaredResult || myReg.declaredResult === "NONE")
  );

  useEffect(() => {
    const bridge = (window as unknown as {
      ArenoraNative?: { setSecureScreen?: (enabled: boolean) => void };
    }).ArenoraNative;
    bridge?.setSecureScreen?.(roomVisible);
    return () => {
      bridge?.setSecureScreen?.(false);
    };
  }, [roomVisible]);

  // Auto-open Result Declaration popup when 15-min countdown hits 00:00
  useEffect(() => {
    if (!tournament || !needsDeclaration) return;
    if (deadlineMs > 0 && remainingMs === 0 && autoPopupTriggeredRef.current !== tournament.id) {
      autoPopupTriggeredRef.current = tournament.id;
      setDeclareModalOpen(true);
    }
  }, [tournament, needsDeclaration, deadlineMs, remainingMs]);

  if (!tournament) return null;

  const isFull = tournament.filledSlots >= tournament.maxSlots;
  const totalCoins =
    (profile.depositBalance || 0) + (profile.winningBalance || 0) + (profile.bonusBalance || 0);

  async function handleConfirmJoin() {
    if (!tournament) return;
    setBusy(true);
    try {
      await joinTournament({ tournament, ign, uid: ffUid });
      setConfirmOpen(false);
      notify("Slot confirmed! Room ID & Password appear below as soon as released.");
    } catch (err) {
      notify((err as Error).message, true);
    } finally {
      setBusy(false);
    }
  }

  async function handleScreenshotSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const b64 = await compressReceiptImageToBase64(file);
      setScreenshotB64(b64);
      notify("Match screenshot attached!");
    } catch (err) {
      notify((err as Error).message, true);
    }
  }

  async function handleSubmitResult() {
    if (!tournament || !claimChoice) return;
    setSubmittingResult(true);
    try {
      await submitTournamentResultDeclaration({
        tournamentId: tournament.id,
        declaredResult: claimChoice,
        screenshotBase64: claimChoice === "WIN" ? screenshotB64 : ""
      });
      setDeclareModalOpen(false);
      notify(
        "Please wait, result will be cleared by admin within 5 minutes. Wrong declaration 3 times = account ban."
      );
    } catch (err) {
      notify((err as Error).message, true);
    } finally {
      setSubmittingResult(false);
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
    <>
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
              src={
                tournament.bannerImageBase64.startsWith("data:")
                  ? tournament.bannerImageBase64
                  : `data:image/jpeg;base64,${tournament.bannerImageBase64}`
              }
              alt={tournament.title}
              className="h-44 w-full rounded-2xl object-cover border border-white/10"
            />
          )}

          {/* Status Badges */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {tournament.status === "LIVE" && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#22C55E]/20 border border-[#22C55E]/40 px-3 py-1 text-xs font-extrabold text-[#22C55E]">
                  <span className="h-2 w-2 rounded-full bg-[#22C55E] animate-pulse" />
                  Match Live
                </span>
              )}
              {tournament.status === "ENDED" && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFC933]/20 border border-[#FFC933]/40 px-3 py-1 text-xs font-extrabold text-[#FFC933]">
                  <Timer className="h-3.5 w-3.5" />
                  Match Ended &bull; Result Window
                </span>
              )}
              {tournament.status === "COMPLETED" && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#7C83FF]/20 border border-[#7C83FF]/40 px-3 py-1 text-xs font-extrabold text-[#7C83FF]">
                  Completed
                </span>
              )}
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

          {/* Persistent 15-Min Countdown & Result Declaration Card */}
          {myReg && tournament.status === "ENDED" && (
            <div className="rounded-2xl border border-[#FFC933]/45 bg-gradient-to-br from-[#241F57] to-[#15123A] p-4 space-y-3">
              {(!myReg.declaredResult || myReg.declaredResult === "NONE") ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-extrabold text-[#FFC933]">
                      <Clock className="h-4 w-4" />
                      <span>
                        {remainingMs > 0
                          ? "15-Min Match Result Countdown"
                          : "Result Declaration Ready"}
                      </span>
                    </div>
                    {deadlineMs > 0 && (
                      <span className="font-numbers rounded-xl bg-[#0D0B24] px-3 py-1 text-sm font-black text-[#FFC933] border border-[#FFC933]/30">
                        {formatCountdown(remainingMs)}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#E2E0F5]">
                    {remainingMs > 0
                      ? "Timer khatam hote hi result popup khul jayega. Agar match finish ho gaya hai to aap abhi bhi WIN / LOSS declare kar sakte hain."
                      : "15 minutes complete! Please declare whether you WON or LOST this tournament."}
                  </p>
                  <button
                    type="button"
                    onClick={() => setDeclareModalOpen(true)}
                    className="touch-target w-full rounded-xl bg-gradient-to-r from-[#FFC933] to-[#F59E0B] py-2.5 font-display text-xs font-black text-[#0D0B24]"
                  >
                    Result Declaration: Did you WIN or LOSE?
                  </button>
                </>
              ) : (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-[#22C55E]">
                      Result Submitted: {myReg.declaredResult}
                    </span>
                    <span className="rounded-full bg-[#0D0B24] px-2.5 py-0.5 text-[10px] font-bold text-[#FFC933]">
                      {myReg.verificationStatus || "PENDING REVIEW"}
                    </span>
                  </div>
                  <p className="text-xs text-[#E2E0F5]">
                    Please wait, result will be cleared by admin within 5 minutes. Wrong declaration 3 times = account ban.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Winner Highlight for Player */}
          {myReg && myReg.prizeWon > 0 && (
            <div className="rounded-2xl border border-[#22C55E]/50 bg-[#22C55E]/15 p-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Trophy className="h-6 w-6 text-[#FFC933]" />
                <div>
                  <div className="font-display text-xs font-black text-[#22C55E]">
                    CONGRATULATIONS! YOU WON {formatCoins(myReg.prizeWon)}
                  </div>
                  <div className="text-[11px] text-white/80">
                    Rank #{myReg.position || 1} &bull; {myReg.kills} Kills &bull; Credited to Winning Wallet
                  </div>
                </div>
              </div>
            </div>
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

          <div className="text-xs text-[#8F8CB8]">
            Start: <strong className="text-white">{tournament.startTimeLabel}</strong> &bull; Slots{" "}
            <strong className="text-[#7C83FF]">
              {tournament.filledSlots}/{tournament.maxSlots}
            </strong>
          </div>

          {/* Room ID & Password Box */}
          <div className="rounded-2xl border border-[#7C83FF]/30 bg-[#15123A] p-3.5 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-[#7C83FF]">
              <KeyRound className="h-4 w-4" />
              <span>Custom Room Credentials</span>
            </div>
            {myReg ? (
              tournament.roomId ? (
                <div className="flex items-center justify-between gap-2 rounded-xl bg-[#0D0B24] px-3 py-2.5 text-xs">
                  <div>
                    <div>
                      Room ID:{" "}
                      <strong className="font-numbers text-sm text-[#FFC933]">
                        {tournament.roomId}
                      </strong>
                    </div>
                    <div>
                      Password:{" "}
                      <strong className="font-numbers text-sm text-[#22C55E]">
                        {tournament.roomPassword || "No Pass"}
                      </strong>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(
                        `Room: ${tournament.roomId} | Pass: ${tournament.roomPassword}`
                      );
                      notify("Room ID & Password copied!");
                    }}
                    className="touch-target rounded-lg bg-[#241F57] px-3 py-2 text-[11px] font-bold text-white inline-flex items-center gap-1"
                  >
                    <Copy className="h-3.5 w-3.5" /> Copy
                  </button>
                </div>
              ) : (
                <p className="text-xs text-[#8F8CB8]">
                  Joined as <strong className="text-white">{myReg.ign}</strong> (UID: {myReg.uid}). Room ID &amp;
                  Password will appear right here as soon as released before match start.
                </p>
              )
            ) : (
              <p className="text-xs text-[#8F8CB8]">
                Tap JOIN NOW to reserve your slot and immediately unlock Room ID &amp; Password access.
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
            <div className="rounded-2xl bg-[#15123A] p-3 border border-[#EF4444]/25 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#EF4444]">
                <ShieldAlert className="h-3.5 w-3.5" /> Match Rules
              </div>
              <ul className="space-y-1 text-[11px] text-[#E2E0F5] list-disc pl-4">
                {MANDATORY_FAIR_PLAY_RULES.map((rule) => (
                  <li key={rule}>{rule}</li>
                ))}
                {tournament.rules && <li>{tournament.rules}</li>}
              </ul>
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
                  <div
                    key={p.id}
                    className="flex items-center justify-between text-xs rounded-lg bg-[#0D0B24]/60 px-2.5 py-1.5"
                  >
                    <span className="font-semibold text-white">
                      #{p.position && p.position > 0 ? p.position : idx + 1} {p.ign}
                    </span>
                    <span className="font-numbers text-[11px] text-[#8F8CB8]">
                      UID {p.uid}
                      {p.prizeWon > 0 ? ` • ${formatCoins(p.prizeWon)}` : ""}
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

          {/* JOIN NOW Confirmation Modal Flow */}
          {!myReg && tournament.status === "UPCOMING" && !isFull && (
            confirmOpen ? (
              <div className="rounded-2xl border border-[#7C83FF]/50 bg-[#241F57] p-4 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-extrabold text-white">
                    Are you sure? Confirm Entry ({formatCoins(tournament.entryFee)})
                  </span>
                  <span className="font-numbers font-bold text-[#FFC933]">
                    -{formatCoins(tournament.entryFee)}
                  </span>
                </div>
                <div className="text-[11px] text-[#8F8CB8]">
                  Available Wallet: <strong className="text-white">{formatCoins(totalCoins)}</strong>
                </div>
                <input
                  value={ign}
                  onChange={(e) => setIgn(e.target.value)}
                  placeholder="Free Fire In-Game Name (IGN)"
                  className="w-full rounded-xl border border-white/10 bg-[#0D0B24] px-3 py-2.5 text-sm text-white outline-none focus:border-[#7C83FF]"
                />
                <input
                  value={ffUid}
                  onChange={(e) => setFfUid(e.target.value)}
                  placeholder="Free Fire Numeric UID"
                  className="w-full rounded-xl border border-white/10 bg-[#0D0B24] px-3 py-2.5 text-sm text-white outline-none focus:border-[#7C83FF]"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmOpen(false)}
                    className="touch-target flex-1 rounded-xl bg-[#15123A] py-2.5 text-xs font-bold text-[#8F8CB8]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={busy || ign.trim().length < 2 || ffUid.trim().length < 5}
                    onClick={handleConfirmJoin}
                    className="touch-target flex-1 rounded-xl bg-gradient-to-r from-[#22C55E] to-[#16A34A] py-2.5 font-display text-xs font-extrabold text-white disabled:opacity-40"
                  >
                    {busy ? "Joining..." : "Confirm & Join"}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmOpen(true)}
                className="touch-target w-full rounded-2xl bg-gradient-to-r from-[#7C83FF] to-[#A855F7] py-3 font-display text-sm font-extrabold text-white shadow-[0_10px_26px_rgba(124,131,255,0.35)] gaming-glow-btn"
              >
                JOIN NOW ({tournament.entryFee === 0 ? "FREE" : formatCoins(tournament.entryFee)})
              </button>
            )
          )}
        </div>
      </Modal>

      {/* Result Declaration Popup */}
      <Modal
        open={declareModalOpen}
        onClose={() => setDeclareModalOpen(false)}
        title="Result Declaration"
        subtitle="Did you WIN or LOSE?"
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <div className="rounded-xl border border-[#EF4444]/35 bg-[#EF4444]/10 p-3 text-xs text-red-200">
            Warning: Galat result dene par 3 baar me account ban ho jayega. WIN choose karne par match result screenshot upload karna compulsory hai.
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setClaimChoice("WIN")}
              className={`touch-target flex flex-col items-center justify-center gap-1.5 rounded-2xl border p-4 font-display text-xs font-black transition ${
                claimChoice === "WIN"
                  ? "border-[#22C55E] bg-[#22C55E]/20 text-[#22C55E]"
                  : "border-white/10 bg-[#15123A] text-white"
              }`}
            >
              <CheckCircle2 className="h-6 w-6" />
              <span>WIN (Won Match)</span>
            </button>
            <button
              type="button"
              onClick={() => setClaimChoice("LOSS")}
              className={`touch-target flex flex-col items-center justify-center gap-1.5 rounded-2xl border p-4 font-display text-xs font-black transition ${
                claimChoice === "LOSS"
                  ? "border-[#EF4444] bg-[#EF4444]/20 text-[#EF4444]"
                  : "border-white/10 bg-[#15123A] text-white"
              }`}
            >
              <XCircle className="h-6 w-6" />
              <span>LOSS (Did Not Win)</span>
            </button>
          </div>

          {claimChoice === "WIN" && (
            <div className="space-y-2.5 rounded-2xl border border-[#7C83FF]/30 bg-[#15123A] p-3.5">
              <div className="text-xs font-bold text-white">
                Upload Result Screenshot (Compulsory)
              </div>
              <label className="touch-target flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#7C83FF]/60 bg-[#0D0B24] px-4 py-3 text-xs font-bold text-[#7C83FF]">
                <Upload className="h-4 w-4" />
                <span>{screenshotB64 ? "Change Screenshot" : "Choose Match Screenshot"}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleScreenshotSelect}
                  className="hidden"
                />
              </label>
              {screenshotB64 && (
                <img
                  src={screenshotB64}
                  alt="Match result proof"
                  className="max-h-40 w-full rounded-xl object-contain border border-white/10 bg-black/40"
                />
              )}
            </div>
          )}

          <button
            type="button"
            disabled={
              submittingResult ||
              !claimChoice ||
              (claimChoice === "WIN" && screenshotB64.length < 30)
            }
            onClick={handleSubmitResult}
            className="touch-target w-full rounded-2xl bg-gradient-to-r from-[#22C55E] to-[#16A34A] py-3 font-display text-xs font-black text-white disabled:opacity-40"
          >
            {submittingResult ? "Submitting..." : "Submit Result Declaration"}
          </button>
        </div>
      </Modal>
    </>
  );
}
