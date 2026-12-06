import { useEffect } from "react";
import { Sparkles } from "lucide-react";
import { PlatformConfig } from "../../types";
import { DEFAULT_CSS_VARS, resolveActiveFestival } from "../../utils/festivalThemes";

const PARTICLE_SLOTS = [
  { left: "6%", delay: "0s", dur: "9s", size: 10 },
  { left: "16%", delay: "1.8s", dur: "11s", size: 8 },
  { left: "27%", delay: "0.9s", dur: "8.5s", size: 11 },
  { left: "39%", delay: "2.4s", dur: "10.5s", size: 9 },
  { left: "51%", delay: "0.4s", dur: "9.5s", size: 12 },
  { left: "64%", delay: "3.1s", dur: "11.5s", size: 8 },
  { left: "75%", delay: "1.2s", dur: "8.8s", size: 10 },
  { left: "86%", delay: "2.7s", dur: "10.2s", size: 11 },
  { left: "94%", delay: "0.7s", dur: "9.2s", size: 9 }
];

export function FestivalOverlay({ platformConfig }: { platformConfig: PlatformConfig | null }) {
  const theme = resolveActiveFestival(platformConfig);

  useEffect(() => {
    const root = document.documentElement;
    const vars = theme.id === "DEFAULT" ? DEFAULT_CSS_VARS : theme.cssVars;
    (Object.entries(vars) as [string, string][]).forEach(([k, v]) => {
      root.style.setProperty(k, v);
    });
  }, [theme]);

  if (theme.id === "DEFAULT") return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-10 overflow-hidden"
    >
      <style>{`
        @keyframes festivalFloat {
          0% { transform: translateY(-10vh) rotate(0deg); opacity: 0; }
          15% { opacity: 0.55; }
          85% { opacity: 0.45; }
          100% { transform: translateY(105vh) rotate(240deg); opacity: 0; }
        }
        .festival-particle {
          position: absolute;
          top: -8vh;
          animation: festivalFloat linear infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .festival-particle { animation: none !important; opacity: 0.18; top: 12vh; }
        }
      `}</style>
      {PARTICLE_SLOTS.map((p, idx) => {
        const fill = idx % 2 === 0 ? theme.particleColor : theme.secondaryColor;
        return (
          <svg
            key={idx}
            width={p.size}
            height={p.size}
            viewBox="0 0 16 16"
            className="festival-particle"
            style={{
              left: p.left,
              animationDelay: p.delay,
              animationDuration: p.dur
            }}
          >
            {theme.particleKind === "star" || theme.particleKind === "sparkle" ? (
              <path
                d="M8 0L9.8 5.8L16 8L9.8 10.2L8 16L6.2 10.2L0 8L6.2 5.8Z"
                fill={fill}
              />
            ) : theme.particleKind === "diya" ? (
              <path
                d="M8 1C10 4 11 6 8 9C5 6 6 4 8 1ZM2 10H14C13 13 10.5 15 8 15C5.5 15 3 13 2 10Z"
                fill={fill}
              />
            ) : theme.particleKind === "snowflake" ? (
              <path
                d="M7 1H9V7H15V9H9V15H7V9H1V7H7V1Z"
                fill={fill}
              />
            ) : (
              <circle cx="8" cy="8" r="5" fill={fill} />
            )}
          </svg>
        );
      })}
    </div>
  );
}

export function FestivalBannerStrip({ platformConfig }: { platformConfig: PlatformConfig | null }) {
  const theme = resolveActiveFestival(platformConfig);
  if (theme.id === "DEFAULT") return null;
  const text = (platformConfig?.festivalBannerText || "").trim() || theme.defaultBannerText;
  if (!text) return null;

  return (
    <div
      className="rounded-2xl border px-3.5 py-2 flex items-center gap-2 text-xs font-semibold text-white shadow-md"
      style={{
        borderColor: `${theme.particleColor}55`,
        background: `linear-gradient(90deg, ${theme.particleColor}24, ${theme.secondaryColor}1F)`
      }}
    >
      <Sparkles className="h-4 w-4 shrink-0" style={{ color: theme.particleColor }} />
      <span className="rounded bg-black/30 px-1.5 py-0.5 font-display text-[9px] font-black tracking-wider">
        {theme.badgeText}
      </span>
      <span className="truncate">{text}</span>
    </div>
  );
}
