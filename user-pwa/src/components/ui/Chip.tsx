import React from "react";

interface ChipProps {
  label: string;
  icon?: React.ReactNode;
  active?: boolean;
  onClick?: () => void;
  badge?: string;
}

export function Chip({ label, icon, active = false, onClick, badge }: ChipProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`touch-target shrink-0 inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition duration-200 border ${
        active
          ? "bg-gradient-to-r from-[#7C83FF] to-[#A855F7] text-white border-[#7C83FF] shadow-[0_6px_18px_rgba(124,131,255,0.35)]"
          : "bg-[#1B1744] text-[#8F8CB8] border-white/[0.06] hover:text-white hover:border-[#7C83FF]/40"
      }`}
    >
      {icon && <span className="shrink-0">{icon}</span>}
      <span className="whitespace-nowrap">{label}</span>
      {badge && (
        <span
          className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
            active ? "bg-white/20 text-white" : "bg-[#241F57] text-[#FFC933]"
          }`}
        >
          {badge}
        </span>
      )}
    </button>
  );
}
