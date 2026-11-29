import { useState } from "react";
import { Copy, Gift, LogOut, Save, Share2, User as UserIcon } from "lucide-react";
import { signOut } from "firebase/auth";
import { auth } from "../firebase";
import { ReferralRecord, UserProfile, formatInr } from "../types";
import { savePayoutDetails } from "../services/playerFirestore";

interface Props {
  profile: UserProfile;
  referrals: ReferralRecord[];
  notify: (msg: string, isError?: boolean) => void;
}

export function ProfileTab({ profile, referrals, notify }: Props) {
  const [name, setName] = useState(profile.name || "");
  const [phone, setPhone] = useState(profile.phone || "");
  const [upiId, setUpiId] = useState(profile.savedUpiId || "");
  const [bankAcc, setBankAcc] = useState(profile.savedBankAccount || "");
  const [bankIfsc, setBankIfsc] = useState(profile.savedBankIfsc || "");
  const [busy, setBusy] = useState(false);

  const inviteUrl = `${window.location.origin}/?ref=${profile.referralCode}`;
  const earnedTotal = referrals
    .filter((r) => r.status === "REWARDED")
    .reduce((sum, r) => sum + (r.rewardAmountInr || 0), 0);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await savePayoutDetails({
        name,
        phone,
        savedUpiId: upiId,
        savedBankAccount: bankAcc,
        savedBankIfsc: bankIfsc
      });
      notify("Profile & payout details saved!");
    } catch (err) {
      notify((err as Error).message, true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Player Card */}
      <div className="rounded-2xl border border-slate-800 bg-slatecard p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-500/40 bg-obsidian-deep text-amber-400">
            <UserIcon className="h-6 w-6" />
          </div>
          <div>
            <div className="font-extrabold text-white">{profile.name}</div>
            <div className="text-xs text-slate-400">{profile.email}</div>
            <div className="text-[11px] text-emerald-300">{profile.phone}</div>
          </div>
        </div>
        <button
          onClick={() => signOut(auth)}
          className="inline-flex items-center gap-1 rounded-xl border border-red-500/35 bg-red-500/15 px-3 py-2 text-xs font-bold text-red-300"
        >
          <LogOut className="h-3.5 w-3.5" /> Sign Out
        </button>
      </div>

      {/* Real INR Refer & Earn */}
      <div className="rounded-2xl border border-emerald-500/35 bg-slatecard p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-emerald-300">
            <Gift className="h-5 w-5" />
            <span>Refer &amp; Earn Real INR</span>
          </div>
          <span className="text-xs font-extrabold text-white">Earned: {formatInr(earnedTotal)}</span>
        </div>
        <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-obsidian-deep px-3.5 py-2.5">
          <div>
            <div className="text-[11px] text-slate-400">Your Referral Code</div>
            <div className="font-mono text-base font-black text-amber-300">{profile.referralCode}</div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(profile.referralCode);
                notify("Referral code copied!");
              }}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-700 px-3 py-1.5 text-xs font-bold text-white"
            >
              <Copy className="h-3.5 w-3.5" /> Code
            </button>
            <button
              type="button"
              onClick={() => {
                if (navigator.share) {
                  navigator.share({
                    title: "Join Arenora Bet",
                    text: `Use my referral code ${profile.referralCode} to join Arenora Bet!`,
                    url: inviteUrl
                  }).catch(() => {});
                } else {
                  navigator.clipboard?.writeText(inviteUrl);
                  notify("Invite link copied!");
                }
              }}
              className="inline-flex items-center gap-1 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950"
            >
              <Share2 className="h-3.5 w-3.5" /> Invite
            </button>
          </div>
        </div>
        {referrals.length > 0 && (
          <div className="space-y-1.5 pt-1">
            {referrals.map((r) => (
              <div key={r.id} className="flex items-center justify-between text-xs text-slate-300">
                <span>{r.referredNameMasked}</span>
                <span className="font-bold text-emerald-300">
                  {r.status} {r.rewardAmountInr > 0 ? `(+${formatInr(r.rewardAmountInr)})` : ""}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Saved Profile & Payout Settings (No KYC!) */}
      <form onSubmit={handleSave} className="rounded-2xl border border-slate-800 bg-slatecard p-4 space-y-3">
        <div className="font-bold text-white text-sm">Profile &amp; Saved Payout Methods</div>
        <div className="grid gap-2.5 sm:grid-cols-2">
          <label className="block text-xs text-slate-400">
            Full Name
            <input value={name} onChange={(e) => setName(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white" />
          </label>
          <label className="block text-xs text-slate-400">
            Phone
            <input value={phone} onChange={(e) => setPhone(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white" />
          </label>
        </div>
        <label className="block text-xs text-slate-400">
          Saved UPI ID
          <input value={upiId} onChange={(e) => setUpiId(e.target.value)} placeholder="name@upi" className="mt-1 w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white" />
        </label>
        <div className="grid gap-2.5 sm:grid-cols-2">
          <label className="block text-xs text-slate-400">
            Bank Account Number
            <input value={bankAcc} onChange={(e) => setBankAcc(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white" />
          </label>
          <label className="block text-xs text-slate-400">
            IFSC Code
            <input value={bankIfsc} onChange={(e) => setBankIfsc(e.target.value.toUpperCase())} className="mt-1 w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white" />
          </label>
        </div>
        <button
          disabled={busy}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-amber-500 py-2.5 text-sm font-extrabold text-slate-950 disabled:opacity-40"
        >
          <Save className="h-4 w-4" /> Save Payout Details
        </button>
      </form>
    </div>
  );
}
