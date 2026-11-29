import { useState } from "react";
import { Gift, Plus, Tag, Trash2 } from "lucide-react";
import { PromoCode, UserProfile, formatInr } from "../types";
import {
  adminGrantBonus,
  createPromoCode,
  deletePromoCode,
  togglePromoCode
} from "../services/adminFirestore";

interface Props {
  promoCodes: PromoCode[];
  users: UserProfile[];
  notify: (msg: string, isError?: boolean) => void;
}

export function PromoBonusTab({ promoCodes, users, notify }: Props) {
  const [busy, setBusy] = useState(false);

  // Promo code creator
  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");
  const [bonusType, setBonusType] = useState<"PERCENT" | "FLAT">("PERCENT");
  const [bonusValue, setBonusValue] = useState("20");
  const [minDeposit, setMinDeposit] = useState("100");
  const [maxBonus, setMaxBonus] = useState("500");
  const [maxUses, setMaxUses] = useState("100");

  // Direct bonus grant
  const [targetUid, setTargetUid] = useState(users[0]?.userId || users[0]?.id || "");
  const [bonusAmt, setBonusAmt] = useState("100");
  const [bonusReason, setBonusReason] = useState("Special Admin Bonus Cash");

  async function handleCreatePromo(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await createPromoCode({
        code,
        description,
        bonusType,
        bonusValue: Number(bonusValue) || 10,
        minDeposit: Number(minDeposit) || 0,
        maxBonus: Number(maxBonus) || 0,
        maxUses: Number(maxUses) || 50
      });
      setCode("");
      setDescription("");
      notify("Deposit promo code created!");
    } catch (err) {
      notify((err as Error).message, true);
    } finally {
      setBusy(false);
    }
  }

  async function handleGrantBonus(e: React.FormEvent) {
    e.preventDefault();
    if (!targetUid) return;
    setBusy(true);
    try {
      await adminGrantBonus(targetUid, Number(bonusAmt) || 0, bonusReason);
      notify("Bonus cash credited directly to player's Bonus Wallet.");
    } catch (err) {
      notify((err as Error).message, true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Direct Bonus Cash Grant */}
      <form onSubmit={handleGrantBonus} className="rounded-2xl border border-emerald-500/35 bg-slatecard p-4 space-y-3">
        <div className="flex items-center gap-2 font-bold text-emerald-300">
          <Gift className="h-5 w-5" />
          <span>Send Direct Bonus Cash to Player</span>
        </div>
        <div className="grid gap-2.5 sm:grid-cols-3">
          <select
            value={targetUid}
            onChange={(e) => setTargetUid(e.target.value)}
            className="sm:col-span-2 rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white"
          >
            <option value="">Select Player...</option>
            {users.map((u) => {
              const uid = u.userId || u.id;
              return (
                <option key={uid} value={uid}>
                  {u.name} ({u.email}) &bull; Bon: {formatInr(u.bonusBalance)}
                </option>
              );
            })}
          </select>
          <input
            type="number"
            value={bonusAmt}
            onChange={(e) => setBonusAmt(e.target.value)}
            placeholder="Bonus INR"
            className="rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white"
          />
        </div>
        <input
          value={bonusReason}
          onChange={(e) => setBonusReason(e.target.value)}
          placeholder="Bonus Reason (shown in player wallet passbook)"
          className="w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white"
        />
        <button
          disabled={busy || !targetUid || Number(bonusAmt) <= 0}
          className="w-full rounded-xl bg-emerald-500 py-2.5 text-sm font-bold text-slate-950 disabled:opacity-40"
        >
          Credit Direct Bonus Cash
        </button>
      </form>

      {/* Deposit Promo Code Creator */}
      <form onSubmit={handleCreatePromo} className="rounded-2xl border border-amber-500/35 bg-slatecard p-4 space-y-3">
        <div className="flex items-center gap-2 font-bold text-amber-300">
          <Tag className="h-5 w-5" />
          <span>Create Extra Deposit Promo Code</span>
        </div>
        <div className="grid gap-2.5 sm:grid-cols-3">
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="Code (e.g. ARENORA20)"
            className="rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm font-bold uppercase text-white"
          />
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Offer summary (e.g. 20% Extra Deposit Bonus)"
            className="sm:col-span-2 rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white"
          />
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          <select
            value={bonusType}
            onChange={(e) => setBonusType(e.target.value as "PERCENT" | "FLAT")}
            className="rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white"
          >
            <option value="PERCENT">Percent (%)</option>
            <option value="FLAT">Flat INR (₹)</option>
          </select>
          <input type="number" value={bonusValue} onChange={(e) => setBonusValue(e.target.value)} placeholder="Value" className="rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white" />
          <input type="number" value={minDeposit} onChange={(e) => setMinDeposit(e.target.value)} placeholder="Min Dep ₹" className="rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white" />
          <input type="number" value={maxBonus} onChange={(e) => setMaxBonus(e.target.value)} placeholder="Max Bonus ₹" className="rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white" />
          <input type="number" value={maxUses} onChange={(e) => setMaxUses(e.target.value)} placeholder="Max Uses" className="rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white col-span-2 sm:col-span-1" />
        </div>
        <button
          disabled={busy || code.trim().length < 2}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-amber-500 py-2.5 text-sm font-bold text-slate-950 disabled:opacity-40"
        >
          <Plus className="h-4 w-4" /> Create Promo Code
        </button>
      </form>

      {/* Active Promo Codes */}
      <div className="space-y-2.5">
        <h3 className="text-sm font-semibold text-slate-300">Deposit Promo Codes ({promoCodes.length})</h3>
        {promoCodes.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-slatecard p-4 text-sm text-slate-400">
            No promo codes created yet.
          </div>
        ) : (
          promoCodes.map((p) => (
            <div key={p.code} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slatecard p-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded-lg bg-amber-500/20 px-2.5 py-0.5 text-sm font-extrabold text-amber-300 border border-amber-500/30">
                    {p.code}
                  </span>
                  <span className="text-xs font-semibold text-emerald-300">
                    {p.bonusType === "PERCENT" ? `${p.bonusValue}% (Up to ${formatInr(p.maxBonus)})` : `Flat ${formatInr(p.bonusValue)}`}
                  </span>
                </div>
                <div className="mt-1 text-xs text-slate-400">
                  {p.description} &bull; Min Dep {formatInr(p.minDeposit)} &bull; Used {p.usedCount}/{p.maxUses}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={async () => {
                    try {
                      await togglePromoCode(p.code, !p.active);
                      notify(`Promo ${p.code} ${!p.active ? "enabled" : "paused"}.`);
                    } catch (err) {
                      notify((err as Error).message, true);
                    }
                  }}
                  className={`rounded-full px-3 py-1 text-xs font-bold ${
                    p.active ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40" : "bg-slate-800 text-slate-400"
                  }`}
                >
                  {p.active ? "ACTIVE" : "PAUSED"}
                </button>
                <button
                  onClick={async () => {
                    try {
                      await deletePromoCode(p.code);
                      notify(`Promo ${p.code} deleted.`);
                    } catch (err) {
                      notify((err as Error).message, true);
                    }
                  }}
                  aria-label="Delete promo code"
                  className="rounded-lg border border-red-500/30 bg-red-500/10 p-1.5 text-red-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
