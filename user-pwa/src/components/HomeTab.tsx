import { useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Crown,
  Flame,
  Gamepad2,
  Radio,
  Sparkles,
  Trophy,
  Wallet
} from "lucide-react";
import {
  Announcement,
  DEFAULT_GAME_FILTERS,
  GameFilterItem,
  Tournament,
  TournamentRegistration,
  UserProfile,
  formatInr
} from "../types";
import { Chip } from "./ui/Chip";
import { RecentActivityTicker } from "./ui/RecentActivityTicker";
import { TournamentRow } from "./ui/TournamentRow";

export type PlayGameSection = "BIG_SMALL" | "COLOR_PREDICTION" | "NUMBER_DRAW";

interface Props {
  profile: UserProfile;
  announcements: Announcement[];
  tournaments: Tournament[];
  registrations: TournamentRegistration[];
  gameFilters: GameFilterItem[];
  onNavigateTournaments: (
    filterGame?: string,
    pill?: "LIVE" | "UPCOMING" | "POPULAR" | "COMPLETED"
  ) => void;
  onOpenMiniGame: (game?: PlayGameSection) => void;
  onOpenRank: (section?: "TOP" | "STATS" | "WEEKLY") => void;
  onOpenWallet: () => void;
  onOpenTournamentDetail: (t: Tournament) => void;
  onQuickJoinTournament: (t: Tournament) => void;
  onToggleFavorite: (tId: string) => void;
}

