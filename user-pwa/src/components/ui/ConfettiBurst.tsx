export function Skeleton({ className = "h-16 w-full" }: { className?: string }) {
  return <div className={`skeleton-shimmer rounded-2xl border border-white/[0.04] ${className}`} />;
}

export function ConfettiBurst({ active }: { active: boolean }) {
  if (!active) return null;
  const pieces = [
    { left: "12%", color: "#FFC933", delay: "0ms" },
    { left: "24%", color: "#7C83FF", delay: "70ms" },
    { left: "36%", color: "#22C55E", delay: "120ms" },
    { left: "48%", color: "#A855F7", delay: "40ms" },
    { left: "60%", color: "#FFC933", delay: "100ms" },
    { left: "72%", color: "#7C83FF", delay: "150ms" },
    { left: "84%", color: "#22C55E", delay: "30ms" },
    { left: "92%", color: "#A855F7", delay: "90ms" }
  ];
  return (
    <div className="pointer-events-none fixed inset-x-0 top-16 z-50 h-56 overflow-hidden" aria-hidden="true">
      {pieces.map((p, idx) => (
        <span
          key={idx}
          className="confetti-piece absolute top-0 h-3 w-3 rounded-sm"
          style={{ left: p.left, backgroundColor: p.color, animationDelay: p.delay }}
        />
      ))}
    </div>
  );
}
