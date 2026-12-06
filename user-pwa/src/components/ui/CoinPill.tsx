import { useState } from "react";
import { ChevronDown, Plus } from "lucide-react";
import { UserProfile, formatInr } from "../../types";

interface Props {
  profile: UserProfile;
  onOpenWallet: () => void;
  onClaimDaily?: () => void;
}

export function CoinPill({ profile, onOpenWallet, onClaimDaily }: Props) {
  const [open, setOpen] = useState(false);
  const total =
    (profile.depositBalance || 0) + (profile.winningBalance || 0) + (profile.bonusBalance || 0);

  return (
    <div className="relative">
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label="Open INR wallet balance breakdown"
          className="touch-target inline-flex items-center gap-1.5 rounded-full border border-[#FFC933]/35 bg-[#1B1744] px-3 py-1.5 text-xs font-bold text-white shadow-[0_4px_16px_rgba(0,0,0,0.35)] hover:border-[#FFC933]/70 transition"
        >
          <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#FFC933] text-[10px] font-black text-[#0D0B24]">
            ₹
          </span>
          <span className="font-numbers text-sm font-bold text-[#FFC933] tabular-nums">
            {formatInr(total)}
          </span>
          <ChevronDown className={`h-3.5 w-3.5 text-[#8F8CB8] transition ${open ? "rotate-180" : ""}`} />
        </button>

        <button
          type="button"
          onClick={onOpenWallet}
          aria-label="Add INR balance"
          className="touch-target flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#7C83FF] to-[#A855F7] text-white shadow-[0_6px_16px_rgba(124,131,255,0.35)] gaming-glow-btn"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 mt-2 z-50 w-60 rounded-2xl border border-white/10 bg-[#1B1744] p-3.5 shadow-2xl space-y-2.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8F8CB8]">
              Real Money INR Wallet
            </div>
            <div className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#8F8CB8]">Deposit Balance</span>
                <span className="font-numbers font-bold text-white">
                  {formatInr(profile.depositBalance || 0)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#8F8CB8]">Winning Balance</span>
                <span className="font-numbers font-bold text-[#22C55E]">
                  {formatInr(profile.winningBalance || 0)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#8F8CB8]">Bonus Balance</span>
                <span className="font-numbers font-bold text-[#FFC933]">
                  {formatInr(profile.bonusBalance || 0)}
                </span>
              </div>
            </div>
            <div className="pt-2 border-t border-white/[0.06] flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onOpenWallet();
                }}
                className="flex-1 rounded-xl bg-[#241F57] py-2 text-[11px] font-bold text-white hover:bg-[#7C83FF] transition"
              >
                Open Wallet
              </button>
              {onClaimDaily && (
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onClaimDaily();
                  }}
                  className="flex-1 rounded-xl bg-[#FFC933] py-2 text-[11px] font-bold text-[#0D0B24]"
                >
                  Daily Bonus
                </button>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
