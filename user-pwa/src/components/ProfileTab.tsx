import { useState } from "react";
import { signOut } from "firebase/auth";
import {
  AlertTriangle,
  Award,
  Camera,
  Copy,
  Download,
  Gift,
  Lock,
  LogOut,
  Mail,
  Save,
  Share2,
  ShieldCheck,
  Smartphone,
  Trophy
} from "lucide-react";
import { auth } from "../firebase";
import { PlatformConfig, ReferralRecord, UserProfile, formatInr, getUserLevel } from "../types";
import {
  resendVerificationEmail,
  savePresetAvatar,
  updateGamingProfile,
  uploadAndSaveAvatar
} from "../services/playerFirestore";
import { AvatarDisplay } from "./ui/AvatarDisplay";
import { AvatarPickerModal } from "./ui/AvatarPickerModal";

interface ProfileTabProps {
  profile: UserProfile;
  referrals: ReferralRecord[];
  platformConfig?: PlatformConfig | null;
  isAdmin?: boolean;
  onOpenAdmin?: () => void;
  notify: (msg: string, isError?: boolean) => void;
}

export function ProfileTab({
  profile,
  referrals,
  platformConfig = null,
  isAdmin = false,
  onOpenAdmin,
  notify
}: ProfileTabProps) {
  const [name, setName] = useState(profile.name || "");
  const [phone, setPhone] = useState(profile.phone || "");
  const [ffIgn, setFfIgn] = useState(profile.ffIgn || "");
  const [ffUid, setFfUid] = useState(profile.ffUid || "");
  const [busy, setBusy] = useState(false);
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);
  const emailVerified = Boolean(auth.currentUser?.emailVerified);

  const isLocked = Boolean(profile.profileLocked);
  const wrongClaims = profile.wrongClaims || 0;
  const levelInfo = getUserLevel(profile.xp || 0);
  const inviteUrl = `${window.location.origin}/?ref=${profile.referralCode}`;
  const earnedInr = referrals
    .filter((r) => r.status === "REWARDED")
    .reduce((sum, r) => sum + (r.rewardAmountInr || 0), 0);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await updateGamingProfile({
        name: isLocked ? profile.name : name,
        phone,
        ffIgn: isLocked ? profile.ffIgn || "" : ffIgn,
        ffUid: isLocked ? profile.ffUid || "" : ffUid,
        profileLocked: isLocked,
        publicId: profile.publicId,
        avatarUrl: profile.avatarUrl,
        xp: profile.xp || 0,
        matchesPlayed: profile.matchesPlayed || 0,
        matchesWon: profile.matchesWon || 0,
        totalKills: profile.totalKills || 0,
        coinsWon: profile.coinsWon || 0
      });
      notify(
        isLocked
          ? "Mobile number updated."
          : ffIgn.trim().length >= 2 && ffUid.trim().length >= 5
            ? "Profile saved & Gaming Identity locked!"
            : "Player profile saved!"
      );
    } catch (err) {
      notify((err as Error).message, true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Player Avatar, ARN ID & Stats Card */}
      <div className="gaming-card p-4 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative shrink-0">
              <AvatarDisplay
                name={profile.name}
                avatarUrl={profile.avatarUrl}
                sizeClass="h-16 w-16"
                textSizeClass="text-xl"
                roundedClass="rounded-2xl"
                className="border-2 border-[#7C83FF]/70 shadow-lg"
              />
              {!isLocked && (
                <button
                  type="button"
                  onClick={() => setAvatarModalOpen(true)}
                  aria-label="Edit Photo"
                  className="absolute -bottom-1.5 -right-1.5 h-7 w-7 rounded-lg bg-[#FFC933] text-[#0D0B24] border-2 border-[#1B1744] flex items-center justify-center shadow"
                >
                  <Camera className="h-3.5 w-3.5" />
                </button>
              )}
              {isLocked && (
                <span
                  title="Gaming Identity Locked"
                  className="absolute -bottom-1.5 -right-1.5 h-7 w-7 rounded-lg bg-[#15123A] text-[#FFC933] border-2 border-[#FFC933]/60 flex items-center justify-center shadow"
                >
                  <Lock className="h-3.5 w-3.5" />
                </span>
              )}
            </div>
            <div className="min-w-0">
              <div className="font-display text-base font-extrabold text-white truncate">
                {profile.name}
              </div>
              <div className="text-xs text-[#8F8CB8] truncate">{profile.email}</div>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                {profile.publicId && (
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(profile.publicId || "");
                      notify(`Copied User ID: ${profile.publicId}`);
                    }}
                    className="inline-flex items-center gap-1 rounded-md bg-[#FFC933]/15 border border-[#FFC933]/40 px-2 py-0.5 font-numbers text-[11px] font-bold text-[#FFC933]"
                  >
                    ID: {profile.publicId} <Copy className="h-3 w-3" />
                  </button>
                )}
                {profile.ffIgn && (
                  <span className="rounded-md bg-[#241F57] px-2 py-0.5 text-[10px] font-bold text-[#7C83FF]">
                    IGN: {profile.ffIgn}
                  </span>
                )}
                {wrongClaims > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-[#EF4444]/15 border border-[#EF4444]/40 px-2 py-0.5 text-[10px] font-bold text-[#EF4444]">
                    <AlertTriangle className="h-3 w-3" /> Fair-Play Strikes: {wrongClaims}/3
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => signOut(auth)}
            className="touch-target inline-flex items-center gap-1.5 rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-3 py-2 text-xs font-bold text-[#EF4444] shrink-0"
          >
            <LogOut className="h-3.5 w-3.5" /> Logout
          </button>
        </div>

        {auth.currentUser && !emailVerified && (
          <div className="rounded-xl border border-[#7C83FF]/40 bg-[#7C83FF]/10 px-3 py-2.5 text-xs text-white flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Mail className="h-4 w-4 text-[#7C83FF] shrink-0" />
              <span className="text-[11px] text-[#E2E0FF]">
                Email not verified yet. Check your Inbox/Spam or resend the link.
              </span>
            </div>
            <button
              type="button"
              disabled={verifyBusy}
              onClick={async () => {
                setVerifyBusy(true);
                try {
                  await resendVerificationEmail();
                  notify("Verification email sent! Check your Inbox and Spam folder.");
                } catch (err) {
                  notify((err as Error).message, true);
                } finally {
                  setVerifyBusy(false);
                }
              }}
              className="rounded-lg bg-[#7C83FF] px-3 py-1.5 text-[11px] font-bold text-white shrink-0 disabled:opacity-50"
            >
              {verifyBusy ? "Sending..." : "Resend Email"}
            </button>
          </div>
        )}

        {isLocked ? (
          <div className="rounded-xl border border-[#FFC933]/40 bg-[#FFC933]/10 px-3 py-2.5 text-xs text-[#FFC933] flex items-center gap-2">
            <Lock className="h-4 w-4 shrink-0" />
            <span>
              Gaming Identity Locked (Name, Avatar, FF IGN &amp; UID). Contact{" "}
              <strong>Arenora Support</strong> to request an unlock or update.
            </span>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setAvatarModalOpen(true)}
            className="w-full py-2 rounded-xl border border-[#7C83FF]/35 bg-[#241F57]/70 hover:bg-[#241F57] text-xs font-bold text-white flex items-center justify-center gap-2 transition"
          >
            <Camera className="h-3.5 w-3.5 text-[#FFC933]" /> Edit Photo (16 Presets or Gallery Upload)
          </button>
        )}

        {/* XP / Level Bar */}
        <div className="rounded-2xl bg-[#15123A] p-3 border border-white/[0.06] space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-display font-bold text-[#FFC933]">
              <Award className="h-4 w-4" /> Level {levelInfo.level}
            </span>
            <span className="font-numbers text-[11px] text-[#8F8CB8]">
              {levelInfo.currentXp}/{levelInfo.nextLevelXp} XP
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-[#0D0B24] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#7C83FF] via-[#A855F7] to-[#FFC933] transition-all"
              style={{ width: `${levelInfo.progressPct}%` }}
            />
          </div>
        </div>

        {/* Player Stats */}
        <div className="grid grid-cols-4 gap-2">
          <div className="rounded-2xl bg-[#15123A] p-2.5 text-center border border-white/[0.06]">
            <div className="text-[10px] uppercase text-[#8F8CB8]">Played</div>
            <div className="mt-0.5 font-numbers text-base font-black text-white">
              {profile.matchesPlayed || 0}
            </div>
          </div>
          <div className="rounded-2xl bg-[#15123A] p-2.5 text-center border border-white/[0.06]">
            <div className="text-[10px] uppercase text-[#8F8CB8]">Won</div>
            <div className="mt-0.5 font-numbers text-base font-black text-[#22C55E]">
              {profile.matchesWon || 0}
            </div>
          </div>
          <div className="rounded-2xl bg-[#15123A] p-2.5 text-center border border-white/[0.06]">
            <div className="text-[10px] uppercase text-[#8F8CB8]">Kills</div>
            <div className="mt-0.5 font-numbers text-base font-black text-[#7C83FF]">
              {profile.totalKills || 0}
            </div>
          </div>
          <div className="rounded-2xl bg-[#15123A] p-2.5 text-center border border-white/[0.06]">
            <div className="text-[10px] uppercase text-[#8F8CB8]">Won INR</div>
            <div className="mt-0.5 font-numbers text-base font-black text-[#FFC933] truncate">
              {formatInr(profile.coinsWon || 0)}
            </div>
          </div>
        </div>
      </div>

      {isAdmin && onOpenAdmin && (
        <button
          type="button"
          onClick={onOpenAdmin}
          className="touch-target flex w-full items-center justify-center gap-2 rounded-2xl border border-[#FFC933]/40 bg-[#FFC933]/15 py-3 font-display text-xs font-extrabold text-[#FFC933]"
        >
          <ShieldCheck className="h-4 w-4" /> Launch Admin Console (/admin)
        </button>
      )}

      {/* Refer & Earn INR */}
      <div className="gaming-card p-4 space-y-3 border-[#7C83FF]/30">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-display text-sm font-bold text-white">
            <Gift className="h-4 w-4 text-[#A855F7]" />
            <span>Refer &amp; Earn Real INR</span>
          </div>
          <span className="inline-flex items-center gap-1 font-numbers text-xs font-bold text-[#FFC933]">
            <Trophy className="h-3.5 w-3.5" /> {formatInr(earnedInr)} Earned
          </span>
        </div>

        <div className="flex items-center justify-between rounded-xl bg-[#15123A] px-3.5 py-2.5 border border-white/[0.06]">
          <div>
            <div className="text-[10px] text-[#8F8CB8]">Invite Code</div>
            <div className="font-numbers text-base font-black text-[#FFC933]">
              {profile.referralCode}
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(profile.referralCode);
                notify("Referral code copied!");
              }}
              className="rounded-xl bg-[#241F57] px-3 py-2 text-xs font-bold text-white inline-flex items-center gap-1"
            >
              <Copy className="h-3.5 w-3.5" /> Copy
            </button>
            <button
              type="button"
              onClick={() => {
                if (navigator.share) {
                  navigator
                    .share({
                      title: "Join Arenora Bet",
                      text: `Use my invite code ${profile.referralCode} on Arenora Bet & earn INR rewards!`,
                      url: inviteUrl
                    })
                    .catch(() => {});
                } else {
                  navigator.clipboard?.writeText(inviteUrl);
                  notify("Invite link copied!");
                }
              }}
              className="rounded-xl bg-[#7C83FF] px-3 py-2 text-xs font-bold text-white inline-flex items-center gap-1"
            >
              <Share2 className="h-3.5 w-3.5" /> Share
            </button>
          </div>
        </div>

        {referrals.length > 0 && (
          <div className="space-y-1.5 pt-1">
            {referrals.map((r) => (
              <div key={r.id} className="flex items-center justify-between text-xs text-[#8F8CB8]">
                <span>{r.referredNameMasked}</span>
                <span className="font-bold text-[#22C55E]">
                  {r.status} {r.rewardAmountInr > 0 ? `(+${formatInr(r.rewardAmountInr)})` : ""}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Edit Gaming Profile */}
      <form onSubmit={handleSave} className="gaming-card p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="font-display text-sm font-bold text-white">Edit Gaming Profile</div>
          {isLocked && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FFC933]/15 border border-[#FFC933]/40 px-2.5 py-0.5 text-[10px] font-bold text-[#FFC933]">
              <Lock className="h-3 w-3" /> Locked
            </span>
          )}
        </div>

        {!isLocked && (
          <p className="text-[11px] text-[#8F8CB8]">
            Note: Saving your Free Fire IGN &amp; UID locks your Display Name, Avatar &amp; Game ID to prevent fair-play abuse.
          </p>
        )}

        <div className="grid gap-2.5 sm:grid-cols-2">
          <label className="block text-xs text-[#8F8CB8]">
            Display Name
            <input
              value={name}
              disabled={isLocked}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-white/10 bg-[#15123A] px-3 py-2.5 text-sm text-white outline-none focus:border-[#7C83FF] disabled:opacity-55 disabled:cursor-not-allowed"
            />
          </label>
          <label className="block text-xs text-[#8F8CB8]">
            Mobile Number
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="mt-1 w-full rounded-xl border border-white/10 bg-[#15123A] px-3 py-2.5 text-sm text-white outline-none focus:border-[#7C83FF]"
            />
          </label>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2">
          <label className="block text-xs text-[#8F8CB8]">
            Free Fire IGN
            <input
              value={ffIgn}
              disabled={isLocked}
              onChange={(e) => setFfIgn(e.target.value)}
              placeholder="e.g. ARENORA_PRO"
              className="mt-1 w-full rounded-xl border border-white/10 bg-[#15123A] px-3 py-2.5 text-sm text-white outline-none focus:border-[#7C83FF] disabled:opacity-55 disabled:cursor-not-allowed"
            />
          </label>
          <label className="block text-xs text-[#8F8CB8]">
            Free Fire UID
            <input
              value={ffUid}
              disabled={isLocked}
              onChange={(e) => setFfUid(e.target.value)}
              placeholder="Numeric UID"
              className="mt-1 w-full rounded-xl border border-white/10 bg-[#15123A] px-3 py-2.5 text-sm text-white outline-none focus:border-[#7C83FF] disabled:opacity-55 disabled:cursor-not-allowed"
            />
          </label>
        </div>

        <button
          type="submit"
          disabled={busy}
          className="touch-target flex w-full items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-[#7C83FF] to-[#A855F7] py-3 font-display text-xs font-extrabold text-white disabled:opacity-40 gaming-glow-btn"
        >
          <Save className="h-4 w-4" /> {isLocked ? "Save Mobile Number" : "Save Profile"}
        </button>
      </form>

      {/* Download App (Android APK & iOS Install Guide) */}
      <div className="gaming-card p-4 space-y-3 border-[#7C83FF]/30">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-display text-sm font-bold text-white">
            <Smartphone className="h-4 w-4 text-[#FFC933]" />
            <span>Download Arenora App</span>
          </div>
          {platformConfig?.apkVersion && (
            <span className="rounded-full bg-[#22C55E]/15 border border-[#22C55E]/40 px-2.5 py-0.5 font-numbers text-[10px] font-bold text-[#22C55E]">
              v{platformConfig.apkVersion}
            </span>
          )}
        </div>

        {platformConfig?.apkReleaseNotes && (
          <p className="text-xs text-[#8F8CB8]">{platformConfig.apkReleaseNotes}</p>
        )}

        {platformConfig?.apkUrl ? (
          <a
            href={platformConfig.apkUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="touch-target flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#FFC933] to-[#F59E0B] py-3 font-display text-xs font-black text-[#0D0B24] shadow-lg"
          >
            <Download className="h-4 w-4" /> Download Android APK {platformConfig.apkVersion ? `(v${platformConfig.apkVersion})` : ""}
          </a>
        ) : (
          <div className="rounded-xl border border-white/10 bg-[#15123A] px-3.5 py-2.5 text-xs text-[#8F8CB8]">
            Direct Android APK link will appear here as soon as published in Admin Settings.
          </div>
        )}

        <div className="grid gap-2 sm:grid-cols-2 text-[11px] text-[#8F8CB8]">
          <div className="rounded-xl bg-[#15123A] p-3 border border-white/[0.06] space-y-1">
            <div className="font-bold text-white">Android APK Install Steps</div>
            <p>1. Tap Download Android APK above.</p>
            <p>2. Open the downloaded file &amp; allow &ldquo;Install from Unknown Sources&rdquo; in Settings.</p>
            <p>3. Tap Install and launch Arenora Bet.</p>
          </div>
          <div className="rounded-xl bg-[#15123A] p-3 border border-white/[0.06] space-y-1">
            <div className="font-bold text-white">iPhone / iPad (iOS Safari)</div>
            <p>1. Open Arenora Bet in Safari browser.</p>
            <p>2. Tap the Share icon at the bottom bar.</p>
            <p>3. Select &ldquo;Add to Home Screen&rdquo; for full-screen app mode.</p>
          </div>
        </div>
      </div>

      <AvatarPickerModal
        open={avatarModalOpen}
        currentAvatarUrl={profile.avatarUrl}
        userName={profile.name}
        onClose={() => setAvatarModalOpen(false)}
        onSavePreset={async (presetUrl) => {
          await savePresetAvatar(presetUrl, profile);
          notify("Avatar updated!");
        }}
        onSaveUploadedFile={async (blob, dataUrl) => {
          await uploadAndSaveAvatar(blob, dataUrl, profile);
          notify("Profile photo uploaded!");
        }}
      />
    </div>
  );
}
