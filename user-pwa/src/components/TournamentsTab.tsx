import { useEffect, useState } from "react";
import { Calendar, ChevronDown, ChevronUp, Filter, Search, Trophy } from "lucide-react";
import {
  DEFAULT_GAME_FILTERS,
  GameFilterItem,
  Tournament,
  TournamentRegistration,
  UserProfile
} from "../types";
import { Chip } from "./ui/Chip";
import { PillTab } from "./ui/PillTab";
import { TournamentRow } from "./ui/TournamentRow";
import { SelectGamesModal } from "./SelectGamesModal";

const STORAGE_KEY = "arenora_selected_games";

interface Props {
  tournaments: Tournament[];
  registrations: TournamentRegistration[];
  profile: UserProfile;
  gameFilters: GameFilterItem[];
  initialPill?: "LIVE" | "UPCOMING" | "POPULAR" | "COMPLETED";
  initialGameFilter?: string;
  onOpenDetail: (t: Tournament) => void;
  onQuickJoin: (t: Tournament) => void;
  onToggleFavorite: (tId: string) => void;
}

export function TournamentsTab({
  tournaments,
  registrations,
  profile,
  gameFilters,
  initialPill = "UPCOMING",
  initialGameFilter,
  onOpenDetail,
  onQuickJoin,
  onToggleFavorite
}: Props) {
  const [subTab, setSubTab] = useState<"EVENT" | "RESULTS" | "CALENDAR">("EVENT");
  const [pillTab, setPillTab] = useState<"LIVE" | "UPCOMING" | "POPULAR" | "COMPLETED">(initialPill);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [filterOpen, setFilterOpen] = useState(false);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [selectedChip, setSelectedChip] = useState<string>(initialGameFilter || "ALL");

  const availableGames = (gameFilters.length > 0 ? gameFilters : DEFAULT_GAME_FILTERS).filter((g) => g.active);

  const [selectedModalIds, setSelectedModalIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (initialPill) setPillTab(initialPill);
  }, [initialPill]);

  useEffect(() => {
    if (initialGameFilter) setSelectedChip(initialGameFilter);
  }, [initialGameFilter]);

  function applyModalFilters(nextIds: string[]) {
    setSelectedModalIds(nextIds);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextIds));
    } catch {
      // Ignore private browsing quota errors
    }
  }

  const favorites = profile.favoriteTournaments || [];

  const filtered = tournaments.filter((t) => {
    const gName = (t.gameName || "Free Fire").toLowerCase();
    if (subTab === "RESULTS") {
      if (t.status !== "COMPLETED" && t.status !== "ENDED") return false;
    } else if (pillTab === "LIVE" && t.status !== "LIVE" && t.status !== "ENDED") {
      return false;
    } else if (pillTab === "UPCOMING" && t.status !== "UPCOMING") {
      return false;
    } else if (pillTab === "COMPLETED" && t.status !== "COMPLETED") {
      return false;
    } else if (pillTab === "POPULAR" && t.status === "CANCELLED") {
      return false;
    }

    if (selectedChip !== "ALL" && !gName.includes(selectedChip.toLowerCase())) {
      return false;
    }

    if (selectedModalIds.length > 0) {
      const selectedNames = availableGames
        .filter((g) => selectedModalIds.includes(g.id))
        .map((g) => g.name.toLowerCase());
      if (selectedNames.length > 0 && !selectedNames.some((n) => gName.includes(n))) {
        return false;
      }
    }

    if (searchText.trim()) {
      const q = searchText.trim().toLowerCase();
      return (
        t.title.toLowerCase().includes(q) ||
        t.mapName.toLowerCase().includes(q) ||
        gName.includes(q)
      );
    }
    return true;
  });

  const sorted =
    pillTab === "POPULAR"
      ? [...filtered].sort((a, b) => b.prizePool - a.prizePool || b.filledSlots - a.filledSlots)
      : filtered;

  // Group tournaments by gameName
  const grouped = sorted.reduce<Record<string, Tournament[]>>((acc, t) => {
    const key = t.gameName || "Free Fire";
    if (!acc[key]) acc[key] = [];
    acc[key].push(t);
    return acc;
  }, {});

  const groupKeys = Object.keys(grouped);

  return (
    <div className="space-y-4">
      {/* Top Sub-tabs + Search/Filter icons */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 rounded-xl bg-[#15123A] p-1 border border-white/[0.06] overflow-x-auto no-scrollbar">
          {(
            [
              { id: "EVENT", label: "Event View" },
              { id: "RESULTS", label: "Results" },
              { id: "CALENDAR", label: "Live Calendar" }
            ] as const
          ).map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setSubTab(st.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition ${
                subTab === st.id ? "bg-[#241F57] text-white" : "text-[#8F8CB8] hover:text-white"
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            aria-label="Search tournaments"
            className="touch-target flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.06] bg-[#1B1744] text-[#8F8CB8] hover:text-white transition"
          >
            <Search className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setFilterOpen(true)}
            aria-label="Open Select Games filter"
            className={`touch-target relative flex h-10 w-10 items-center justify-center rounded-xl border transition ${
              selectedModalIds.length > 0
                ? "border-[#7C83FF] bg-[#7C83FF]/20 text-[#7C83FF]"
                : "border-white/[0.06] bg-[#1B1744] text-[#8F8CB8] hover:text-white"
            }`}
          >
            <Filter className="h-4 w-4" />
            {selectedModalIds.length > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#FFC933] text-[9px] font-black text-[#0D0B24]">
                {selectedModalIds.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {searchOpen && (
        <input
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          placeholder="Search tournament name, map, or game..."
          className="w-full rounded-2xl border border-[#7C83FF]/40 bg-[#1B1744] px-4 py-2.5 text-sm text-white placeholder-[#8F8CB8] outline-none"
        />
      )}

      {/* Pill Tabs */}
      {subTab !== "RESULTS" && (
        <PillTab
          value={pillTab}
          onChange={setPillTab}
          items={[
            { id: "LIVE", label: "Live", dotColor: "success" },
            { id: "UPCOMING", label: "Upcoming" },
            { id: "POPULAR", label: "Popular", dotColor: "gold" },
            { id: "COMPLETED", label: "Completed" }
          ]}
        />
      )}

      {/* Game Icon Chips */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        <Chip
          label="All"
          active={selectedChip === "ALL"}
          onClick={() => setSelectedChip("ALL")}
        />
        {availableGames.map((g) => (
          <Chip
            key={g.id}
            label={g.name}
            badge={g.badge}
            active={selectedChip.toLowerCase() === g.name.toLowerCase()}
            onClick={() => setSelectedChip(g.name)}
          />
        ))}
      </div>

      {/* Calendar View vs Collapsible League Groups */}
      {groupKeys.length === 0 ? (
        <div className="gaming-card p-8 text-center space-y-2">
          <Trophy className="mx-auto h-10 w-10 text-[#7C83FF]/60" />
          <div className="font-display text-sm font-bold text-white">No Tournaments Found</div>
          <p className="text-xs text-[#8F8CB8]">
            Try clearing your filters or check another status tab.
          </p>
        </div>
      ) : subTab === "CALENDAR" ? (
        <div className="space-y-2.5">
          {sorted.map((t) => (
            <div key={t.id} className="gaming-card p-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#241F57] text-[#FFC933]">
                  <Calendar className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <div className="font-display text-xs font-bold text-white truncate">{t.title}</div>
                  <div className="text-[11px] text-[#8F8CB8]">
                    {t.startTimeLabel} &bull; {t.gameName || "Free Fire"} ({t.mode})
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onOpenDetail(t)}
                className="rounded-xl bg-[#7C83FF] px-3 py-1.5 font-display text-[11px] font-bold text-white shrink-0"
              >
                Details
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {groupKeys.map((gName) => {
            const list = grouped[gName];
            const isCollapsed = collapsedGroups[gName] === true;
            return (
              <div key={gName} className="space-y-2">
                <button
                  type="button"
                  onClick={() =>
                    setCollapsedGroups((prev) => ({ ...prev, [gName]: !prev[gName] }))
                  }
                  className="flex w-full items-center justify-between rounded-xl bg-[#15123A] px-3.5 py-2.5 border border-white/[0.06]"
                >
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#7C83FF]" />
                    <span className="font-display text-xs font-extrabold tracking-wide text-white uppercase">
                      {gName}
                    </span>
                    <span className="rounded-full bg-[#241F57] px-2 py-0.5 text-[10px] font-bold text-[#FFC933]">
                      {list.length}
                    </span>
                  </div>
                  {isCollapsed ? (
                    <ChevronDown className="h-4 w-4 text-[#8F8CB8]" />
                  ) : (
                    <ChevronUp className="h-4 w-4 text-[#8F8CB8]" />
                  )}
                </button>

                {!isCollapsed && (
                  <div className="space-y-2.5">
                    {list.map((t) => (
                      <TournamentRow
                        key={t.id}
                        tournament={t}
                        isJoined={registrations.some((r) => r.tournamentId === t.id)}
                        isFavorite={favorites.includes(t.id)}
                        onToggleFavorite={() => onToggleFavorite(t.id)}
                        onOpenDetail={() => onOpenDetail(t)}
                        onQuickJoin={() => onQuickJoin(t)}
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <SelectGamesModal
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        games={availableGames}
        selectedIds={selectedModalIds}
        onApply={applyModalFilters}
      />
    </div>
  );
}
