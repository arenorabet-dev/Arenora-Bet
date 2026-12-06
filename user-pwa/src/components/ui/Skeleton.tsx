export function Skeleton({ className = "h-12 w-full" }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`skeleton-shimmer rounded-2xl border border-white/[0.04] ${className}`}
    />
  );
}
