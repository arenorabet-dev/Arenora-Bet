import { UserProfile } from "../types";
import { AvatarDisplay } from "./ui/AvatarDisplay";
import { CoinPill } from "./ui/CoinPill";

interface HeaderBarProps {
  profile: UserProfile;
  onOpenHome: () => void;
  onOpenWallet: () => void;
  onOpenProfile: () => void;
  onClaimDaily: () => void;
}

export function HeaderBar({
  profile,
  onOpenHome,
  onOpenWallet,
  onOpenProfile,
  onClaimDaily
}: HeaderBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-[#0D0B24]/90 backdrop-blur-md safe-top">
      <div className="mx-auto max-w-2xl lg:max-w-5xl px-4 py-2.5 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onOpenHome}
          className="flex items-center gap-2.5 text-left min-w-0"
        >
          <img
            src="/logo.webp"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).src = "/logo.png";
            }}
            alt="Arenora Bet"
            className="h-9 w-9 rounded-xl border border-[#7C83FF]/40 bg-[#1B1744] object-contain p-0.5 shadow-[0_0_16px_rgba(124,131,255,0.28)] shrink-0"
          />
          <div className="leading-tight min-w-0">
            <div className="font-display text-sm font-black tracking-wider text-white">
              ARENORA
            </div>
            <div className="flex items-center gap-1.5 text-[10px] font-medium text-[#8F8CB8] truncate">
              <span className="truncate max-w-[80px]">{profile.name}</span>
              {profile.publicId && (
                <span className="rounded bg-[#241F57] px-1.5 py-0.5 font-numbers text-[9px] font-bold text-[#FFC933]">
                  {profile.publicId}
                </span>
              )}
            </div>
          </div>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          <CoinPill
            profile={profile}
            onOpenWallet={onOpenWallet}
            onClaimDaily={onClaimDaily}
          />

          <button
            type="button"
            onClick={onOpenProfile}
            aria-label="Open player profile"
            className="touch-target rounded-xl border border-[#A855F7]/60 hover:border-[#FFC933] transition shadow-md"
          >
            <AvatarDisplay
              name={profile.name}
              avatarUrl={profile.avatarUrl}
              sizeClass="h-9 w-9"
              textSizeClass="text-xs"
              roundedClass="rounded-xl"
            />
          </button>
        </div>
      </div>
    </header>
  );
}
