interface PillTabItem<T extends string> {
  id: T;
  label: string;
  dotColor?: "success" | "gold" | "primary";
}

interface Props<T extends string> {
  items: PillTabItem<T>[];
  value: T;
  onChange: (val: T) => void;
  className?: string;
}

export function PillTab<T extends string>({ items, value, onChange, className = "" }: Props<T>) {
  return (
    <div
      className={`flex items-center gap-1.5 rounded-2xl bg-[#15123A] p-1 border border-white/[0.06] overflow-x-auto no-scrollbar ${className}`}
    >
      {items.map((item) => {
        const active = value === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onChange(item.id)}
            className={`touch-target flex-1 min-w-[78px] inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition duration-200 whitespace-nowrap ${
              active
                ? "bg-[#7C83FF] text-white shadow-[0_6px_16px_rgba(124,131,255,0.35)]"
                : "text-[#8F8CB8] hover:text-white hover:bg-[#1B1744]"
            }`}
          >
            {item.dotColor === "success" && (
              <span className="h-2 w-2 rounded-full bg-[#22C55E] animate-pulse" />
            )}
            {item.dotColor === "gold" && (
              <span className="h-2 w-2 rounded-full bg-[#FFC933]" />
            )}
            <span>{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}
