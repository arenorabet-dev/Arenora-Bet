import { useEffect, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Copy,
  History,
  ImagePlus,
  QrCode,
  Tag,
  Upload,
  Users,
  Wallet
} from "lucide-react";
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
  redeemPromoCodeDirectly,
  submitDepositRequest,
  submitWithdrawalRequest
} from "../services/playerFirestore";
import { compressReceiptImageToBase64 } from "../utils/avatars";
import { Skeleton } from "./ui/Skeleton";

interface WalletTabProps {
  profile: UserProfile;
  appConfig: AppConfig | null;
  promoCodes: PromoCode[];
  deposits: DepositRequest[];
  withdrawals: WithdrawalRequest[];
  transactions: WalletTransaction[];
  loadingTransactions?: boolean;
  onOpenRefer: () => void;
  notify: (msg: string, isError?: boolean) => void;
}

export function WalletTab({
  profile,
  appConfig,
  promoCodes,
  deposits,
  withdrawals,
  transactions,
  loadingTransactions = false,
  onOpenRefer,
  notify
}: WalletTabProps) {
  const targetTotal =
    (profile.depositBalance || 0) + (profile.winningBalance || 0) + (profile.bonusBalance || 0);
  const [displayBalance, setDisplayBalance] = useState(0);
  const [walletSection, setWalletSection] = useState<"DEPOSIT" | "WITHDRAW" | "ACTIVITY">("DEPOSIT");

  // Manual Deposit State
  const [depMethod, setDepMethod] = useState<"UPI" | "CRYPTO">("UPI");
  const [depAmount, setDepAmount] = useState("100");
  const [depRef, setDepRef] = useState("");
  const [depPromo, setDepPromo] = useState("");
  const [depScreenshot, setDepScreenshot] = useState("");
  const [depBusy, setDepBusy] = useState(false);

  // Manual Withdrawal State
  const [wdMethod, setWdMethod] = useState<"UPI" | "BANK" | "CRYPTO">("UPI");
  const [wdAmount, setWdAmount] = useState("200");
  const [wdUpi, setWdUpi] = useState(profile.savedUpiId || "");
  const [wdBankAcc, setWdBankAcc] = useState(profile.savedBankAccount || "");
  const [wdBankIfsc, setWdBankIfsc] = useState(profile.savedBankIfsc || "");
  const [wdCryptoNet, setWdCryptoNet] = useState(appConfig?.cryptoNetwork || "USDT (TRC20)");
  const [wdCryptoAddr, setWdCryptoAddr] = useState("");
  const [wdBusy, setWdBusy] = useState(false);

  // Promo & Activity filter
  const [filterType, setFilterType] = useState<"ALL" | "EARNED" | "SPENT">("ALL");
  const [promoCodeInput, setPromoCodeInput] = useState("");
  const [promoBusy, setPromoBusy] = useState(false);

  useEffect(() => {
    let frame = 0;
    const start = displayBalance;
    const diff = targetTotal - start;
    if (Math.abs(diff) < 1) {
      setDisplayBalance(targetTotal);
      return;
    }
    const steps = 18;
    const id = window.setInterval(() => {
      frame += 1;
      const pct = Math.min(1, frame / steps);
      setDisplayBalance(Math.round(start + diff * pct));
      if (pct >= 1) window.clearInterval(id);
    }, 24);
    return () => window.clearInterval(id);
  }, [targetTotal]);

  const activePromos = promoCodes.filter((p) => p.active && p.usedCount < p.maxUses);
  const cryptoEnabled = appConfig?.cryptoEnabled !== false;
  const cryptoInrRate = appConfig?.cryptoInrRate || 86;
  const numericDepAmount = Number(depAmount) || 0;
  const estimatedCrypto =
    numericDepAmount > 0 ? (numericDepAmount / cryptoInrRate).toFixed(2) : "0.00";

  const numericWdAmount = Number(wdAmount) || 0;
  const wdTdsPreview = Math.round(numericWdAmount * 0.3 * 100) / 100;
  const wdNetPreview = Math.max(0, Math.round((numericWdAmount - wdTdsPreview) * 100) / 100);

  const creditTypes = new Set([
    "DEPOSIT",
    "PROMO_BONUS",
    "DAILY_REWARD",
    "TOURNAMENT_WIN",
    "GAME_WIN",
    "REFERRAL_BONUS",
    "WITHDRAWAL_REFUND",
    "ADMIN_BONUS"
  ]);

  const filteredTx = transactions.filter((tx) => {
    const isEarned = creditTypes.has(tx.type);
    if (filterType === "EARNED") return isEarned;
    if (filterType === "SPENT") return !isEarned;
    return true;
  });

  async function handleReceiptPick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const b64 = await compressReceiptImageToBase64(f);
      setDepScreenshot(b64);
      notify("Payment proof attached.");
    } catch (err) {
      notify((err as Error).message, true);
    } finally {
      e.target.value = "";
    }
  }

  async function handleDepositSubmit(e: React.FormEvent) {
    e.preventDefault();
    setDepBusy(true);
    try {
      await submitDepositRequest({
        amount: Number(depAmount),
        paymentMethod: depMethod,
        utrNumber: depRef,
        upiIdUsed: appConfig?.activeUpiId || "arenorabet@upi",
        cryptoNetwork: appConfig?.cryptoNetwork || "USDT (TRC20)",
        cryptoAmount: depMethod === "CRYPTO" ? `${estimatedCrypto} USDT` : undefined,
        screenshotBase64: depScreenshot || undefined,
        promoCode: depPromo,
        promoCodes,
        appConfig,
        profile
      });
      setDepRef("");
      setDepPromo("");
      setDepScreenshot("");
      notify("Deposit request submitted as PENDING! Admin will verify and credit your INR balance.");
    } catch (err) {
      notify((err as Error).message, true);
    } finally {
      setDepBusy(false);
    }
  }

  async function handleWithdrawSubmit(e: React.FormEvent) {
    e.preventDefault();
    setWdBusy(true);
    try {
      await submitWithdrawalRequest({
        amount: Number(wdAmount),
        payoutMethod: wdMethod,
        upiId: wdUpi,
        bankAccount: wdBankAcc,
        bankIfsc: wdBankIfsc,
        cryptoNetwork: wdCryptoNet,
        cryptoAddress: wdCryptoAddr,
        appConfig
      });
      notify("Withdrawal request submitted as PENDING! Winning balance reserved for payout.");
    } catch (err) {
      notify((err as Error).message, true);
    } finally {
      setWdBusy(false);
    }
  }

  async function handleClaimPromo(codeStr: string) {
    setPromoBusy(true);
    try {
      const res = await redeemPromoCodeDirectly(codeStr);
      setPromoCodeInput("");
      notify(`Promo ${res.code} redeemed! +${formatInr(res.bonusCoins)} bonus credited.`);
    } catch (err) {
      notify((err as Error).message, true);
    } finally {
      setPromoBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Real Money INR Hero Balance Card */}
      <div className="relative overflow-hidden rounded-2xl border border-[#FFC933]/40 bg-gradient-to-br from-[#3C2D12] via-[#241F57] to-[#1B1744] p-5 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#FFC933]">
              Total Real INR Balance
            </div>
            <div className="mt-1 flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFC933] font-display text-lg font-black text-[#0D0B24] shadow">
                ₹
              </span>
              <span className="font-numbers text-3xl sm:text-4xl font-black text-white tabular-nums">
                {formatInr(displayBalance)}
              </span>
            </div>
          </div>
          <span className="rounded-full bg-[#22C55E]/15 border border-[#22C55E]/35 px-3 py-1 text-[10px] font-bold text-[#22C55E]">
            MANUAL UPI &amp; CRYPTO
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2 rounded-2xl bg-[#0D0B24]/60 p-3 border border-white/[0.06] text-xs">
          <div>
            <div className="text-[#8F8CB8] text-[10px]">Deposit</div>
            <div className="font-numbers font-bold text-white">
              {formatInr(profile.depositBalance || 0)}
            </div>
          </div>
          <div>
            <div className="text-[#8F8CB8] text-[10px]">Winnings</div>
            <div className="font-numbers font-bold text-[#22C55E]">
              {formatInr(profile.winningBalance || 0)}
            </div>
          </div>
          <div>
            <div className="text-[#8F8CB8] text-[10px]">Bonus</div>
            <div className="font-numbers font-bold text-[#FFC933]">
              {formatInr(profile.bonusBalance || 0)}
            </div>
          </div>
        </div>

        {/* 3 Primary Wallet Section Tabs */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setWalletSection("DEPOSIT")}
            className={`touch-target flex items-center justify-center gap-1.5 rounded-xl py-2.5 font-display text-xs font-black transition ${
              walletSection === "DEPOSIT"
                ? "bg-gradient-to-r from-[#22C55E] to-[#16A34A] text-white shadow-lg"
                : "border border-white/10 bg-[#15123A] text-white"
            }`}
          >
            <ArrowDownLeft className="h-3.5 w-3.5" /> Deposit
          </button>
          <button
            type="button"
            onClick={() => setWalletSection("WITHDRAW")}
            className={`touch-target flex items-center justify-center gap-1.5 rounded-xl py-2.5 font-display text-xs font-black transition ${
              walletSection === "WITHDRAW"
                ? "bg-gradient-to-r from-[#7C83FF] to-[#A855F7] text-white shadow-lg"
                : "border border-white/10 bg-[#15123A] text-white"
            }`}
          >
            <ArrowUpRight className="h-3.5 w-3.5" /> Withdraw
          </button>
          <button
            type="button"
            onClick={() => setWalletSection("ACTIVITY")}
            className={`touch-target flex items-center justify-center gap-1.5 rounded-xl py-2.5 font-display text-xs font-bold transition ${
              walletSection === "ACTIVITY"
                ? "bg-[#FFC933] text-[#0D0B24] shadow-lg"
                : "border border-white/10 bg-[#15123A] text-white"
            }`}
          >
            <History className="h-3.5 w-3.5" /> Passbook
          </button>
        </div>
      </div>

      {/* DEPOSIT SECTION (MANUAL UPI QR / ID + CRYPTO) */}
      {walletSection === "DEPOSIT" && (
        <div className="space-y-4">
          <form onSubmit={handleDepositSubmit} className="gaming-card p-4 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-display text-sm font-bold text-white">
                <Wallet className="h-4 w-4 text-[#22C55E]" />
                <span>Add Money (Manual Verification)</span>
              </div>
              <span className="text-[10px] font-bold text-[#8F8CB8]">
                Min {formatInr(appConfig?.minDeposit ?? 50)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#15123A] p-1 border border-white/[0.06]">
              <button
                type="button"
                onClick={() => setDepMethod("UPI")}
                className={`py-2 rounded-lg text-xs font-bold transition ${
                  depMethod === "UPI" ? "bg-[#7C83FF] text-white" : "text-[#8F8CB8]"
                }`}
              >
                UPI QR / ID
              </button>
              <button
                type="button"
                disabled={!cryptoEnabled}
                onClick={() => setDepMethod("CRYPTO")}
                className={`py-2 rounded-lg text-xs font-bold transition disabled:opacity-40 ${
                  depMethod === "CRYPTO" ? "bg-[#FFC933] text-[#0D0B24]" : "text-[#8F8CB8]"
                }`}
              >
                Crypto (USDT)
              </button>
            </div>

            {depMethod === "UPI" ? (
              <div className="rounded-2xl bg-[#15123A] border border-white/10 p-3.5 space-y-3">
                {appConfig?.upiQrImageBase64 ? (
                  <div className="flex flex-col items-center">
                    <img
                      src={
                        appConfig.upiQrImageBase64.startsWith("data:")
                          ? appConfig.upiQrImageBase64
                          : `data:image/png;base64,${appConfig.upiQrImageBase64}`
                      }
                      alt="Admin UPI QR Code"
                      className="h-44 w-44 rounded-xl bg-white p-2 object-contain"
                    />
                    <p className="text-[10px] text-[#8F8CB8] mt-1.5">
                      Scan via GPay, PhonePe, Paytm or any UPI app
                    </p>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-xs text-[#8F8CB8]">
                    <QrCode className="h-5 w-5 text-[#FFC933]" />
                    <span>Pay directly to the Admin UPI ID below &amp; submit 12-digit UTR.</span>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 rounded-xl bg-[#0D0B24] px-3 py-2.5 border border-white/10">
                  <div className="min-w-0">
                    <div className="text-[10px] text-[#8F8CB8]">
                      UPI ID ({appConfig?.merchantName || "Arenora Official"})
                    </div>
                    <div className="font-numbers text-sm font-bold text-[#FFC933] truncate">
                      {appConfig?.activeUpiId || "Configured in Admin Wallet"}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(appConfig?.activeUpiId || "");
                      notify("UPI ID copied!");
                    }}
                    className="shrink-0 rounded-lg bg-[#241F57] px-2.5 py-1.5 text-[11px] font-bold text-white inline-flex items-center gap-1"
                  >
                    <Copy className="h-3.5 w-3.5" /> Copy
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl bg-[#15123A] border border-[#FFC933]/30 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#8F8CB8]">Network</span>
                  <strong className="text-[#FFC933]">
                    {appConfig?.cryptoNetwork || "USDT (TRC20)"}
                  </strong>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#8F8CB8]">Rate</span>
                  <strong className="text-white">1 USDT ≈ ₹{cryptoInrRate}</strong>
                </div>
                <div className="flex items-center justify-between gap-2 rounded-xl bg-[#0D0B24] px-3 py-2 border border-white/10">
                  <span className="font-mono text-[11px] text-[#22C55E] truncate">
                    {appConfig?.cryptoWalletAddress || "Not configured by Admin yet"}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(appConfig?.cryptoWalletAddress || "");
                      notify("Crypto address copied!");
                    }}
                    className="shrink-0 rounded-lg bg-[#241F57] px-2.5 py-1 text-[11px] font-bold text-white inline-flex items-center gap-1"
                  >
                    <Copy className="h-3 w-3" /> Copy
                  </button>
                </div>
                <div className="text-[11px] text-[#FFC933]">
                  Send approx. <strong>{estimatedCrypto} USDT</strong> &amp; paste your TxHash below.
                </div>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs text-[#8F8CB8]">
                Amount (INR ₹)
                <input
                  required
                  type="number"
                  min={10}
                  value={depAmount}
                  onChange={(e) => setDepAmount(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/10 bg-[#15123A] px-3.5 py-2.5 font-numbers text-sm font-bold text-white outline-none focus:border-[#7C83FF]"
                />
              </label>

              <label className="block text-xs text-[#8F8CB8]">
                {depMethod === "UPI" ? "12-Digit UTR / Reference" : "Crypto TxHash / TxID"}
                <input
                  required
                  value={depRef}
                  onChange={(e) => setDepRef(e.target.value)}
                  placeholder={depMethod === "UPI" ? "412345678901" : "0x... / tx hash"}
                  className="mt-1 w-full rounded-xl border border-white/10 bg-[#15123A] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#7C83FF]"
                />
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs text-[#8F8CB8]">
                Deposit Promo Code (Optional)
                <input
                  value={depPromo}
                  onChange={(e) => setDepPromo(e.target.value.toUpperCase())}
                  placeholder="MEGA20"
                  className="mt-1 w-full rounded-xl border border-white/10 bg-[#15123A] px-3.5 py-2.5 text-sm uppercase text-white outline-none focus:border-[#7C83FF]"
                />
              </label>

              <div className="text-xs text-[#8F8CB8]">
                Payment Screenshot (Optional)
                <label className="mt-1 flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#7C83FF]/40 bg-[#15123A] px-3 py-2.5 text-xs font-semibold text-white hover:border-[#7C83FF]">
                  {depScreenshot ? (
                    <>
                      <ImagePlus className="h-4 w-4 text-[#22C55E]" /> Proof Attached
                    </>
                  ) : (
                    <>
                      <Upload className="h-4 w-4 text-[#7C83FF]" /> Attach Screenshot
                    </>
                  )}
                  <input type="file" accept="image/*" onChange={handleReceiptPick} className="hidden" />
                </label>
              </div>
            </div>

            <button
              type="submit"
              disabled={depBusy}
              className="touch-target w-full rounded-2xl bg-gradient-to-r from-[#22C55E] to-[#16A34A] py-3 font-display text-sm font-black text-white disabled:opacity-50 gaming-glow-btn"
            >
              {depBusy ? "Submitting..." : `Submit ${formatInr(numericDepAmount)} Deposit Request`}
            </button>
          </form>

          {deposits.length > 0 && (
            <div className="gaming-card p-4 space-y-2.5">
              <h4 className="font-display text-xs font-bold uppercase text-[#8F8CB8]">
                Recent Deposit Requests
              </h4>
              {deposits.slice(0, 8).map((d) => (
                <div
                  key={d.id}
                  className="flex items-center justify-between rounded-xl bg-[#15123A] px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-white truncate">
                      {formatInr(d.amount)} &bull; {d.paymentMethod || "UPI"} ({d.utrNumber})
                    </div>
                    <div className="text-[10px] text-[#8F8CB8]">
                      {formatTs(d.createdAt)} {d.adminRemark ? `• ${d.adminRemark}` : ""}
                    </div>
                  </div>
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
              ))}
            </div>
          )}
        </div>
      )}

      {/* WITHDRAW SECTION (MANUAL PAYOUT FROM WINNING BALANCE + 30% TDS) */}
      {walletSection === "WITHDRAW" && (
        <div className="space-y-4">
          <form onSubmit={handleWithdrawSubmit} className="gaming-card p-4 space-y-4">
            <div className="flex items-center justify-between">
              <div className="font-display text-sm font-bold text-white">
                Withdraw Winnings
              </div>
              <span className="font-numbers text-xs font-bold text-[#22C55E]">
                Withdrawable: {formatInr(profile.winningBalance || 0)}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-[#15123A] p-1 border border-white/[0.06]">
              {(["UPI", "BANK", "CRYPTO"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setWdMethod(m)}
                  className={`py-2 rounded-lg text-xs font-bold transition ${
                    wdMethod === m ? "bg-[#7C83FF] text-white" : "text-[#8F8CB8]"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>

            <label className="block text-xs text-[#8F8CB8]">
              Withdraw Amount (Min {formatInr(Math.max(100, appConfig?.minWithdraw ?? 100))})
              <input
                required
                type="number"
                min={Math.max(100, appConfig?.minWithdraw ?? 100)}
                value={wdAmount}
                onChange={(e) => setWdAmount(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/10 bg-[#15123A] px-3.5 py-2.5 font-numbers text-sm font-bold text-white outline-none focus:border-[#7C83FF]"
              />
            </label>

            {wdMethod === "UPI" && (
              <label className="block text-xs text-[#8F8CB8]">
                Your UPI ID
                <input
                  required
                  value={wdUpi}
                  onChange={(e) => setWdUpi(e.target.value)}
                  placeholder="yourname@okaxis"
                  className="mt-1 w-full rounded-xl border border-white/10 bg-[#15123A] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#7C83FF]"
                />
              </label>
            )}

            {wdMethod === "BANK" && (
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-xs text-[#8F8CB8]">
                  Bank Account Number
                  <input
                    required
                    value={wdBankAcc}
                    onChange={(e) => setWdBankAcc(e.target.value)}
                    placeholder="Account Number"
                    className="mt-1 w-full rounded-xl border border-white/10 bg-[#15123A] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#7C83FF]"
                  />
                </label>
                <label className="block text-xs text-[#8F8CB8]">
                  IFSC Code
                  <input
                    required
                    value={wdBankIfsc}
                    onChange={(e) => setWdBankIfsc(e.target.value.toUpperCase())}
                    placeholder="SBIN0001234"
                    className="mt-1 w-full rounded-xl border border-white/10 bg-[#15123A] px-3.5 py-2.5 text-sm uppercase text-white outline-none focus:border-[#7C83FF]"
                  />
                </label>
              </div>
            )}

            {wdMethod === "CRYPTO" && (
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-xs text-[#8F8CB8]">
                  Network
                  <input
                    required
                    value={wdCryptoNet}
                    onChange={(e) => setWdCryptoNet(e.target.value)}
                    placeholder="USDT (TRC20)"
                    className="mt-1 w-full rounded-xl border border-white/10 bg-[#15123A] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#7C83FF]"
                  />
                </label>
                <label className="block text-xs text-[#8F8CB8]">
                  Wallet Address
                  <input
                    required
                    value={wdCryptoAddr}
                    onChange={(e) => setWdCryptoAddr(e.target.value)}
                    placeholder="T..."
                    className="mt-1 w-full rounded-xl border border-white/10 bg-[#15123A] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#7C83FF]"
                  />
                </label>
              </div>
            )}

            <div className="rounded-xl bg-[#15123A] p-3 border border-white/[0.06] text-xs space-y-1">
              <div className="flex justify-between text-[#8F8CB8]">
                <span>Gross Withdrawal</span>
                <span className="font-numbers text-white">{formatInr(numericWdAmount)}</span>
              </div>
              <div className="flex justify-between text-[#8F8CB8]">
                <span>30% Govt TDS</span>
                <span className="font-numbers text-[#EF4444]">-{formatInr(wdTdsPreview, true)}</span>
              </div>
              <div className="flex justify-between font-bold text-[#22C55E] pt-1 border-t border-white/10">
                <span>Net Payout</span>
                <span className="font-numbers">{formatInr(wdNetPreview, true)}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={wdBusy}
              className="touch-target w-full rounded-2xl bg-gradient-to-r from-[#7C83FF] to-[#A855F7] py-3 font-display text-sm font-black text-white disabled:opacity-50 gaming-glow-btn"
            >
              {wdBusy ? "Processing..." : `Request Payout (${formatInr(wdNetPreview, true)})`}
            </button>
          </form>

          {withdrawals.length > 0 && (
            <div className="gaming-card p-4 space-y-2.5">
              <h4 className="font-display text-xs font-bold uppercase text-[#8F8CB8]">
                Withdrawal History
              </h4>
              {withdrawals.slice(0, 8).map((w) => (
                <div
                  key={w.id}
                  className="flex items-center justify-between rounded-xl bg-[#15123A] px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-white truncate">
                      Net {formatInr(w.netPayoutAmount)} ({w.payoutMethod})
                    </div>
                    <div className="text-[10px] text-[#8F8CB8]">
                      Gross {formatInr(w.grossAmount)} &bull; {w.payoutUtr ? `UTR: ${w.payoutUtr}` : formatTs(w.createdAt)}
                    </div>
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
              ))}
            </div>
          )}
        </div>
      )}

      {/* PASSBOOK & PROMOS */}
      {walletSection === "ACTIVITY" && (
        <div className="space-y-4">
          <div className="gaming-card p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 font-display text-xs font-bold text-white">
                <Tag className="h-4 w-4 text-[#7C83FF]" />
                <span>Redeem Bonus Promo Code</span>
              </div>
              <button
                type="button"
                onClick={onOpenRefer}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#FFC933] hover:underline"
              >
                <Users className="h-3.5 w-3.5" /> Refer &amp; Earn INR
              </button>
            </div>
            <div className="flex gap-2">
              <input
                value={promoCodeInput}
                onChange={(e) => setPromoCodeInput(e.target.value.toUpperCase())}
                placeholder="Enter promo code"
                className="flex-1 rounded-xl border border-white/10 bg-[#15123A] px-3.5 py-2.5 text-xs font-bold uppercase text-white outline-none focus:border-[#7C83FF]"
              />
              <button
                type="button"
                disabled={promoBusy || promoCodeInput.trim().length < 2}
                onClick={() => handleClaimPromo(promoCodeInput)}
                className="touch-target rounded-xl bg-[#7C83FF] px-4 py-2.5 font-display text-xs font-bold text-white disabled:opacity-40"
              >
                Redeem
              </button>
            </div>
            {activePromos.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {activePromos.map((p) => (
                  <button
                    key={p.code}
                    type="button"
                    disabled={promoBusy}
                    onClick={() => handleClaimPromo(p.code)}
                    className="rounded-lg border border-[#FFC933]/35 bg-[#FFC933]/10 px-2.5 py-1 text-[10px] font-bold text-[#FFC933]"
                  >
                    {p.code} (+{formatInr(p.bonusValue)})
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-xs font-bold uppercase tracking-wider text-[#8F8CB8]">
                Passbook ({filteredTx.length})
              </h3>
              <div className="flex gap-1 rounded-xl bg-[#15123A] p-1 border border-white/[0.06]">
                {(["ALL", "EARNED", "SPENT"] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFilterType(f)}
                    className={`rounded-lg px-2.5 py-1 text-[10px] font-bold ${
                      filterType === f ? "bg-[#7C83FF] text-white" : "text-[#8F8CB8]"
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            {loadingTransactions ? (
              <div className="space-y-2">
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
              </div>
            ) : filteredTx.length === 0 ? (
              <div className="gaming-card p-6 text-center text-xs text-[#8F8CB8]">
                No wallet activity recorded yet.
              </div>
            ) : (
              <div className="space-y-2">
                {filteredTx.slice(0, 30).map((tx) => {
                  const isEarned = creditTypes.has(tx.type);
                  return (
                    <div
                      key={tx.id}
                      className="gaming-card px-3.5 py-3 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                            isEarned
                              ? "bg-[#22C55E]/15 text-[#22C55E]"
                              : "bg-[#EF4444]/15 text-[#EF4444]"
                          }`}
                        >
                          {isEarned ? (
                            <ArrowDownLeft className="h-4 w-4" />
                          ) : (
                            <ArrowUpRight className="h-4 w-4" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-white truncate">
                            {tx.description}
                          </div>
                          <div className="text-[10px] text-[#8F8CB8]">
                            {tx.status} &bull; {formatTs(tx.createdAt)}
                          </div>
                        </div>
                      </div>
                      <div
                        className={`shrink-0 font-numbers text-sm font-black ${
                          isEarned ? "text-[#22C55E]" : "text-[#EF4444]"
                        }`}
                      >
                        {isEarned ? "+" : "-"}
                        {formatInr(tx.netAmount || tx.amount)}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
