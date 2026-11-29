import { useEffect, useState } from "react";
import { ReferralRecord, ReferralSettings, formatInr, formatTs } from "../types";
import { processReferralPayout, saveReferralSettings } from "../services/adminFirestore";

interface Props {
  settings: ReferralSettings | null;
  referrals: ReferralRecord[];
  notify: (msg: string, isError?: boolean) => void;
}

export function ReferralsTab({ settings, referrals, notify }: Props) {
  const [form, setForm] = useState<ReferralSettings>({
    enabled: true,
    qualifyingAction: "FIRST_APPROVED_DEPOSIT",
    minQualifyingAmount: 50,
    rewardWalletBucket: "BONUS",
    tier1Max: 5,
    tier1RewardInr: 50,
    tier2Max: 15,
    tier2RewardInr: 75,
    tier3RewardInr: 100,
    commissionPercent: 0,
    maxRewardsPerUser: 50,
    wageringRuleNote: "Bonus Cash can be used up to 15% per paid tournament or game entry."
  });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (settings) setForm(settings);
  }, [settings]);

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-emerald-500/35 bg-slatecard p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-white">Real INR Referral Program Settings</h2>
          <input
            type="checkbox"
            checked={form.enabled}
            onChange={(e) => setForm({ ...form, enabled: e.target.checked })}
            className="h-5 w-5 accent-emerald-500"
          />
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <select
            value={form.qualifyingAction}
            onChange={(e) => setForm({ ...form, qualifyingAction: e.target.value as ReferralSettings["qualifyingAction"] })}
            className="rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-xs text-white"
          >
            <option value="FIRST_APPROVED_DEPOSIT">1st Approved Deposit</option>
            <option value="FIRST_PAID_TOURNAMENT">1st Paid Match</option>
          </select>
          <select
            value={form.rewardWalletBucket}
            onChange={(e) => setForm({ ...form, rewardWalletBucket: e.target.value as "BONUS" | "WINNING" })}
            className="rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-xs text-white"
          >
            <option value="BONUS">Bonus Wallet</option>
            <option value="WINNING">Winning Wallet</option>
          </select>
          <input type="number" value={form.minQualifyingAmount} onChange={(e) => setForm({ ...form, minQualifyingAmount: Number(e.target.value) })} placeholder="Min Qualify INR" className="rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-xs text-white" />
          <input type="number" value={form.tier1RewardInr} onChange={(e) => setForm({ ...form, tier1RewardInr: Number(e.target.value) })} placeholder="Tier 1 INR" className="rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-xs text-white" />
          <input type="number" value={form.tier2RewardInr} onChange={(e) => setForm({ ...form, tier2RewardInr: Number(e.target.value) })} placeholder="Tier 2 INR" className="rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-xs text-white" />
          <input type="number" value={form.tier3RewardInr} onChange={(e) => setForm({ ...form, tier3RewardInr: Number(e.target.value) })} placeholder="Tier 3 INR" className="rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-xs text-white" />
        </div>
        <button
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await saveReferralSettings(form);
              notify("Referral settings saved.");
            } catch (err) {
              notify((err as Error).message, true);
            } finally {
              setBusy(false);
            }
          }}
          className="w-full rounded-xl bg-emerald-500 py-2.5 text-sm font-bold text-slate-950"
        >
          Save Referral Settings
        </button>
      </div>

      <div className="space-y-2.5">
        <h3 className="text-base font-bold text-white">Referrals Queue ({referrals.length})</h3>
        {referrals.map((r) => (
          <div key={r.id} className="rounded-2xl border border-slate-800 bg-slatecard p-4 space-y-2">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-semibold text-white">
                  {r.referrerId.slice(0, 8)} &rarr; {r.referredNameMasked}
                </div>
                <div className="text-xs text-slate-400">
                  Code: {r.referralCodeUsed} &bull; {formatTs(r.createdAt)} &bull; {formatInr(r.rewardAmountInr)}
                </div>
              </div>
              <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-xs font-bold text-amber-300">{r.status}</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {["PENDING", "VERIFIED", "QUALIFIED"].includes(r.status) && (
                <>
                  <button
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await processReferralPayout(r.id, "CREDIT", "Approved via Admin PWA");
                        notify("Referral rewarded.");
                      } catch (err) {
                        notify((err as Error).message, true);
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="rounded-xl bg-emerald-500 py-2 text-xs font-bold text-slate-950"
                  >
                    Credit Reward
                  </button>
                  <button
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await processReferralPayout(r.id, "REJECT", "Rejected via Admin PWA");
                        notify("Referral rejected.");
                      } catch (err) {
                        notify((err as Error).message, true);
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="rounded-xl bg-red-500/20 py-2 text-xs font-bold text-red-300 border border-red-500/40"
                  >
                    Reject
                  </button>
                </>
              )}
              {r.status === "REWARDED" && (
                <button
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await processReferralPayout(r.id, "REVOKE", "Reversed via Admin PWA");
                      notify("Referral revoked.");
                    } catch (err) {
                      notify((err as Error).message, true);
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="col-span-2 rounded-xl bg-red-500/20 py-2 text-xs font-bold text-red-300 border border-red-500/40"
                >
                  Revoke Reward ({formatInr(r.rewardAmountInr)})
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
