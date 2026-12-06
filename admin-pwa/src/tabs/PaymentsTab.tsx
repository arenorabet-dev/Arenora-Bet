import { useEffect, useState } from "react";
import { Check, Coins, Save, Tag, Upload, X } from "lucide-react";
import { AppConfig, DepositRequest, WithdrawalRequest, formatInr, formatTs } from "../types";
import { processDeposit, processWithdrawal, saveAppConfig } from "../services/adminFirestore";

interface Props {
  appConfig: AppConfig | null;
  deposits: DepositRequest[];
  withdrawals: WithdrawalRequest[];
  notify: (msg: string, isError?: boolean) => void;
}

export function PaymentsTab({ appConfig, deposits, withdrawals, notify }: Props) {
  const [upiId, setUpiId] = useState("");
  const [merchantName, setMerchantName] = useState("Arenora Esports");
  const [qrBase64, setQrBase64] = useState("");
  const [cryptoEnabled, setCryptoEnabled] = useState(false);
  const [cryptoNetwork, setCryptoNetwork] = useState("USDT (TRC20)");
  const [cryptoWalletAddress, setCryptoWalletAddress] = useState("");
  const [cryptoInrRate, setCryptoInrRate] = useState("85");
  const [minDep, setMinDep] = useState("50");
  const [maxDep, setMaxDep] = useState("50000");
  const [minWd, setMinWd] = useState("200");
  const [maxWd, setMaxWd] = useState("50000");
  const [dailyLimit, setDailyLimit] = useState("10000");
  const [bigSmallEnabled, setBigSmallEnabled] = useState(true);
  const [colorPredictionEnabled, setColorPredictionEnabled] = useState(true);
  const [numberDrawEnabled, setNumberDrawEnabled] = useState(true);
  const [busy, setBusy] = useState(false);

  const [subTab, setSubTab] = useState<"DEPOSITS" | "WITHDRAWALS" | "CONFIG">("DEPOSITS");
  const [depRemarks, setDepRemarks] = useState<Record<string, string>>({});
  const [wdUtrs, setWdUtrs] = useState<Record<string, string>>({});
  const [wdRemarks, setWdRemarks] = useState<Record<string, string>>({});
  const [receiptPreview, setReceiptPreview] = useState("");

  useEffect(() => {
    if (!appConfig) return;
    setUpiId(appConfig.activeUpiId || "");
    setMerchantName(appConfig.merchantName || "Arenora Esports");
    setQrBase64(appConfig.upiQrImageBase64 || "");
    setCryptoEnabled(Boolean(appConfig.cryptoEnabled));
    setCryptoNetwork(appConfig.cryptoNetwork || "USDT (TRC20)");
    setCryptoWalletAddress(appConfig.cryptoWalletAddress || "");
    setCryptoInrRate(String(appConfig.cryptoInrRate || 85));
    setMinDep(String(appConfig.minDeposit || 50));
    setMaxDep(String(appConfig.maxDeposit || 50000));
    setMinWd(String(appConfig.minWithdraw || 200));
    setMaxWd(String(appConfig.maxWithdraw || 50000));
    setDailyLimit(String(appConfig.dailyBetLimit || 10000));
    setBigSmallEnabled(appConfig.bigSmallEnabled ?? true);
    setColorPredictionEnabled(appConfig.colorPredictionEnabled ?? true);
    setNumberDrawEnabled(appConfig.numberDrawEnabled ?? true);
  }, [appConfig]);

  function handleQrUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result || "");
      const pureB64 = res.includes(",") ? res.split(",")[1] : res;
      if (pureB64.length > 280000) {
        notify("QR image is too large (keep under ~200 KB).", true);
        return;
      }
      setQrBase64(pureB64);
      notify("QR image loaded.");
    };
    reader.readAsDataURL(file);
  }

  async function handleSaveConfig(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await saveAppConfig({
        activeUpiId: upiId,
        merchantName,
        upiQrImageBase64: qrBase64,
        cryptoEnabled,
        cryptoNetwork,
        cryptoWalletAddress,
        cryptoInrRate: Number(cryptoInrRate) || 85,
        minDeposit: Number(minDep) || 50,
        maxDeposit: Number(maxDep) || 50000,
        minWithdraw: Number(minWd) || 200,
        maxWithdraw: Number(maxWd) || 50000,
        bigSmallEnabled,
        colorPredictionEnabled,
        numberDrawEnabled,
        dailyBetLimit: Number(dailyLimit) || 10000
      });
      notify("UPI, Crypto & game settings saved.");
    } catch (err) {
      notify((err as Error).message, true);
    } finally {
      setBusy(false);
    }
  }

  const pendingDep = deposits.filter((d) => d.status === "PENDING");
  const pendingWd = withdrawals.filter((w) => w.status === "PENDING");

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-slate-800 bg-obsidian-deep p-1">
        <button
          type="button"
          onClick={() => setSubTab("DEPOSITS")}
          className={`rounded-xl py-2.5 text-xs font-bold transition ${
            subTab === "DEPOSITS" ? "bg-emerald-500 text-slate-950" : "text-slate-300 hover:text-white"
          }`}
        >
          Deposits ({pendingDep.length} Pending)
        </button>
        <button
          type="button"
          onClick={() => setSubTab("WITHDRAWALS")}
          className={`rounded-xl py-2.5 text-xs font-bold transition ${
            subTab === "WITHDRAWALS" ? "bg-amber-500 text-slate-950" : "text-slate-300 hover:text-white"
          }`}
        >
          Withdrawals ({pendingWd.length} Pending)
        </button>
        <button
          type="button"
          onClick={() => setSubTab("CONFIG")}
          className={`rounded-xl py-2.5 text-xs font-bold transition ${
            subTab === "CONFIG" ? "bg-sky-500 text-slate-950" : "text-slate-300 hover:text-white"
          }`}
        >
          UPI &amp; Crypto Config
        </button>
      </div>

      {subTab === "CONFIG" && (
      <form onSubmit={handleSaveConfig} className="rounded-2xl border border-emerald-500/35 bg-slatecard p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-white">UPI, Crypto (USDT) &amp; Wallet Limits</h2>
          <Coins className="h-5 w-5 text-amber-400" />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-xs text-slate-400">
            Active Admin UPI ID
            <input
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
              placeholder="arenora@okicici"
              className="mt-1 w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white outline-none focus:border-emerald-500"
            />
          </label>
          <label className="block text-xs text-slate-400">
            Merchant Name
            <input
              value={merchantName}
              onChange={(e) => setMerchantName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white outline-none focus:border-emerald-500"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {qrBase64 && (
            <img
              src={qrBase64.startsWith("data:") ? qrBase64 : `data:image/png;base64,${qrBase64}`}
              alt="UPI QR"
              className="h-14 w-14 rounded-lg bg-white object-contain p-1"
            />
          )}
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-xs font-semibold text-slate-200 hover:border-amber-400">
            <Upload className="h-4 w-4 text-amber-400" />
            <span>{qrBase64 ? "Replace UPI QR Image" : "Upload UPI QR Image"}</span>
            <input type="file" accept="image/*" onChange={handleQrUpload} className="hidden" />
          </label>
          {qrBase64 && <span className="text-xs text-emerald-400">Custom QR saved in config</span>}
        </div>

        <div className="rounded-xl border border-slate-800 bg-obsidian-deep/80 p-3 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-semibold text-amber-300">Enable Crypto (USDT) Deposits &amp; Withdrawals</div>
              <div className="text-xs text-slate-400">Players can pay to your TRC20/BEP20 wallet &amp; withdraw in USDT</div>
            </div>
            <input
              type="checkbox"
              checked={cryptoEnabled}
              onChange={(e) => setCryptoEnabled(e.target.checked)}
              className="h-5 w-5 accent-emerald-500"
            />
          </div>
          {cryptoEnabled && (
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block text-xs text-slate-400">
                Crypto Network
                <input
                  value={cryptoNetwork}
                  onChange={(e) => setCryptoNetwork(e.target.value)}
                  placeholder="USDT (TRC20)"
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-slatecard px-3 py-2 text-sm text-white"
                />
              </label>
              <label className="block text-xs text-slate-400 sm:col-span-2">
                Admin Crypto Wallet Address
                <input
                  value={cryptoWalletAddress}
                  onChange={(e) => setCryptoWalletAddress(e.target.value)}
                  placeholder="T..."
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-slatecard px-3 py-2 text-sm text-white"
                />
              </label>
              <label className="block text-xs text-slate-400">
                1 USDT = INR Rate
                <input
                  type="number"
                  value={cryptoInrRate}
                  onChange={(e) => setCryptoInrRate(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-slatecard px-3 py-2 text-sm text-white"
                />
              </label>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <label className="block text-xs text-slate-400">
            Min Dep (INR)
            <input type="number" value={minDep} onChange={(e) => setMinDep(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white" />
          </label>
          <label className="block text-xs text-slate-400">
            Max Dep (INR)
            <input type="number" value={maxDep} onChange={(e) => setMaxDep(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white" />
          </label>
          <label className="block text-xs text-slate-400">
            Min Wd (INR)
            <input type="number" value={minWd} onChange={(e) => setMinWd(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white" />
          </label>
          <label className="block text-xs text-slate-400">
            Max Wd (INR)
            <input type="number" value={maxWd} onChange={(e) => setMaxWd(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white" />
          </label>
          <label className="block text-xs text-slate-400 col-span-2 sm:col-span-1">
            Daily Bet Cap
            <input type="number" value={dailyLimit} onChange={(e) => setDailyLimit(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white" />
          </label>
        </div>

        <div className="flex flex-wrap gap-4 text-sm text-slate-300">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={bigSmallEnabled} onChange={(e) => setBigSmallEnabled(e.target.checked)} className="accent-amber-500" />
            <span>Big / Small 3-Min</span>
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={colorPredictionEnabled} onChange={(e) => setColorPredictionEnabled(e.target.checked)} className="accent-emerald-500" />
            <span>Color Prediction 3-Min</span>
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={numberDrawEnabled} onChange={(e) => setNumberDrawEnabled(e.target.checked)} className="accent-sky-500" />
            <span>Gali / Disawar</span>
          </label>
        </div>

        <button
          disabled={busy || upiId.trim().length < 3}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-2.5 text-sm font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          <span>Save Payment &amp; Crypto Settings</span>
        </button>
      </form>
      )}

      {subTab === "DEPOSITS" && (
      <div className="space-y-3">
        <h3 className="text-base font-bold text-white">Pending UPI &amp; Crypto Deposits ({pendingDep.length})</h3>
        {pendingDep.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-slatecard p-4 text-sm text-slate-400">No pending deposits.</div>
        ) : (
          pendingDep.map((dep) => {
            const isCrypto = dep.paymentMethod === "CRYPTO";
            return (
              <div key={dep.id} className="rounded-2xl border border-slate-800 bg-slatecard p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-white">
                      {dep.userName} &bull; {formatInr(dep.amount)}{" "}
                      <span className="ml-1 rounded-md bg-amber-500/20 px-2 py-0.5 text-xs text-amber-300">
                        {dep.paymentMethod || "UPI"}
                      </span>
                    </div>
                    <div className="text-xs text-amber-300 break-all">
                      {isCrypto ? "TxHash" : "UTR"}: {dep.utrNumber} &bull; {formatTs(dep.createdAt)}
                    </div>
                    {isCrypto && dep.cryptoAmount && (
                      <div className="text-xs text-emerald-300">
                        {dep.cryptoNetwork}: {dep.cryptoAmount}
                      </div>
                    )}
                    {dep.promoCode && (
                      <div className="mt-1 inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-0.5 text-xs font-bold text-emerald-300 border border-emerald-500/30">
                        <Tag className="h-3 w-3" />
                        Promo {dep.promoCode} (+{formatInr(dep.promoBonusAmount || 0)} Bonus on approval)
                      </div>
                    )}
                  </div>
                </div>
                {dep.screenshotBase64 && (() => {
                  const imgSrc = dep.screenshotBase64.startsWith("data:")
                    ? dep.screenshotBase64
                    : `data:image/jpeg;base64,${dep.screenshotBase64}`;
                  return (
                    <button
                      type="button"
                      onClick={() => setReceiptPreview(imgSrc)}
                      className="block w-full overflow-hidden rounded-xl border border-slate-700 bg-obsidian-deep"
                    >
                      <img
                        src={imgSrc}
                        alt="Deposit receipt"
                        className="max-h-52 w-full object-contain"
                      />
                    </button>
                  );
                })()}
                <input
                  value={depRemarks[dep.id] || ""}
                  onChange={(e) => setDepRemarks({ ...depRemarks, [dep.id]: e.target.value })}
                  placeholder="Verification remark (optional)"
                  className="w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white"
                />
                <div className="grid grid-cols-2 gap-2">
                  <button
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await processDeposit(dep.id, true, depRemarks[dep.id] || "");
                        notify("Deposit approved & balance credited.");
                      } catch (err) {
                        notify((err as Error).message, true);
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="flex items-center justify-center gap-1 rounded-xl bg-emerald-500 py-2.5 text-sm font-bold text-slate-950"
                  >
                    <Check className="h-4 w-4" /> Approve
                  </button>
                  <button
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await processDeposit(dep.id, false, depRemarks[dep.id] || "");
                        notify("Deposit rejected.");
                      } catch (err) {
                        notify((err as Error).message, true);
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="flex items-center justify-center gap-1 rounded-xl bg-red-500/20 py-2.5 text-sm font-bold text-red-300 border border-red-500/40"
                  >
                    <X className="h-4 w-4" /> Reject
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
      )}

      {subTab === "WITHDRAWALS" && (
      <div className="space-y-3">
        <h3 className="text-base font-bold text-white">Pending Withdrawals ({pendingWd.length})</h3>
        {pendingWd.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-slatecard p-4 text-sm text-slate-400">No pending withdrawals.</div>
        ) : (
          pendingWd.map((wd) => {
            const dest =
              wd.payoutMethod === "UPI"
                ? wd.upiId
                : wd.payoutMethod === "CRYPTO"
                  ? `${wd.cryptoNetwork || "USDT"}: ${wd.cryptoAddress}`
                  : `${wd.bankAccount} (${wd.bankIfsc})`;
            return (
              <div key={wd.id} className="rounded-2xl border border-slate-800 bg-slatecard p-4 space-y-2.5">
                <div className="font-bold text-emerald-300">
                  {wd.userName} &bull; Net Payout {formatInr(wd.netPayoutAmount, true)}
                </div>
                <div className="text-xs text-slate-400 break-all">
                  Gross {formatInr(wd.grossAmount)} | TDS {formatInr(wd.tdsAmount)} | {wd.payoutMethod}:{" "}
                  <span className="text-slate-200">{dest}</span>
                </div>
                <input
                  value={wdUtrs[wd.id] || ""}
                  onChange={(e) => setWdUtrs({ ...wdUtrs, [wd.id]: e.target.value })}
                  placeholder="Bank/UPI UTR or Crypto TxHash (required to Mark Paid)"
                  className="w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white"
                />
                <input
                  value={wdRemarks[wd.id] || ""}
                  onChange={(e) => setWdRemarks({ ...wdRemarks, [wd.id]: e.target.value })}
                  placeholder="Remark (optional)"
                  className="w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white"
                />
                <div className="grid grid-cols-2 gap-2">
                  <button
                    disabled={busy || (wdUtrs[wd.id] || "").trim().length < 6}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await processWithdrawal(wd.id, true, wdUtrs[wd.id] || "", wdRemarks[wd.id] || "");
                        notify("Withdrawal marked PAID.");
                      } catch (err) {
                        notify((err as Error).message, true);
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="rounded-xl bg-emerald-500 py-2.5 text-sm font-bold text-slate-950 disabled:opacity-40"
                  >
                    Mark Paid
                  </button>
                  <button
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await processWithdrawal(wd.id, false, "", wdRemarks[wd.id] || "");
                        notify("Withdrawal rejected & refunded.");
                      } catch (err) {
                        notify((err as Error).message, true);
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="rounded-xl bg-red-500/20 py-2.5 text-sm font-bold text-red-300 border border-red-500/40"
                  >
                    Reject &amp; Refund
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
      )}

      {receiptPreview && (
        <div
          onClick={() => setReceiptPreview("")}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
        >
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md space-y-3 rounded-2xl border border-slate-700 bg-slatecard p-4">
            <img src={receiptPreview} alt="Receipt full view" className="max-h-[75vh] w-full rounded-xl object-contain bg-obsidian-deep" />
            <button
              onClick={() => setReceiptPreview("")}
              className="w-full rounded-xl bg-slate-800 py-2.5 text-sm font-bold text-white"
            >
              Close Preview
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
