import { Clock, Star, Users } from "lucide-react";
import { Tournament, formatCoins } from "../../types";

interface Props {
  tournament: Tournament;
  isJoined?: boolean;
  isFavorite?: boolean;
  onToggleFavorite?: () => void;
  onOpenDetail: () => void;
  onQuickJoin: () => void;
}

export function TournamentRow({
  tournament: t,
  isJoined = false,
  isFavorite = false,
  onToggleFavorite,
  onOpenDetail,
  onQuickJoin
}: Props) {
  const isFull = t.filledSlots >= t.maxSlots;
  const fillPct = t.maxSlots > 0 ? Math.min(100, Math.round((t.filledSlots / t.maxSlots) * 100)) : 0;

  return (
    <div className="gaming-card-interactive p-3.5 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onOpenDetail}
          className="min-w-0 flex-1 text-left"
        >
          <div className="flex items-center gap-2">
            {t.status === "LIVE" && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#22C55E]/15 px-2 py-0.5 text-[10px] font-bold text-[#22C55E] border border-[#22C55E]/30">
                <span className="h-1.5 w-1.5 rounded-full bg-[#22C55E] animate-pulse" />
                Match Live
              </span>
            )}
            {t.status === "ENDED" && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FFC933]/15 px-2 py-0.5 text-[10px] font-bold text-[#FFC933] border border-[#FFC933]/35">
                Result Declaration
              </span>
            )}
            <span className="rounded-md bg-[#241F57] px-2 py-0.5 text-[10px] font-semibold text-[#7C83FF]">
              {t.gameName || "Free Fire"} &bull; {t.mode}
            </span>
          </div>
          <div className="mt-1 font-display text-sm font-bold text-white truncate">
            {t.title}
          </div>
          <div className="text-[11px] text-[#8F8CB8] truncate">
            {t.mapName} &bull; {t.roomReleased ? "Room ID Open" : "Room ID soon"}
          </div>
        </button>

        {/* Right 3 rounded pill buttons: [Entry] [Prize] [JOIN NOW] */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="rounded-xl bg-[#15123A] border border-white/[0.06] px-2 py-1.5 text-center min-w-[54px]">
            <div className="text-[9px] uppercase text-[#8F8CB8]">Entry</div>
            <div className="font-numbers text-xs font-bold text-white">
              {t.entryFee === 0 ? "FREE" : formatCoins(t.entryFee)}
            </div>
          </div>

          <div className="rounded-xl bg-[#15123A] border border-[#FFC933]/25 px-2 py-1.5 text-center min-w-[58px]">
            <div className="text-[9px] uppercase text-[#8F8CB8]">Prize</div>
            <div className="font-numbers text-xs font-bold text-[#FFC933]">
              {formatCoins(t.prizePool)}
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (isJoined || t.status !== "UPCOMING" || isFull) onOpenDetail();
              else onQuickJoin();
            }}
            className={`touch-target rounded-xl px-3 py-2 font-display text-[11px] font-extrabold tracking-wide transition ${
              isJoined
                ? "bg-[#22C55E]/20 text-[#22C55E] border border-[#22C55E]/40"
                : isFull || t.status !== "UPCOMING"
                  ? "bg-[#241F57] text-[#8F8CB8]"
                  : "bg-gradient-to-r from-[#7C83FF] to-[#A855F7] text-white gaming-glow-btn"
            }`}
          >
            {isJoined ? "JOINED" : isFull ? "FULL" : t.status !== "UPCOMING" ? "VIEW" : "JOIN NOW"}
          </button>
        </div>
      </div>

      {/* Bottom meta row: slots bar, countdown & favorite star */}
      <div className="flex items-center justify-between gap-3 pt-1 border-t border-white/[0.05]">
        <div className="flex-1 flex items-center gap-2 min-w-0">
          <Users className="h-3.5 w-3.5 text-[#7C83FF] shrink-0" />
          <div className="h-1.5 flex-1 max-w-[110px] rounded-full bg-[#15123A] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#7C83FF] to-[#A855F7]"
              style={{ width: `${fillPct}%` }}
            />
          </div>
          <span className="font-numbers text-xs font-bold text-white">
            {t.filledSlots}/{t.maxSlots}
          </span>
        </div>

        <div className="flex items-center gap-2 text-[11px] text-[#8F8CB8]">
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3 w-3 text-[#FFC933]" />
            {t.startTimeLabel}
          </span>
          {onToggleFavorite && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleFavorite();
              }}
              aria-label={isFavorite ? "Remove from favorites" : "Add to favorites"}
              className="flex h-8 w-8 items-center justify-center rounded-lg hover:bg-[#241F57] transition"
            >
              <Star
                className={`h-4 w-4 ${
                  isFavorite ? "fill-[#FFC933] text-[#FFC933]" : "text-[#8F8CB8]"
                }`}
              />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
