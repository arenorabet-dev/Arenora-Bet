import { useEffect, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Eye,
  ImagePlus,
  QrCode,
  Save,
  XCircle
} from "lucide-react";
import { AppConfig, DepositRequest, WithdrawalRequest, formatInr, formatTs } from "../../types";
import { compressReceiptImageToBase64 } from "../../utils/avatars";
import { Modal } from "../ui/Modal";
import { processDeposit, processWithdrawal, savePaymentAppConfig } from "./adminService";

interface AdminWalletTabProps {
  appConfig: AppConfig | null;
  deposits: DepositRequest[];
  withdrawals: WithdrawalRequest[];
  notify: (msg: string, isError?: boolean) => void;
}

export function AdminWalletTab({
  appConfig,
  deposits,
  withdrawals,
  notify
}: AdminWalletTabProps) {
  const [activeUpiId, setActiveUpiId] = useState(appConfig?.activeUpiId || "arenora@upi");
  const [merchantName, setMerchantName] = useState(appConfig?.merchantName || "Arenora Bet");
  const [qrBase64, setQrBase64] = useState(appConfig?.upiQrImageBase64 || "");
  const [cryptoEnabled, setCryptoEnabled] = useState(appConfig?.cryptoEnabled ?? true);
  const [cryptoNetwork, setCryptoNetwork] = useState(appConfig?.cryptoNetwork || "USDT (TRC20)");
  const [cryptoAddress, setCryptoAddress] = useState(appConfig?.cryptoWalletAddress || "");
  const [cryptoRate, setCryptoRate] = useState(String(appConfig?.cryptoInrRate || 88));
  const [minDep, setMinDep] = useState(String(appConfig?.minDeposit || 50));
  const [maxDep, setMaxDep] = useState(String(appConfig?.maxDeposit || 50000));
  const [minWd, setMinWd] = useState(String(appConfig?.minWithdraw || 100));
  const [maxWd, setMaxWd] = useState(String(appConfig?.maxWithdraw || 25000));
  const [busy, setBusy] = useState(false);

  const [walletTab, setWalletTab] = useState<"DEPOSITS" | "WITHDRAWALS" | "CONFIG">("DEPOSITS");
  const [depRemark, setDepRemark] = useState<Record<string, string>>({});
  const [wdUtr, setWdUtr] = useState<Record<string, string>>({});
  const [wdRemark, setWdRemark] = useState<Record<string, string>>({});
  const [previewImg, setPreviewImg] = useState<string | null>(null);

  useEffect(() => {
    if (appConfig) {
      setActiveUpiId(appConfig.activeUpiId || "arenora@upi");
      setMerchantName(appConfig.merchantName || "Arenora Bet");
      setQrBase64(appConfig.upiQrImageBase64 || "");
      setCryptoEnabled(appConfig.cryptoEnabled ?? true);
      setCryptoNetwork(appConfig.cryptoNetwork || "USDT (TRC20)");
      setCryptoAddress(appConfig.cryptoWalletAddress || "");
      setCryptoRate(String(appConfig.cryptoInrRate || 88));
      setMinDep(String(appConfig.minDeposit || 50));
      setMaxDep(String(appConfig.maxDeposit || 50000));
      setMinWd(String(appConfig.minWithdraw || 100));
      setMaxWd(String(appConfig.maxWithdraw || 25000));
    }
  }, [appConfig]);

  async function handleQrUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressReceiptImageToBase64(file);
      setQrBase64(dataUrl);
      notify("QR Code image ready — tap Save Payment Settings.");
    } catch (err) {
      notify((err as Error).message, true);
    }
  }

  async function handleSaveConfig(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await savePaymentAppConfig({
        activeUpiId,
        merchantName,
        upiQrImageBase64: qrBase64,
        cryptoEnabled,
        cryptoNetwork,
        cryptoWalletAddress: cryptoAddress,
        cryptoInrRate: Number(cryptoRate) || 88,
        minDeposit: Number(minDep) || 50,
        maxDeposit: Number(maxDep) || 50000,
        minWithdraw: Number(minWd) || 100,
        maxWithdraw: Number(maxWd) || 25000,
        existingConfig: appConfig
      });
      notify("UPI QR, Crypto & INR limits updated!");
    } catch (err) {
      notify((err as Error).message, true);
    } finally {
      setBusy(false);
    }
  }

  const pendingDeposits = deposits.filter((d) => d.status === "PENDING");
  const pendingWithdrawals = withdrawals.filter((w) => w.status === "PENDING");

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-[#15123A] p-1 border border-white/[0.06]">
        <button
          type="button"
          onClick={() => setWalletTab("DEPOSITS")}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition ${
            walletTab === "DEPOSITS" ? "bg-[#22C55E] text-[#0D0B24]" : "text-[#8F8CB8] hover:text-white"
          }`}
        >
          <ArrowDownLeft className="h-3.5 w-3.5" />
          <span>Deposits</span>
          {pendingDeposits.length > 0 && (
            <span className="rounded-full bg-black/25 px-1.5 py-0.5 font-numbers text-[10px] font-black">
              {pendingDeposits.length}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setWalletTab("WITHDRAWALS")}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition ${
            walletTab === "WITHDRAWALS" ? "bg-[#FFC933] text-[#0D0B24]" : "text-[#8F8CB8] hover:text-white"
          }`}
        >
          <ArrowUpRight className="h-3.5 w-3.5" />
          <span>Withdrawals</span>
          {pendingWithdrawals.length > 0 && (
            <span className="rounded-full bg-black/25 px-1.5 py-0.5 font-numbers text-[10px] font-black">
              {pendingWithdrawals.length}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setWalletTab("CONFIG")}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition ${
            walletTab === "CONFIG" ? "bg-[#7C83FF] text-white" : "text-[#8F8CB8] hover:text-white"
          }`}
        >
          <QrCode className="h-3.5 w-3.5" />
          <span>UPI &amp; Crypto</span>
        </button>
      </div>

      {/* Payment Gateway & QR Config */}
      {walletTab === "CONFIG" && (
      <form onSubmit={handleSaveConfig} className="gaming-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-display text-sm font-bold text-white">
            <QrCode className="h-4 w-4 text-[#FFC933]" />
            <span>Manual UPI QR &amp; Crypto Payment Config</span>
          </div>
          <button
            type="button"
            onClick={() => setCryptoEnabled((v) => !v)}
            className={`rounded-full px-3 py-1 text-[11px] font-bold ${
              cryptoEnabled ? "bg-[#22C55E]/20 text-[#22C55E]" : "bg-[#241F57] text-[#8F8CB8]"
            }`}
          >
            Crypto Deposits: {cryptoEnabled ? "ENABLED" : "OFF"}
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-xs text-[#8F8CB8]">
            Active UPI ID
            <input
              required
              value={activeUpiId}
              onChange={(e) => setActiveUpiId(e.target.value)}
              placeholder="arenora@upi"
              className="mt-1 w-full rounded-xl border border-white/10 bg-[#15123A] px-3 py-2 text-sm text-white"
            />
          </label>
          <label className="text-xs text-[#8F8CB8]">
            Merchant / Display Name
            <input
              required
              value={merchantName}
              onChange={(e) => setMerchantName(e.target.value)}
              placeholder="Arenora Bet"
              className="mt-1 w-full rounded-xl border border-white/10 bg-[#15123A] px-3 py-2 text-sm text-white"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {qrBase64 && (
            <img
              src={qrBase64.startsWith("data:") ? qrBase64 : `data:image/png;base64,${qrBase64}`}
              alt="UPI QR"
              className="h-20 w-20 rounded-xl border border-white/15 bg-white object-contain p-1"
            />
          )}
          <label className="inline-flex items-center gap-2 rounded-xl border border-[#7C83FF]/40 bg-[#15123A] px-3.5 py-2.5 text-xs font-bold text-white cursor-pointer hover:border-[#7C83FF]">
            <ImagePlus className="h-4 w-4 text-[#7C83FF]" />
            <span>{qrBase64 ? "Change UPI QR Image" : "Upload UPI QR Image"}</span>
            <input type="file" accept="image/*" onChange={handleQrUpload} className="hidden" />
          </label>
          {qrBase64 && (
            <button
              type="button"
              onClick={() => setQrBase64("")}
              className="rounded-xl bg-[#EF4444]/15 px-3 py-2 text-xs font-bold text-[#EF4444]"
            >
              Remove QR
            </button>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="text-xs text-[#8F8CB8]">
            Crypto Network
            <input
              value={cryptoNetwork}
              onChange={(e) => setCryptoNetwork(e.target.value)}
              placeholder="USDT (TRC20)"
              className="mt-1 w-full rounded-xl border border-white/10 bg-[#15123A] px-3 py-2 text-xs text-white"
            />
          </label>
          <label className="text-xs text-[#8F8CB8]">
            Crypto Wallet Address
            <input
              value={cryptoAddress}
              onChange={(e) => setCryptoAddress(e.target.value)}
              placeholder="T..."
              className="mt-1 w-full rounded-xl border border-white/10 bg-[#15123A] px-3 py-2 text-xs text-white"
            />
          </label>
          <label className="text-xs text-[#8F8CB8]">
            INR per 1 USDT
            <input
              type="number"
              min={1}
              value={cryptoRate}
              onChange={(e) => setCryptoRate(e.target.value)}
              className="mt-1 w-full rounded-xl border border-white/10 bg-[#15123A] px-3 py-2 text-xs text-white font-numbers"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <label className="text-xs text-[#8F8CB8]">
            Min Deposit (₹)
            <input
              type="number"
              min={10}
              value={minDep}
              onChange={(e) => setMinDep(e.target.value)}
              className="mt-1 w-full rounded-xl border border-white/10 bg-[#15123A] px-3 py-2 text-xs text-white font-numbers"
            />
          </label>
          <label className="text-xs text-[#8F8CB8]">
            Max Deposit (₹)
            <input
              type="number"
              min={100}
              value={maxDep}
              onChange={(e) => setMaxDep(e.target.value)}
              className="mt-1 w-full rounded-xl border border-white/10 bg-[#15123A] px-3 py-2 text-xs text-white font-numbers"
            />
          </label>
          <label className="text-xs text-[#8F8CB8]">
            Min Withdraw (₹)
            <input
              type="number"
              min={100}
              value={minWd}
              onChange={(e) => setMinWd(e.target.value)}
              className="mt-1 w-full rounded-xl border border-white/10 bg-[#15123A] px-3 py-2 text-xs text-white font-numbers"
            />
          </label>
          <label className="text-xs text-[#8F8CB8]">
            Max Withdraw (₹)
            <input
              type="number"
              min={100}
              value={maxWd}
              onChange={(e) => setMaxWd(e.target.value)}
              className="mt-1 w-full rounded-xl border border-white/10 bg-[#15123A] px-3 py-2 text-xs text-white font-numbers"
            />
          </label>
        </div>

        <button
          disabled={busy}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#7C83FF] to-[#A855F7] px-5 py-2.5 font-display text-xs font-extrabold text-white disabled:opacity-50"
        >
          <Save className="h-4 w-4" /> Save Payment Settings
        </button>
      </form>
      )}

      {/* Pending & Recent Deposits */}
      {walletTab === "DEPOSITS" && (
      <div className="gaming-card p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-display text-sm font-bold text-white">
            <ArrowDownLeft className="h-4 w-4 text-[#22C55E]" />
            <span>Manual Deposit Queue</span>
          </div>
          <span className="rounded-full bg-[#FFC933]/15 px-2.5 py-0.5 font-numbers text-[11px] font-bold text-[#FFC933]">
            {pendingDeposits.length} Pending
          </span>
        </div>

        {deposits.length === 0 ? (
          <div className="rounded-xl bg-[#15123A] p-5 text-center text-xs text-[#8F8CB8]">
            No INR deposit submissions yet.
          </div>
        ) : (
          <div className="space-y-2.5">
            {deposits.slice(0, 40).map((d) => {
              const isPending = d.status === "PENDING";
              const imgSrc = d.screenshotBase64
                ? d.screenshotBase64.startsWith("data:")
                  ? d.screenshotBase64
                  : `data:image/jpeg;base64,${d.screenshotBase64}`
                : "";
              return (
                <div
                  key={d.id}
                  className="rounded-2xl border border-white/[0.06] bg-[#15123A] p-3.5 space-y-2"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-numbers text-base font-black text-[#22C55E]">
                          {formatInr(d.amount)}
                        </span>
                        <span className="rounded bg-[#241F57] px-2 py-0.5 text-[10px] font-bold text-[#7C83FF]">
                          {d.paymentMethod || "UPI"}
                        </span>
                        <span className="font-bold text-xs text-white">{d.userName}</span>
                      </div>
                      <div className="text-[11px] text-[#8F8CB8] mt-0.5">
                        UTR/Hash: <span className="font-numbers text-white">{d.utrNumber}</span> &bull;{" "}
                        {formatTs(d.createdAt)}
                      </div>
                      {d.promoCode && (d.promoBonusAmount || 0) > 0 && (
                        <div className="text-[10px] text-[#FFC933]">
                          Promo {d.promoCode}: +{formatInr(d.promoBonusAmount || 0)} Bonus
                        </div>
                      )}
                      {d.cryptoNetwork && (
                        <div className="text-[10px] text-[#7C83FF]">
                          {d.cryptoNetwork} ({d.cryptoAmount || "—"})
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {imgSrc && (
                        <button
                          type="button"
                          onClick={() => setPreviewImg(imgSrc)}
                          className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#241F57] px-2.5 py-1 text-[11px] font-bold text-white"
                        >
                          <Eye className="h-3.5 w-3.5 text-[#7C83FF]" /> Receipt
                        </button>
                      )}
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          d.status === "APPROVED"
                            ? "bg-[#22C55E]/20 text-[#22C55E]"
                            : d.status === "REJECTED"
                              ? "bg-[#EF4444]/20 text-[#EF4444]"
                              : "bg-[#FFC933]/20 text-[#FFC933]"
                        }`}
                      >
                        {d.status}
                      </span>
                    </div>
                  </div>

                  {isPending && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      <input
                        value={depRemark[d.id] || ""}
                        onChange={(e) => setDepRemark({ ...depRemark, [d.id]: e.target.value })}
                        placeholder="Admin remark (optional)"
                        className="flex-1 min-w-[160px] rounded-xl border border-white/10 bg-[#0D0B24] px-3 py-1.5 text-xs text-white"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          setBusy(true);
                          try {
                            await processDeposit(d.id, true, depRemark[d.id] || "");
                            notify(`Approved ${formatInr(d.amount)} for ${d.userName}`);
                          } catch (err) {
                            notify((err as Error).message, true);
                          } finally {
                            setBusy(false);
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-xl bg-[#22C55E] px-3 py-1.5 text-xs font-bold text-[#0D0B24]"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          setBusy(true);
                          try {
                            await processDeposit(d.id, false, depRemark[d.id] || "Invalid UTR");
                            notify(`Rejected deposit for ${d.userName}`);
                          } catch (err) {
                            notify((err as Error).message, true);
                          } finally {
                            setBusy(false);
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-xl bg-[#EF4444]/20 px-3 py-1.5 text-xs font-bold text-[#EF4444]"
                      >
                        <XCircle className="h-3.5 w-3.5" /> Reject
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
      )}

      {/* Pending & Recent Withdrawals */}
      {walletTab === "WITHDRAWALS" && (
      <div className="gaming-card p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-display text-sm font-bold text-white">
            <ArrowUpRight className="h-4 w-4 text-[#FFC933]" />
            <span>Manual Withdrawal Payouts</span>
          </div>
          <span className="rounded-full bg-[#FFC933]/15 px-2.5 py-0.5 font-numbers text-[11px] font-bold text-[#FFC933]">
            {pendingWithdrawals.length} Pending
          </span>
        </div>

        {withdrawals.length === 0 ? (
          <div className="rounded-xl bg-[#15123A] p-5 text-center text-xs text-[#8F8CB8]">
            No withdrawal requests yet.
          </div>
        ) : (
          <div className="space-y-2.5">
            {withdrawals.slice(0, 40).map((w) => {
              const isPending = w.status === "PENDING";
              const dest =
                w.payoutMethod === "UPI"
                  ? `UPI: ${w.upiId}`
                  : w.payoutMethod === "CRYPTO"
                    ? `${w.cryptoNetwork || "CRYPTO"}: ${w.cryptoAddress}`
                    : `Bank ${w.bankAccount} (${w.bankIfsc})`;

              return (
                <div
                  key={w.id}
                  className="rounded-2xl border border-white/[0.06] bg-[#15123A] p-3.5 space-y-2"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-numbers text-base font-black text-[#FFC933]">
                          Net {formatInr(w.netPayoutAmount)}
                        </span>
                        <span className="text-[11px] text-[#8F8CB8]">
                          (Gross {formatInr(w.grossAmount)} • TDS {formatInr(w.tdsAmount)})
                        </span>
                      </div>
                      <div className="text-xs font-bold text-white mt-0.5">{w.userName}</div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#7C83FF] break-all">
                        <span>{dest}</span>
                        <button
                          type="button"
                          onClick={() => {
                            const rawDest =
                              w.payoutMethod === "UPI"
                                ? w.upiId
                                : w.payoutMethod === "CRYPTO"
                                  ? w.cryptoAddress || ""
                                  : w.bankAccount;
                            navigator.clipboard?.writeText(rawDest);
                            notify("Payout address/ID copied!");
                          }}
                          className="rounded-md bg-[#241F57] px-2 py-0.5 text-[10px] font-bold text-white"
                        >
                          Copy
                        </button>
                      </div>
                      <div className="text-[10px] text-[#8F8CB8]">{formatTs(w.createdAt)}</div>
                      {w.payoutUtr && (
                        <div className="text-[10px] text-[#22C55E]">Payout UTR: {w.payoutUtr}</div>
                      )}
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        w.status === "APPROVED"
                          ? "bg-[#22C55E]/20 text-[#22C55E]"
                          : w.status === "REJECTED"
                            ? "bg-[#EF4444]/20 text-[#EF4444]"
                            : "bg-[#FFC933]/20 text-[#FFC933]"
                      }`}
                    >
                      {w.status}
                    </span>
                  </div>

                  {isPending && (
                    <div className="grid gap-2 sm:grid-cols-4 pt-1">
                      <input
                        value={wdUtr[w.id] || ""}
                        onChange={(e) => setWdUtr({ ...wdUtr, [w.id]: e.target.value })}
                        placeholder="Payout UTR / TxHash"
                        className="rounded-xl border border-white/10 bg-[#0D0B24] px-3 py-1.5 text-xs text-white"
                      />
                      <input
                        value={wdRemark[w.id] || ""}
                        onChange={(e) => setWdRemark({ ...wdRemark, [w.id]: e.target.value })}
                        placeholder="Admin remark (optional)"
                        className="rounded-xl border border-white/10 bg-[#0D0B24] px-3 py-1.5 text-xs text-white"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          setBusy(true);
                          try {
                            await processWithdrawal(
                              w.id,
                              true,
                              wdUtr[w.id] || "",
                              wdRemark[w.id] || ""
                            );
                            notify(`Marked ${formatInr(w.netPayoutAmount)} payout as Approved!`);
                          } catch (err) {
                            notify((err as Error).message, true);
                          } finally {
                            setBusy(false);
                          }
                        }}
                        className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#22C55E] px-3 py-1.5 text-xs font-bold text-[#0D0B24]"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Pay &amp; Approve
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          setBusy(true);
                          try {
                            await processWithdrawal(
                              w.id,
                              false,
                              "",
                              wdRemark[w.id] || "Refunded by Admin"
                            );
                            notify(`Rejected & refunded ${formatInr(w.grossAmount)}`);
                          } catch (err) {
                            notify((err as Error).message, true);
                          } finally {
                            setBusy(false);
                          }
                        }}
                        className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#EF4444]/20 px-3 py-1.5 text-xs font-bold text-[#EF4444]"
                      >
                        <XCircle className="h-3.5 w-3.5" /> Reject &amp; Refund
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
      )}

      {/* Receipt Image Lightbox */}
      <Modal
        open={Boolean(previewImg)}
        onClose={() => setPreviewImg(null)}
        title="Payment Proof Screenshot"
      >
        {previewImg && (
          <img
            src={previewImg}
            alt="Payment receipt"
            className="w-full max-h-[65vh] object-contain rounded-xl border border-white/10 bg-black"
          />
        )}
      </Modal>
    </div>
  );
}
