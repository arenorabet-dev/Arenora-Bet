import { PlatformConfig } from "../../types";
import { resolveActiveFestival } from "../../utils/festivalThemes";

export function SplashScreen({
  subtitle = "Esports & Mini-Games Arena",
  platformConfig = null
}: {
  subtitle?: string;
  platformConfig?: PlatformConfig | null;
}) {
  const fest = resolveActiveFestival(platformConfig);

  return (
    <div className="min-h-screen arena-bg flex flex-col items-center justify-center p-6 text-center space-y-6">
      <div className="relative flex items-center justify-center">
        <div className="h-32 w-32 rounded-3xl border border-[#7C83FF]/50 bg-[#1B1744] p-2 splash-pulse flex items-center justify-center">
          <img
            src="/logo.webp"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).src = "/logo.png";
            }}
            alt="Arenora Bet"
            className="h-full w-full rounded-2xl object-contain"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <h1 className="font-display text-2xl font-black tracking-widest text-white">
          ARENORA <span className="text-[#FFC933]">BET</span>
        </h1>
        <p className="text-xs font-medium text-[#8F8CB8]">{subtitle}</p>
        {fest.id !== "DEFAULT" && (
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FFC933]/15 border border-[#FFC933]/40 px-3 py-0.5 text-[10px] font-bold text-[#FFC933]">
            {fest.badgeText} EDITION
          </div>
        )}
      </div>

      <div className="w-48 h-1.5 rounded-full bg-[#1B1744] overflow-hidden border border-white/[0.06]">
        <div className="loading-bar-fill h-full rounded-full bg-gradient-to-r from-[#7C83FF] via-[#A855F7] to-[#FFC933]" />
      </div>
    </div>
  );
}
