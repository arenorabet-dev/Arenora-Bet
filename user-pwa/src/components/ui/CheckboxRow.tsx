import { Check } from "lucide-react";

interface CheckboxRowProps {
  label: string;
  badge?: string;
  checked: boolean;
  onToggle: () => void;
}

export function CheckboxRow({ label, badge, checked, onToggle }: CheckboxRowProps) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className={`touch-target flex w-full items-center justify-between gap-2.5 rounded-xl px-3.5 py-2.5 text-left border transition duration-200 ${
        checked
          ? "border-[#7C83FF]/60 bg-[#241F57] text-white"
          : "border-white/[0.06] bg-[#15123A] text-[#8F8CB8] hover:text-white"
      }`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <span
          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
            checked
              ? "border-[#7C83FF] bg-[#7C83FF] text-white"
              : "border-[#8F8CB8]/50 bg-transparent"
          }`}
        >
          {checked && <Check className="h-3.5 w-3.5 stroke-[3]" />}
        </span>
        <span className="text-xs font-semibold truncate">{label}</span>
      </div>
      {badge && (
        <span className="shrink-0 rounded-md bg-[#0D0B24]/70 px-1.5 py-0.5 text-[10px] font-bold text-[#FFC933]">
          {badge}
        </span>
      )}
    </button>
  );
}
