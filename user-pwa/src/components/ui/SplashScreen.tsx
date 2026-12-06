export function SplashScreen({ subtitle = "Esports & Mini-Games Arena" }: { subtitle?: string }) {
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
      </div>

      <div className="w-48 h-1.5 rounded-full bg-[#1B1744] overflow-hidden border border-white/[0.06]">
        <div className="loading-bar-fill h-full rounded-full bg-gradient-to-r from-[#7C83FF] via-[#A855F7] to-[#FFC933]" />
      </div>
    </div>
  );
}
