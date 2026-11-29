import { useState } from "react";
import { Check, Copy, History, Tag, Upload } from "lucide-react";
import {
  AppConfig,
  DepositRequest,
  PromoCode,
  UserProfile,
  WalletTransaction,
  WithdrawalRequest,
  formatInr,
  formatTs
} from "../types";
import {
  submitDeposit,
  submitWithdrawal,
  validatePromoCodeForDeposit
} from "../services/playerFirestore";

interface Props {
  initialMode: "DEPOSIT" | "WITHDRAW" | "PASSBOOK";
  profile: UserProfile;
  appConfig: AppConfig | null;
  promoCodes: PromoCode[];
  deposits: DepositRequest[];
  withdrawals: WithdrawalRequest[];
  transactions: WalletTransaction[];
  notify: (msg: string, isError?: boolean) => void;
}

export function WalletTab({
  initialMode,
  profile,
  appConfig,
  promoCodes,
  deposits,
  withdrawals,
  transactions,
  notify
}: Props) {
  const [tab, setTab] = useState<"DEPOSIT" | "WITHDRAW" | "PASSBOOK">(initialMode);
  const [busy, setBusy] = useState(false);

  // Deposit Form
  const [payMethod, setPayMethod] = useState<"UPI" | "CRYPTO">("UPI");
  const [depAmt, setDepAmt] = useState("500");
  const [utr, setUtr] = useState("");
  const [screenshotB64, setScreenshotB64] = useState("");
  const [promoInput, setPromoInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<{ code: string; bonus: number; desc: string } | null>(null);

  // Withdraw Form (Zero KYC!)
  const [wdMethod, setWdMethod] = useState<"UPI" | "BANK" | "CRYPTO">("UPI");
  const [wdAmt, setWdAmt] = useState("200");
  const [wdUpi, setWdUpi] = useState(profile.savedUpiId || "");
  const [wdAcc, setWdAcc] = useState(profile.savedBankAccount || "");
  const [wdIfsc, setWdIfsc] = useState(profile.savedBankIfsc || "");
  const [wdCryptoAddr, setWdCryptoAddr] = useState("");

  const activePromos = promoCodes.filter((p) => p.active && p.usedCount < p.maxUses);
  const grossWd = Math.max(0, Number(wdAmt) || 0);
  const tdsAmt = Math.round(grossWd * 0.3 * 100) / 100;
  const netWd = Math.round((grossWd - tdsAmt) * 100) / 100;
  const cryptoUsdt =
    appConfig?.cryptoInrRate && appConfig.cryptoInrRate > 0
      ? ((Number(depAmt) || 0) / appConfig.cryptoInrRate).toFixed(2)
      : "0.00";

  function handleScreenshot(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result || "");
      const pure = res.includes(",") ? res.split(",")[1] : res;
      if (pure.length > 280000) {
        notify("Receipt image too large (keep under ~200 KB).", true);
        return;
      }
      setScreenshotB64(pure);
      notify("Receipt image attached.");
    };
    reader.readAsDataURL(file);
  }

  async function applyPromo(codeStr: string) {
    try {
      const amt = Number(depAmt) || 0;
      const { promo, bonusAmount } = await validatePromoCodeForDeposit(codeStr, amt);
      setPromoInput(promo.code);
      setAppliedPromo({ code: promo.code, bonus: bonusAmount, desc: promo.description });
      notify(`Promo ${promo.code} applied! +${formatInr(bonusAmount)} extra Bonus Cash on approval.`);
    } catch (err) {
      setAppliedPromo(null);
      notify((err as Error).message, true);
    }
  }

  async function handleDepositSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const amt = Number(depAmt) || 0;
      await submitDeposit({
        userName: profile.name,
        amount: amt,
        paymentMethod: payMethod,
        cryptoNetwork: payMethod === "CRYPTO" ? appConfig?.cryptoNetwork || "USDT (TRC20)" : undefined,
        cryptoAmount: payMethod === "CRYPTO" ? `${cryptoUsdt} USDT` : undefined,
        utrNumber: utr,
        upiIdUsed:
          payMethod === "CRYPTO"
            ? appConfig?.cryptoWalletAddress || "Crypto Wallet"
            : appConfig?.activeUpiId || "admin@upi",
        screenshotBase64: screenshotB64 || undefined,
        promoCode: appliedPromo?.code,
        promoBonusAmount: appliedPromo?.bonus
      });
      setUtr("");
      setScreenshotB64("");
      setPromoInput("");
      setAppliedPromo(null);
      notify("Deposit request submitted! Balance will credit once verified.");
    } catch (err) {
      notify((err as Error).message, true);
    } finally {
      setBusy(false);
    }
  }

  async function handleWithdrawSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await submitWithdrawal({
        userName: profile.name,
        grossAmount: grossWd,
        payoutMethod: wdMethod,
        upiId: wdUpi,
        bankAccount: wdAcc,
        bankIfsc: wdIfsc,
        cryptoNetwork: appConfig?.cryptoNetwork || "USDT (TRC20)",
        cryptoAddress: wdCryptoAddr
      });
      notify("Withdrawal request submitted!");
    } catch (err) {
      notify((err as Error).message, true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-slate-800 bg-slatecard p-1">
        {(["DEPOSIT", "WITHDRAW", "PASSBOOK"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`rounded-xl py-2 text-xs font-bold transition ${
              tab === t ? "bg-amber-500 text-slate-950" : "text-slate-300"
            }`}
          >
            {t === "DEPOSIT" ? "Add Cash" : t === "WITHDRAW" ? "Withdraw" : "Passbook"}
          </button>
        ))}
      </div>

      {tab === "DEPOSIT" && (
        <form onSubmit={handleDepositSubmit} className="rounded-2xl border border-slate-800 bg-slatecard p-4 space-y-4">
          <div className="flex items-center justify-between">
            <div className="font-bold text-white text-sm">Manual Deposit (INR / Crypto)</div>
            {appConfig?.cryptoEnabled && (
              <div className="flex gap-1 rounded-xl border border-slate-800 bg-obsidian-deep p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setPayMethod("UPI")}
                  className={`rounded-lg px-2.5 py-1 font-bold ${
                    payMethod === "UPI" ? "bg-amber-500 text-slate-950" : "text-slate-400"
                  }`}
                >
                  UPI
                </button>
                <button
                  type="button"
                  onClick={() => setPayMethod("CRYPTO")}
                  className={`rounded-lg px-2.5 py-1 font-bold ${
                    payMethod === "CRYPTO" ? "bg-emerald-500 text-slate-950" : "text-slate-400"
                  }`}
                >
                  Crypto
                </button>
              </div>
            )}
          </div>

          {payMethod === "UPI" ? (
            <div className="rounded-2xl border border-amber-500/30 bg-obsidian-deep p-3.5 space-y-2.5">
              {appConfig?.upiQrImageBase64 && (
                <img
                  src={`data:image/jpeg;base64,${appConfig.upiQrImageBase64}`}
                  alt="Admin UPI QR"
                  className="mx-auto max-h-48 rounded-xl bg-white p-2"
                />
              )}
              <div className="flex items-center justify-between gap-2 text-xs">
                <div>
                  <div className="text-slate-400">Pay to UPI ID ({appConfig?.merchantName || "Arenora"})</div>
                  <div className="font-mono font-bold text-amber-300">{appConfig?.activeUpiId || "Loading..."}</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(appConfig?.activeUpiId || "");
                    notify("UPI ID copied!");
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-white"
                >
                  <Copy className="h-3.5 w-3.5" /> Copy
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-emerald-500/30 bg-obsidian-deep p-3.5 space-y-2 text-xs">
              <div className="text-emerald-300 font-bold">{appConfig?.cryptoNetwork || "USDT (TRC20)"}</div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-white break-all">{appConfig?.cryptoWalletAddress}</span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(appConfig?.cryptoWalletAddress || "");
                    notify("Wallet address copied!");
                  }}
                  className="shrink-0 rounded-lg border border-slate-700 px-2 py-1 text-white"
                >
                  Copy
                </button>
              </div>
              <div className="text-slate-400">
                Rate: 1 USDT = ₹{appConfig?.cryptoInrRate || 85} &bull; Send approx{" "}
                <strong className="text-emerald-300">{cryptoUsdt} USDT</strong>
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-1.5">
            {[100, 300, 500, 1000, 2000].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => {
                  setDepAmt(String(v));
                  setAppliedPromo(null);
                }}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
                  Number(depAmt) === v ? "bg-amber-500 text-slate-950" : "bg-obsidian-deep text-slate-300 border border-slate-800"
                }`}
              >
                ₹{v}
              </button>
            ))}
          </div>

          <input
            type="number"
            required
            value={depAmt}
            onChange={(e) => {
              setDepAmt(e.target.value);
              setAppliedPromo(null);
            }}
            placeholder="Deposit Amount INR"
            className="w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3.5 py-2.5 text-sm text-white"
          />

          {/* Promo Code Section */}
          <div className="rounded-xl border border-slate-800 bg-obsidian-deep p-3 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
              <Tag className="h-3.5 w-3.5" /> Extra Deposit Promo Code (Optional)
            </div>
            <div className="flex gap-2">
              <input
                value={promoInput}
                onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                placeholder="Enter promo code"
                className="flex-1 rounded-xl border border-slate-700 bg-slatecard px-3 py-2 text-xs font-bold uppercase text-white"
              />
              <button
                type="button"
                onClick={() => applyPromo(promoInput)}
                className="rounded-xl bg-sky-500 px-3.5 py-2 text-xs font-bold text-slate-950"
              >
                Apply
              </button>
            </div>
            {appliedPromo && (
              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                <Check className="h-3.5 w-3.5" />
                {appliedPromo.code} applied: +{formatInr(appliedPromo.bonus)} Bonus Cash on approval!
              </div>
            )}
            {activePromos.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {activePromos.map((p) => (
                  <button
                    key={p.code}
                    type="button"
                    onClick={() => applyPromo(p.code)}
                    className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-2 py-1 text-[10px] font-bold text-amber-300"
                  >
                    {p.code} ({p.bonusType === "PERCENT" ? `${p.bonusValue}%` : `₹${p.bonusValue}`})
                  </button>
                ))}
              </div>
            )}
          </div>

          <input
            required
            value={utr}
            onChange={(e) => setUtr(e.target.value)}
            placeholder={payMethod === "CRYPTO" ? "Enter Crypto TxHash (min 8 chars)" : "Enter 12-digit UPI UTR / Ref No"}
            className="w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3.5 py-2.5 text-sm text-white"
          />

          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-xs font-semibold text-slate-300">
            <Upload className="h-4 w-4 text-amber-400" />
            <span>{screenshotB64 ? "Screenshot Attached" : "Attach Payment Screenshot (Optional)"}</span>
            <input type="file" accept="image/*" onChange={handleScreenshot} className="hidden" />
          </label>

          <button
            disabled={busy || utr.trim().length < 8}
            className="w-full rounded-xl bg-emerald-500 py-3 text-sm font-extrabold text-slate-950 disabled:opacity-40"
          >
            Submit Deposit Request
          </button>
        </form>
      )}

      {tab === "WITHDRAW" && (
        <form onSubmit={handleWithdrawSubmit} className="rounded-2xl border border-slate-800 bg-slatecard p-4 space-y-3.5">
          <div className="flex items-center justify-between">
            <div className="font-bold text-white text-sm">Withdraw Winnings</div>
            <div className="text-xs font-bold text-emerald-300">
              Available: {formatInr(profile.winningBalance)}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {(["UPI", "BANK", ...(appConfig?.cryptoEnabled ? ["CRYPTO"] : [])] as ("UPI" | "BANK" | "CRYPTO")[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setWdMethod(m)}
                className={`rounded-xl py-2 text-xs font-bold border ${
                  wdMethod === m
                    ? "bg-amber-500 text-slate-950 border-amber-400"
                    : "bg-obsidian-deep text-slate-300 border-slate-800"
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <input
            type="number"
            required
            value={wdAmt}
            onChange={(e) => setWdAmt(e.target.value)}
            placeholder="Gross Withdrawal INR (min ₹100)"
            className="w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3.5 py-2.5 text-sm text-white"
          />

          <div className="rounded-xl border border-slate-800 bg-obsidian-deep p-3 text-xs space-y-1">
            <div className="flex justify-between text-slate-400">
              <span>Gross Amount</span>
              <span className="tabular-nums text-white">{formatInr(grossWd)}</span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>30% Gaming TDS</span>
              <span className="tabular-nums text-amber-300">-{formatInr(tdsAmt, true)}</span>
            </div>
            <div className="flex justify-between font-bold text-emerald-300 border-t border-slate-800 pt-1">
              <span>Net Payout</span>
              <span className="tabular-nums">{formatInr(netWd, true)}</span>
            </div>
          </div>

          {wdMethod === "UPI" && (
            <input
              required
              value={wdUpi}
              onChange={(e) => setWdUpi(e.target.value)}
              placeholder="Your UPI ID (e.g. name@okaxis)"
              className="w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3.5 py-2.5 text-sm text-white"
            />
          )}
          {wdMethod === "BANK" && (
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                required
                value={wdAcc}
                onChange={(e) => setWdAcc(e.target.value)}
                placeholder="Bank Account Number"
                className="rounded-xl border border-slate-700 bg-obsidian-deep px-3.5 py-2.5 text-sm text-white"
              />
              <input
                required
                value={wdIfsc}
                onChange={(e) => setWdIfsc(e.target.value.toUpperCase())}
                placeholder="IFSC Code"
                className="rounded-xl border border-slate-700 bg-obsidian-deep px-3.5 py-2.5 text-sm text-white"
              />
            </div>
          )}
          {wdMethod === "CRYPTO" && (
            <input
              required
              value={wdCryptoAddr}
              onChange={(e) => setWdCryptoAddr(e.target.value)}
              placeholder={`Your ${appConfig?.cryptoNetwork || "USDT"} Wallet Address`}
              className="w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3.5 py-2.5 text-sm text-white"
            />
          )}

          <button
            disabled={busy || grossWd < 100 || grossWd > (profile.winningBalance || 0)}
            className="w-full rounded-xl bg-emerald-500 py-3 text-sm font-extrabold text-slate-950 disabled:opacity-40"
          >
            Request Withdrawal ({formatInr(netWd, true)} Net)
          </button>
        </form>
      )}

      {tab === "PASSBOOK" && (
        <div className="space-y-4">
          {deposits.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase text-slate-400">Recent Deposits</div>
              {deposits.slice(0, 6).map((d) => (
                <div key={d.id} className="rounded-xl border border-slate-800 bg-slatecard p-3 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-bold text-white">
                      {formatInr(d.amount)} ({d.paymentMethod || "UPI"})
                    </div>
                    <div className="text-slate-400">
                      Ref: {d.utrNumber} {d.promoCode ? `• Promo ${d.promoCode}` : ""}
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-bold ${
                      d.status === "APPROVED"
                        ? "bg-emerald-500/20 text-emerald-300"
                        : d.status === "REJECTED"
                          ? "bg-red-500/20 text-red-300"
                          : "bg-amber-500/20 text-amber-300"
                    }`}
                  >
                    {d.status}
                  </span>
                </div>
              ))}
            </div>
          )}

          {withdrawals.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase text-slate-400">Recent Withdrawals</div>
              {withdrawals.slice(0, 6).map((w) => (
                <div key={w.id} className="rounded-xl border border-slate-800 bg-slatecard p-3 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-bold text-white">Net {formatInr(w.netPayoutAmount, true)} ({w.payoutMethod})</div>
                    <div className="text-slate-400">{w.payoutUtr ? `UTR: ${w.payoutUtr}` : formatTs(w.createdAt)}</div>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-bold ${
                      w.status === "APPROVED"
                        ? "bg-emerald-500/20 text-emerald-300"
                        : w.status === "REJECTED"
                          ? "bg-red-500/20 text-red-300"
                          : "bg-amber-500/20 text-amber-300"
                    }`}
                  >
                    {w.status}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase text-slate-400">
              <History className="h-3.5 w-3.5" /> Wallet Ledger ({transactions.length})
            </div>
            {transactions.slice(0, 25).map((tx) => {
              const isCredit = [
                "DEPOSIT",
                "PROMO_BONUS",
                "TOURNAMENT_WIN",
                "GAME_WIN",
                "REFERRAL_BONUS",
                "WITHDRAWAL_REFUND",
                "ADMIN_BONUS"
              ].includes(tx.type);
              return (
                <div key={tx.id} className="rounded-xl border border-slate-800 bg-slatecard p-3 flex items-center justify-between text-xs">
                  <div className="min-w-0 pr-2">
                    <div className="font-semibold text-white truncate">{tx.description}</div>
                    <div className="text-[11px] text-slate-400">{tx.type} &bull; {formatTs(tx.createdAt)}</div>
                  </div>
                  <div className={`shrink-0 font-bold tabular-nums ${isCredit ? "text-emerald-300" : "text-amber-300"}`}>
                    {isCredit ? "+" : "-"}{formatInr(tx.netAmount || tx.amount)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
