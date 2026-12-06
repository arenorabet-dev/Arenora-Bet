import { useEffect, useState } from "react";
import { collection, limit, onSnapshot, orderBy, query } from "firebase/firestore";
import { Radio, Sparkles, Trophy } from "lucide-react";
import { db } from "../../firebase";
import { PublicActivityItem } from "../../types";

export function RecentActivityTicker() {
  const [items, setItems] = useState<PublicActivityItem[]>([]);

  useEffect(() => {
    const q = query(
      collection(db, "public_activity"),
      orderBy("createdAt", "desc"),
      limit(15)
    );
    return onSnapshot(
      q,
      (snap) => {
        setItems(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PublicActivityItem, "id">) }))
        );
      },
      () => {}
    );
  }, []);

  if (items.length === 0) {
    return (
      <div className="flex items-center gap-2 rounded-2xl border border-white/[0.06] bg-[#15123A]/90 px-3 py-2 text-[11px] text-[#8F8CB8]">
        <span className="inline-flex items-center gap-1 rounded-full bg-[#22C55E]/15 px-2 py-0.5 text-[10px] font-bold text-[#22C55E] shrink-0">
          <Radio className="h-3 w-3 animate-pulse" /> LIVE FEED
        </span>
        <span className="truncate">
          Real-time player joins, game wins &amp; payouts appear here automatically.
        </span>
      </div>
    );
  }

  const loopItems = [...items, ...items];

  return (
    <div className="flex items-center gap-2 overflow-hidden rounded-2xl border border-[#7C83FF]/25 bg-[#15123A]/95 px-2.5 py-2 shadow-inner">
      <span className="inline-flex items-center gap-1 rounded-full bg-[#22C55E]/20 border border-[#22C55E]/40 px-2.5 py-0.5 text-[10px] font-extrabold text-[#22C55E] shrink-0">
        <Radio className="h-3 w-3 animate-pulse" /> LIVE
      </span>
      <div className="relative flex-1 overflow-hidden">
        <div className="ticker-track flex items-center gap-3">
          {loopItems.map((item, idx) => (
            <span
              key={`${item.id}_${idx}`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1B1744] border border-white/[0.06] px-2.5 py-1 text-[11px] whitespace-nowrap"
            >
              {item.category === "TOURNAMENT" ? (
                <Trophy className="h-3 w-3 text-[#FFC933]" />
              ) : (
                <Sparkles className="h-3 w-3 text-[#7C83FF]" />
              )}
              <strong className="font-numbers font-bold text-[#FFC933]">{item.maskedId}</strong>
              <span className="text-white/90">{item.actionText}</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