export function HomeTab({
  profile,
  announcements,
  tournaments,
  registrations,
  gameFilters,
  onNavigateTournaments,
  onOpenMiniGame,
  onOpenRank,
  onOpenWallet,
  onOpenTournamentDetail,
  onQuickJoinTournament,
  onToggleFavorite
}: Props) {
  const [activeChip, setActiveChip] = useState<string>("TOURNAMENTS");
  const [selectedGameFilter, setSelectedGameFilter] = useState<string>("ALL");
  const [bannerIdx, setBannerIdx] = useState(0);

  const activeBanners = announcements.filter((a) => a.active);
  const carouselSlides =
    activeBanners.length > 0
      ? activeBanners.map((b) => ({
          id: b.id,
          badge: b.bannerType || "OFFER",
          title: b.title,
          message: b.message,
          imageBase64: b.imageBase64,
          ctaLabel:
            b.bannerType === "TOURNAMENT"
              ? "View Rooms"
              : b.bannerType === "WALLET"
                ? "Add INR"
                : "Play Now",
          action: () =>
            b.bannerType === "TOURNAMENT"
              ? onNavigateTournaments()
              : b.bannerType === "WALLET"
                ? onOpenWallet()
                : onOpenMiniGame()
        }))
      : [
          {
            id: "arena_welcome",
            badge: "REAL INR ARENA",
            title: "Free Fire Custom Rooms • Real INR Rewards",
            message:
              "Join solo, duo & squad rooms or play Color Win 3-Min, Big/Small & Gali/Disawar with UPI & Crypto wallet.",
            imageBase64: "",
            ctaLabel: "Deposit INR",
            action: onOpenWallet
          }
        ];

  useEffect(() => {
    if (carouselSlides.length <= 1) return;
    const t = window.setInterval(() => {
      setBannerIdx((prev) => (prev + 1) % carouselSlides.length);
    }, 4500);
    return () => window.clearInterval(t);
  }, [carouselSlides.length]);

  const currentSlide = carouselSlides[bannerIdx % carouselSlides.length];
  const favorites = profile.favoriteTournaments || [];
  const activeFilters = (gameFilters.length > 0 ? gameFilters : DEFAULT_GAME_FILTERS).filter(
    (g) => g.active
  );

  // Deduplicate between Top Picks (LIVE + featured) and Upcoming Tournaments
  const liveAndUpcoming = tournaments.filter((t) => t.status === "UPCOMING" || t.status === "LIVE");
  const topPicks = [...liveAndUpcoming]
    .sort((a, b) => {
      if (a.status === "LIVE" && b.status !== "LIVE") return -1;
      if (b.status === "LIVE" && a.status !== "LIVE") return 1;
      return b.prizePool - a.prizePool;
    })
    .slice(0, 3);
  const topPickIds = new Set(topPicks.map((t) => t.id));

  const remainingUpcoming = liveAndUpcoming.filter((t) => {
    if (selectedGameFilter === "ALL" && liveAndUpcoming.length > topPicks.length && topPickIds.has(t.id)) {
      return false;
    }
    if (selectedGameFilter === "ALL") return !topPickIds.has(t.id);
    const gName = (t.gameName || "Free Fire").toLowerCase();
    return gName.includes(selectedGameFilter.toLowerCase());
  });

  return (
    <div className="space-y-5">
      {/* Horizontal Scroll Chips Menu */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        <Chip
          label="Tournaments"
          icon={<Trophy className="h-3.5 w-3.5" />}
          active={activeChip === "TOURNAMENTS"}
          onClick={() => {
            setActiveChip("TOURNAMENTS");
            onNavigateTournaments();
          }}
        />
        <Chip
          label="Live"
          icon={<Radio className="h-3.5 w-3.5 text-[#22C55E]" />}
          active={activeChip === "LIVE"}
          onClick={() => {
            setActiveChip("LIVE");
            onNavigateTournaments(undefined, "LIVE");
          }}
        />
        <Chip
          label="Mini Games"
          icon={<Gamepad2 className="h-3.5 w-3.5" />}
          active={activeChip === "GAMES"}
          onClick={() => {
            setActiveChip("GAMES");
            onOpenMiniGame();
          }}
        />
        <Chip
          label="Rank"
          icon={<Crown className="h-3.5 w-3.5 text-[#FFC933]" />}
          active={activeChip === "RANK"}
          onClick={() => {
            setActiveChip("RANK");
            onOpenRank("TOP");
          }}
        />
        <Chip
          label="INR Wallet"
          icon={<Wallet className="h-3.5 w-3.5 text-[#22C55E]" />}
          active={activeChip === "WALLET"}
          onClick={() => {
            setActiveChip("WALLET");
            onOpenWallet();
          }}
        />
      </div>

      {/* Hero Banner Carousel */}
      <div className="relative overflow-hidden rounded-2xl border border-[#7C83FF]/30 bg-gradient-to-br from-[#241F57] via-[#1B1744] to-[#15123A] shadow-2xl">
        {currentSlide.imageBase64 && (
          <img
            src={`data:image/jpeg;base64,${currentSlide.imageBase64}`}
            alt={currentSlide.title}
            className="h-36 w-full object-cover opacity-85"
          />
        )}
        <div className="p-4 flex items-center justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#7C83FF]/20 border border-[#7C83FF]/40 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#7C83FF]">
              <Sparkles className="h-3 w-3 text-[#FFC933]" />
              {currentSlide.badge}
            </span>
            <h2 className="font-display text-base font-extrabold text-white truncate">
              {currentSlide.title}
            </h2>
            <p className="text-xs text-[#8F8CB8] line-clamp-2">{currentSlide.message}</p>
          </div>
          <button
            type="button"
            onClick={currentSlide.action}
            className="touch-target shrink-0 rounded-xl bg-gradient-to-r from-[#FFC933] to-[#F59E0B] px-4 py-2.5 font-display text-xs font-black text-[#0D0B24] shadow-[0_6px_18px_rgba(255,201,51,0.35)] gaming-glow-btn"
          >
            {currentSlide.ctaLabel}
          </button>
        </div>

        {carouselSlides.length > 1 && (
          <div className="flex items-center justify-between px-4 pb-3">
            <div className="flex items-center gap-1.5">
              {carouselSlides.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  aria-label={`Banner slide ${idx + 1}`}
                  onClick={() => setBannerIdx(idx)}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === bannerIdx % carouselSlides.length ? "w-6 bg-[#FFC933]" : "w-1.5 bg-white/25"
                  }`}
                />
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Previous banner"
                onClick={() =>
                  setBannerIdx((prev) => (prev - 1 + carouselSlides.length) % carouselSlides.length)
                }
                className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#0D0B24]/60 text-white hover:bg-[#7C83FF]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Next banner"
                onClick={() => setBannerIdx((prev) => (prev + 1) % carouselSlides.length)}
                className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#0D0B24]/60 text-white hover:bg-[#7C83FF]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Live Public Activity Ticker */}
      <RecentActivityTicker />

      {/* Top Picks Horizontal Scroll Cards */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-sm font-extrabold tracking-wide text-white flex items-center gap-1.5">
            <Flame className="h-4 w-4 text-[#FFC933]" />
            <span>Featured Rooms</span>
          </h3>
          <button
            type="button"
            onClick={() => onNavigateTournaments()}
            className="text-xs font-semibold text-[#7C83FF] hover:underline"
          >
            View All
          </button>
        </div>

        {topPicks.length === 0 ? (
          <div className="gaming-card p-5 text-center text-xs text-[#8F8CB8]">
            No active Free Fire custom rooms posted yet. Check back shortly!
          </div>
        ) : (
          <div className="flex gap-3 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-1">
            {topPicks.map((t) => {
              const fillPct =
                t.maxSlots > 0 ? Math.min(100, Math.round((t.filledSlots / t.maxSlots) * 100)) : 0;
              const isJoined = registrations.some((r) => r.tournamentId === t.id);
              return (
                <div
                  key={t.id}
                  onClick={() => onOpenTournamentDetail(t)}
                  className="gaming-card-interactive snap-start shrink-0 w-64 p-3.5 space-y-2.5 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-lg bg-[#241F57] px-2 py-0.5 text-[10px] font-bold text-[#7C83FF]">
                      {t.gameName || "Free Fire"}
                    </span>
                    <span className="rounded-lg bg-[#15123A] px-2 py-0.5 text-[10px] font-bold text-[#FFC933]">
                      {t.status === "LIVE" ? "LIVE • " : ""}
                      {t.mode}
                    </span>
                  </div>
                  <div>
                    <div className="font-display text-sm font-bold text-white truncate">
                      {t.title}
                    </div>
                    <div className="text-[11px] text-[#8F8CB8] truncate">
                      {t.mapName} &bull; {t.startTimeLabel}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#15123A] p-2 text-xs">
                    <div>
                      <div className="text-[10px] text-[#8F8CB8]">Entry</div>
                      <div className="font-numbers font-bold text-white">
                        {t.entryFee === 0 ? "FREE" : formatInr(t.entryFee)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#8F8CB8]">Prize Pool</div>
                      <div className="font-numbers font-bold text-[#FFC933]">
                        {formatInr(t.prizePool)}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex-1">
                      <div className="flex justify-between text-[10px] text-[#8F8CB8] mb-1">
                        <span>Slots</span>
                        <span className="font-numbers font-bold text-white">
                          {t.filledSlots}/{t.maxSlots}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-[#15123A] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#7C83FF] to-[#A855F7]"
                          style={{ width: `${fillPct}%` }}
                        />
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (isJoined || t.status !== "UPCOMING") onOpenTournamentDetail(t);
                        else onQuickJoinTournament(t);
                      }}
                      className="rounded-xl bg-[#7C83FF] px-3 py-1.5 font-display text-[10px] font-extrabold text-white"
                    >
                      {isJoined ? "VIEW" : "JOIN"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Category Tiles Grid (2 Big + 4 Small) */}
      <section className="space-y-2.5">
        <h3 className="font-display text-sm font-extrabold tracking-wide text-white">
          Arena Modes
        </h3>
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onNavigateTournaments("Free Fire")}
            className="gaming-card-interactive relative overflow-hidden p-4 text-left bg-gradient-to-br from-[#241F57] via-[#1B1744] to-[#2B1648] min-h-[108px] flex flex-col justify-between"
          >
            <svg viewBox="0 0 64 64" className="absolute -right-2 -bottom-2 h-20 w-20 opacity-85" aria-hidden="true">
              <defs>
                <linearGradient id="ffFlame3d" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#FFC933" />
                  <stop offset="100%" stopColor="#EF4444" />
                </linearGradient>
              </defs>
              <path
                d="M36 6C36 18 48 22 48 36C48 47 39 56 28 56C17 56 10 47 10 36C10 26 18 19 22 14C22 21 26 24 29 24C27 17 31 11 36 6Z"
                fill="url(#ffFlame3d)"
              />
            </svg>
            <span className="rounded-full bg-[#FFC933]/15 px-2.5 py-0.5 text-[10px] font-bold text-[#FFC933] w-fit">
              CUSTOM ROOMS
            </span>
            <div>
              <div className="font-display text-base font-black text-white">FREE FIRE</div>
              <div className="text-[11px] text-[#8F8CB8]">Solo • Duo • Squad</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onOpenMiniGame()}
            className="gaming-card-interactive relative overflow-hidden p-4 text-left bg-gradient-to-br from-[#241F57] via-[#1B1744] to-[#1A2D64] min-h-[108px] flex flex-col justify-between"
          >
            <svg viewBox="0 0 64 64" className="absolute -right-1 -bottom-1 h-20 w-20 opacity-85" aria-hidden="true">
              <defs>
                <linearGradient id="pad3d" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#7C83FF" />
                  <stop offset="100%" stopColor="#A855F7" />
                </linearGradient>
              </defs>
              <rect x="10" y="20" width="44" height="26" rx="13" fill="url(#pad3d)" />
              <circle cx="22" cy="33" r="4" fill="#FFFFFF" />
              <circle cx="42" cy="30" r="2.5" fill="#FFC933" />
              <circle cx="46" cy="36" r="2.5" fill="#22C55E" />
            </svg>
            <span className="rounded-full bg-[#7C83FF]/20 px-2.5 py-0.5 text-[10px] font-bold text-[#7C83FF] w-fit">
              3 LIVE INR GAMES
            </span>
            <div>
              <div className="font-display text-base font-black text-white">MINI GAMES</div>
              <div className="text-[11px] text-[#8F8CB8]">Color • Big/Small • Jodi</div>
            </div>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <button
            type="button"
            onClick={() => onNavigateTournaments(undefined, "LIVE")}
            className="gaming-card-interactive p-3 text-left flex items-center gap-2.5 bg-gradient-to-br from-[#1B1744] to-[#13292D]"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#22C55E]/20 text-[#22C55E]">
              <Radio className="h-4 w-4" />
            </span>
            <div>
              <div className="font-display text-xs font-bold text-white">LIVE</div>
              <div className="text-[10px] text-[#8F8CB8]">Active rooms</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTournaments()}
            className="gaming-card-interactive p-3 text-left flex items-center gap-2.5 bg-gradient-to-br from-[#1B1744] to-[#241F57]"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#7C83FF]/20 text-[#7C83FF]">
              <Trophy className="h-4 w-4" />
            </span>
            <div>
              <div className="font-display text-xs font-bold text-white">BRACKETS</div>
              <div className="text-[10px] text-[#8F8CB8]">All leagues</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onOpenRank("TOP")}
            className="gaming-card-interactive p-3 text-left flex items-center gap-2.5 bg-gradient-to-br from-[#1B1744] to-[#2D1B4E]"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFC933]/20 text-[#FFC933]">
              <Crown className="h-4 w-4" />
            </span>
            <div>
              <div className="font-display text-xs font-bold text-white">RANKINGS</div>
              <div className="text-[10px] text-[#8F8CB8]">Top winners</div>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenWallet}
            className="gaming-card-interactive p-3 text-left flex items-center gap-2.5 bg-gradient-to-br from-[#1B1744] to-[#182924]"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#22C55E]/20 text-[#22C55E]">
              <Wallet className="h-4 w-4" />
            </span>
            <div>
              <div className="font-display text-xs font-bold text-white">INR WALLET</div>
              <div className="text-[10px] text-[#8F8CB8]">UPI &amp; Crypto</div>
            </div>
          </button>
        </div>
      </section>

      {/* Upcoming Tournaments (Non-Duplicate Remaining List) */}
      {(remainingUpcoming.length > 0 || selectedGameFilter !== "ALL") && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-extrabold tracking-wide text-white">
              More Upcoming Rooms
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTournaments()}
              className="text-xs font-semibold text-[#7C83FF] hover:underline"
            >
              See All
            </button>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            <Chip
              label="All Games"
              active={selectedGameFilter === "ALL"}
              onClick={() => setSelectedGameFilter("ALL")}
            />
            {activeFilters.map((gf) => (
              <Chip
                key={gf.id}
                label={gf.name}
                badge={gf.badge}
                active={selectedGameFilter.toLowerCase() === gf.name.toLowerCase()}
                onClick={() => setSelectedGameFilter(gf.name)}
              />
            ))}
          </div>

          {remainingUpcoming.length === 0 ? (
            <div className="gaming-card p-6 text-center text-xs text-[#8F8CB8]">
              No additional matches for {selectedGameFilter}.
            </div>
          ) : (
            <div className="space-y-2.5">
              {remainingUpcoming.slice(0, 6).map((t) => (
                <TournamentRow
                  key={t.id}
                  tournament={t}
                  isJoined={registrations.some((r) => r.tournamentId === t.id)}
                  isFavorite={favorites.includes(t.id)}
                  onToggleFavorite={() => onToggleFavorite(t.id)}
                  onOpenDetail={() => onOpenTournamentDetail(t)}
                  onQuickJoin={() => onQuickJoinTournament(t)}
                />
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
