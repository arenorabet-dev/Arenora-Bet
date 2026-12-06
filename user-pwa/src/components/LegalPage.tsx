import { ArrowLeft, FileText, ShieldCheck } from "lucide-react";

interface LegalPageProps {
  mode: "PRIVACY" | "TERMS";
  onBack: () => void;
  onSwitchMode: (mode: "PRIVACY" | "TERMS") => void;
}

export function LegalPage({ mode, onBack, onSwitchMode }: LegalPageProps) {
  const isPrivacy = mode === "PRIVACY";

  return (
    <div className="min-h-screen arena-bg px-4 py-6 text-white">
      <div className="mx-auto max-w-2xl space-y-4">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="touch-target inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#1B1744] px-3.5 py-2 text-xs font-bold text-white"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Arena
          </button>

          <div className="flex gap-1.5 rounded-xl bg-[#15123A] p-1 border border-white/[0.06]">
            <button
              type="button"
              onClick={() => onSwitchMode("PRIVACY")}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                isPrivacy ? "bg-[#7C83FF] text-white" : "text-[#8F8CB8]"
              }`}
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => onSwitchMode("TERMS")}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                !isPrivacy ? "bg-[#7C83FF] text-white" : "text-[#8F8CB8]"
              }`}
            >
              Terms &amp; 18+
            </button>
          </div>
        </div>

        <div className="gaming-card p-6 space-y-4">
          <div className="flex items-center gap-3">
            {isPrivacy ? (
              <ShieldCheck className="h-6 w-6 text-[#22C55E]" />
            ) : (
              <FileText className="h-6 w-6 text-[#7C83FF]" />
            )}
            <div>
              <h1 className="font-display text-lg font-black text-white">
                {isPrivacy ? "Privacy Policy" : "Terms of Service & Fair Play"}
              </h1>
              <p className="text-xs text-[#8F8CB8]">
                Arenora Bet • Free Fire Custom Rooms &amp; Real INR Arena
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-[#FFC933]/35 bg-[#FFC933]/10 p-3.5 text-xs text-[#FFC933] font-semibold">
            18+ Only • Manual Admin-Verified UPI QR / Crypto Wallet • 30% TDS applies on eligible net INR winnings.
          </div>

          {isPrivacy ? (
            <div className="space-y-3 text-xs leading-relaxed text-[#8F8CB8]">
              <p>
                <strong className="text-white">1. Information We Collect:</strong> We store your
                account email, display name, phone number, unique Arenora User ID (ARN), optional
                avatar, and Free Fire IGN/UID for tournament coordination, leaderboard rankings, and
                account verification via Firebase Auth and Cloud Firestore.
              </p>
              <p>
                <strong className="text-white">2. Manual Payment References:</strong> Deposit
                requests store your submitted INR amount, UTR/TxHash reference, and optional
                payment screenshot exclusively for manual Admin verification. Withdrawal requests store
                your UPI ID, Bank details, or Crypto address to process payouts manually.
              </p>
              <p>
                <strong className="text-white">3. Notifications &amp; Permissions:</strong> Notifications
                are used only for tournament start reminders, room credential alerts, and wallet
                status updates.
              </p>
              <p>
                <strong className="text-white">4. Account Support:</strong> Players can contact Admin
                anytime via the in-app Support section for payment queries or account requests.
              </p>
            </div>
          ) : (
            <div className="space-y-3 text-xs leading-relaxed text-[#8F8CB8]">
              <p>
                <strong className="text-white">1. Eligibility (18+ Notice):</strong> This platform is
                strictly for users aged 18+ in regions where online esports competitions are
                permitted.
              </p>
              <p>
                <strong className="text-white">2. Manual Deposits &amp; Payouts:</strong> All INR
                deposits via UPI QR / Crypto and all withdrawals from Winning Balance are manually
                reviewed and verified by Admin before settlement.
              </p>
              <p>
                <strong className="text-white">3. Fair Play:</strong> Hacking, teaming, emulator
                abuse, or submitting fake UTR/transaction references results in immediate prize
                forfeiture and account suspension.
              </p>
              <p>
                <strong className="text-white">4. Trademark Disclaimer:</strong> Arenora Bet is an
                independent esports platform and is{" "}
                <strong>not affiliated with Garena Free Fire</strong> or any game publisher.
              </p>
            </div>
          )}

          <div className="pt-3 border-t border-white/[0.06] text-center text-[11px] text-[#8F8CB8]">
            18+ Responsible Play &bull; Manual INR UPI/Crypto Settlement &bull; Not affiliated with Garena Free Fire.
          </div>
        </div>
      </div>
    </div>
  );
}
