import React from "react";

interface Props {
  children: React.ReactNode;
  interactive?: boolean;
  className?: string;
  onClick?: () => void;
}

export function GamingCard({ children, interactive = false, className = "", onClick }: Props) {
  return (
    <div
      onClick={onClick}
      className={`${interactive ? "gaming-card-interactive cursor-pointer" : "gaming-card"} ${className}`}
    >
      {children}
    </div>
  );
}

export function CoinBadgeIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="arenoraCoinGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFE875" />
          <stop offset="55%" stopColor="#FFC933" />
          <stop offset="100%" stopColor="#E69500" />
        </linearGradient>
      </defs>
      <circle cx="12" cy="12" r="10.5" fill="url(#arenoraCoinGrad)" stroke="#FFF2B2" strokeWidth="1.2" />
      <circle cx="12" cy="12" r="7.4" fill="none" stroke="#B76E00" strokeWidth="1.2" strokeDasharray="2 1.5" />
      <path d="M12 6.8L14.8 12L12 17.2L9.2 12Z" fill="#7A4500" />
    </svg>
  );
}
