import { useEffect, useState } from "react";
import { Award, Calendar, Crosshair, Crown, Medal, Trophy } from "lucide-react";
import {
  LeaderboardEntry,
  Tournament,
  TournamentRegistration,
  UserProfile,
  formatInr
} from "../types";
import { getCurrentWeekKey } from "../utils/avatars";
import { AvatarDisplay } from "./ui/AvatarDisplay";

interface RankTabProps {
  initialSection?: "TOP" | "STATS" | "WEEKLY";
  profile: UserProfile;
  leaderboard: LeaderboardEntry[];
  tournaments: Tournament[];
  registrations: TournamentRegistration[];
}

export function RankTab({
  initialSection = "TOP",
  profile,
  leaderboard,
  tournaments,
  registrations
}: RankTabProps) {
  const [section, setSection] = useState<"TOP" | "STATS" | "WEEKLY">(initialSection);

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  const currentWeek = getCurrentWeekKey();

  const sortedAll = [...leaderboard].sort((a, b) => {
    const diffWin = (b.coinsWon || 0) - (a.coinsWon || 0);
    if (diffWin !== 0) return diffWin;
    const diffMatches = (b.matchesWon || 0) - (a.matchesWon || 0);
    if (diffMatches !== 0) return diffMatches;
    return (b.totalKills || 0) - (a.totalKills || 0);
  });

  const sortedWeekly = [...leaderboard]
    .filter((entry) => entry.weekKey === currentWeek && (entry.weeklyWinnings || 0) > 0)
    .sort((a, b) => {
      const diffWin = (b.weeklyWinnings || 0) - (a.weeklyWinnings || 0);
      if (diffWin !== 0) return diffWin;
      return (b.weeklyKills || 0) - (a.weeklyKills || 0);
    });

  const activeBoard = section === "WEEKLY" ? sortedWeekly : sortedAll;
  const top3 = activeBoard.slice(0, 3);
  const restRows = activeBoard.slice(3);

  // Build Tournament Stats list from real settled registrations
  const tourneyMap = new Map(tournaments.map((t) => [t.id, t]));
  const statRows = [...registrations]
    .filter((r) => (r.position || 0) > 0 || (r.prizeWon || 0) > 0 || (r.kills || 0) > 0)
    .sort((a, b) => {
      const timeDiff = (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0);
      if (timeDiff !== 0) return timeDiff;
      return (b.prizeWon || 0) - (a.prizeWon || 0);
    });

  // Compute current player's rank & summary
  const myIndex = sortedAll.findIndex((p) => p.userId === profile.userId);
  const myWeeklyIndex = sortedWeekly.findIndex((p) => p.userId === profile.userId);
  const myRank =
    section === "WEEKLY"
      ? myWeeklyIndex >= 0
        ? myWeeklyIndex + 1
        : null
      : myIndex >= 0
        ? myIndex + 1
        : null;

  const myPlayed = profile.matchesPlayed || 0;
  const myWon = profile.matchesWon || 0;
  const myWinRate = myPlayed > 0 ? Math.min(100, Math.round((myWon / myPlayed) * 100)) : 0;
  const myWinnings =
    section === "WEEKLY"
      ? profile.weekKey === currentWeek
        ? profile.weeklyWinnings || 0
        : 0
      : profile.coinsWon || 0;
  const myKills =
    section === "WEEKLY"
      ? profile.weekKey === currentWeek
        ? profile.weeklyKills || 0
        : 0
      : profile.totalKills || 0;

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="gaming-card p-4 flex flex-wrap items-center justify-between gap-2 bg-gradient-to-r from-[#1B1744] via-[#241F57] to-[#1B1744]">
        <div className="flex items-center gap-2.5">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-[#FFC933] to-[#F59E0B] flex items-center justify-center text-[#0D0B24] shadow-[0_0_20px_rgba(255,201,51,0.35)]">
            <Crown className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-display text-base font-black text-white">ARENA RANKINGS</h1>
            <p className="text-[11px] text-[#8F8CB8]">
              Top INR winners, tournament placements &amp; weekly leaders ({currentWeek})
            </p>
          </div>
        </div>
        <span className="rounded-full border border-[#FFC933]/40 bg-[#FFC933]/10 px-3 py-1 font-numbers text-xs font-bold text-[#FFC933]">
          {sortedAll.length} Ranked
        </span>
      </div>

      {/* 3 Sub-Tabs */}
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-[#15123A] p-1 border border-white/[0.06]">
        {(
          [
            { id: "TOP", label: "Top Players", icon: <Crown className="h-3.5 w-3.5" /> },
            { id: "STATS", label: "Tournament Stats", icon: <Trophy className="h-3.5 w-3.5" /> },
            { id: "WEEKLY", label: "This Week", icon: <Calendar className="h-3.5 w-3.5" /> }
          ] as const
        ).map((tabItem) => (
          <button
            key={tabItem.id}
            type="button"
            onClick={() => setSection(tabItem.id)}
            className={`touch-target flex items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-[11px] sm:text-xs font-bold transition ${
              section === tabItem.id
                ? "bg-gradient-to-r from-[#7C83FF] to-[#A855F7] text-white shadow-md"
                : "text-[#8F8CB8] hover:text-white"
            }`}
          >
            {tabItem.icon}
            <span className="truncate">{tabItem.label}</span>
          </button>
        ))}
      </div>

      {/* TOP PLAYERS or THIS WEEK */}
      {section !== "STATS" && (
        <div className="space-y-4">
          {activeBoard.length === 0 ? (
            <div className="gaming-card p-8 text-center space-y-2">
              <Crown className="mx-auto h-8 w-8 text-[#FFC933]/70" />
              <div className="font-display text-sm font-bold text-white">
                {section === "WEEKLY"
                  ? `No settled winnings for ${currentWeek} yet`
                  : "Leaderboard waiting for first winners"}
              </div>
              <p className="text-xs text-[#8F8CB8]">
                Win Free Fire custom rooms or mini-games to climb the Real INR podium!
              </p>
            </div>
          ) : (
            <>
              {/* Podium (#2 Left, #1 Center Elevated, #3 Right) */}
              <div className="grid grid-cols-3 gap-2 sm:gap-3 items-end pt-3">
                {[1, 0, 2].map((podiumIdx) => {
                  const player = top3[podiumIdx];
                  if (!player) {
                    return (
                      <div
                        key={`empty-${podiumIdx}`}
                        className="rounded-2xl border border-dashed border-white/10 bg-[#15123A]/50 p-3 text-center text-[10px] text-[#8F8CB8] h-28 flex items-center justify-center"
                      >
                        Rank #{podiumIdx + 1} Open
                      </div>
                    );
                  }

                  const rankNum = podiumIdx + 1;
                  const winAmount =
                    section === "WEEKLY" ? player.weeklyWinnings || 0 : player.coinsWon || 0;
                  const killsCount =
                    section === "WEEKLY" ? player.weeklyKills || 0 : player.totalKills || 0;

                  const podiumTheme =
                    rankNum === 1
                      ? "border-[#FFC933]/70 bg-gradient-to-b from-[#FFC933]/20 via-[#241F57] to-[#1B1744] pb-4 pt-4 shadow-[0_0_24px_rgba(255,201,51,0.25)]"
                      : rankNum === 2
                        ? "border-slate-300/40 bg-[#1B1744] py-3"
                        : "border-amber-600/40 bg-[#1B1744] py-3";

                  const badgeColor =
                    rankNum === 1
                      ? "bg-[#FFC933] text-[#0D0B24]"
                      : rankNum === 2
                        ? "bg-slate-200 text-[#0D0B24]"
                        : "bg-amber-500 text-[#0D0B24]";

                  return (
                    <div
                      key={player.id}
                      className={`relative rounded-2xl border px-2 text-center flex flex-col items-center ${podiumTheme}`}
                    >
                      {rankNum === 1 && (
                        <div className="mb-1 inline-flex items-center gap-1 rounded-full bg-[#FFC933]/20 px-2 py-0.5 text-[9px] font-extrabold text-[#FFC933]">
                          <Crown className="h-3 w-3" /> #1 CHAMPION
                        </div>
                      )}
                      {rankNum !== 1 && (
                        <div className="mb-1 inline-flex items-center gap-1 text-[10px] font-extrabold text-[#8F8CB8]">
                          <Medal
                            className={`h-3 w-3 ${
                              rankNum === 2 ? "text-slate-300" : "text-amber-500"
                            }`}
                          />
                          #{rankNum}
                        </div>
                      )}

                      <div className="relative">
                        <AvatarDisplay
                          name={player.name}
                          avatarUrl={player.avatarUrl}
                          sizeClass={rankNum === 1 ? "h-14 w-14" : "h-11 w-11"}
                          roundedClass="rounded-2xl"
                          className={
                            rankNum === 1
                              ? "border-2 border-[#FFC933]"
                              : "border border-white/20"
                          }
                        />
                        <span
                          className={`absolute -bottom-1.5 -right-1.5 h-5 w-5 rounded-full font-numbers text-[10px] font-black flex items-center justify-center shadow ${badgeColor}`}
                        >
                          {rankNum}
                        </span>
                      </div>

                      <div className="mt-2.5 w-full truncate font-display text-xs font-extrabold text-white">
                        {player.ign || player.name}
                      </div>
                      {player.publicId && (
                        <div className="mt-0.5 rounded bg-[#15123A] px-1.5 py-0.5 font-numbers text-[9px] font-bold text-[#7C83FF]">
                          {player.publicId}
                        </div>
                      )}
                      <div className="mt-1 font-numbers text-xs font-black text-[#FFC933]">
                        {formatInr(winAmount)}
                      </div>
                      <div className="text-[9px] text-[#8F8CB8]">
                        {player.matchesWon || 0}W &bull; {killsCount} Kills
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Rank 4+ Full Table */}
              {restRows.length > 0 && (
                <div className="gaming-card overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#15123A] text-[10px] uppercase tracking-wider text-[#8F8CB8]">
                        <tr>
                          <th className="px-3 py-2.5">Rank</th>
                          <th className="px-3 py-2.5">Player</th>
                          <th className="px-2.5 py-2.5 text-center">Matches</th>
                          <th className="px-2.5 py-2.5 text-center">Wins</th>
                          <th className="px-2.5 py-2.5 text-center">Kills</th>
                          <th className="px-2.5 py-2.5 text-center">Win %</th>
                          <th className="px-3 py-2.5 text-right">Winnings</th>
                        </tr>
                      </thead>
                      <tbody>
                        {restRows.map((p, i) => {
                          const rankNum = i + 4;
                          const isMe = p.userId === profile.userId;
                          const played = p.matchesPlayed || 0;
                          const won = p.matchesWon || 0;
                          const winRate =
                            played > 0 ? Math.min(100, Math.round((won / played) * 100)) : 0;
                          const winAmt =
                            section === "WEEKLY" ? p.weeklyWinnings || 0 : p.coinsWon || 0;
                          const killsVal =
                            section === "WEEKLY" ? p.weeklyKills || 0 : p.totalKills || 0;

                          return (
                            <tr
                              key={p.id}
                              className={`border-t border-white/[0.05] ${
                                isMe
                                  ? "bg-[#7C83FF]/15"
                                  : i % 2 === 0
                                    ? "bg-[#1B1744]"
                                    : "bg-[#15123A]/60"
                              }`}
                            >
                              <td className="px-3 py-2.5 font-numbers font-black text-[#8F8CB8]">
                                #{rankNum}
                              </td>
                              <td className="px-3 py-2.5">
                                <div className="flex items-center gap-2 min-w-[130px]">
                                  <AvatarDisplay
                                    name={p.name}
                                    avatarUrl={p.avatarUrl}
                                    sizeClass="h-8 w-8"
                                    textSizeClass="text-[11px]"
                                    roundedClass="rounded-lg"
                                  />
                                  <div className="min-w-0">
                                    <div className="font-bold text-white truncate max-w-[110px]">
                                      {p.ign || p.name}
                                      {isMe && (
                                        <span className="ml-1 text-[9px] text-[#FFC933]">(You)</span>
                                      )}
                                    </div>
                                    <div className="font-numbers text-[10px] text-[#7C83FF]">
                                      {p.publicId || "Player"}
                                    </div>
                                  </div>
                                </div>
                              </td>
                              <td className="px-2.5 py-2.5 text-center font-numbers text-white">
                                {played}
                              </td>
                              <td className="px-2.5 py-2.5 text-center font-numbers text-[#22C55E]">
                                {won}
                              </td>
                              <td className="px-2.5 py-2.5 text-center font-numbers text-[#FFC933]">
                                {killsVal}
                              </td>
                              <td className="px-2.5 py-2.5 text-center font-numbers text-[#8F8CB8]">
                                {winRate}%
                              </td>
                              <td className="px-3 py-2.5 text-right font-numbers font-black text-[#FFC933]">
                                {formatInr(winAmt)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* TOURNAMENT STATS */}
      {section === "STATS" && (
        <div className="gaming-card overflow-hidden">
          <div className="border-b border-white/[0.06] bg-[#15123A] px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2 font-display text-xs font-extrabold text-white">
              <Award className="h-4 w-4 text-[#FFC933]" />
              <span>Settled Tournament Placements</span>
            </div>
            <span className="text-[11px] text-[#8F8CB8]">{statRows.length} Results</span>
          </div>

          {statRows.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <Crosshair className="mx-auto h-8 w-8 text-[#7C83FF]/70" />
              <div className="font-display text-sm font-bold text-white">
                No settled tournament results yet
              </div>
              <p className="text-xs text-[#8F8CB8]">
                Final match standings, positions, kills, and INR prizes appear here once Admin
                settles custom rooms.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#15123A]/80 text-[10px] uppercase tracking-wider text-[#8F8CB8]">
                  <tr>
                    <th className="px-3 py-2.5">Pos</th>
                    <th className="px-3 py-2.5">Player (IGN)</th>
                    <th className="px-3 py-2.5">Tournament</th>
                    <th className="px-2.5 py-2.5 text-center">Kills</th>
                    <th className="px-3 py-2.5 text-right">Prize Won</th>
                  </tr>
                </thead>
                <tbody>
                  {statRows.slice(0, 60).map((row, idx) => {
                    const t = tourneyMap.get(row.tournamentId);
                    const isMe = row.userId === profile.userId;
                    const posLabel =
                      row.position && row.position > 0 ? `#${row.position}` : "Ranked";

                    return (
                      <tr
                        key={row.id}
                        className={`border-t border-white/[0.05] ${
                          isMe
                            ? "bg-[#7C83FF]/15"
                            : idx % 2 === 0
                              ? "bg-[#1B1744]"
                              : "bg-[#15123A]/60"
                        }`}
                      >
                        <td className="px-3 py-2.5">
                          <span
                            className={`inline-block rounded-lg px-2 py-0.5 font-numbers text-[11px] font-black ${
                              row.position === 1
                                ? "bg-[#FFC933] text-[#0D0B24]"
                                : row.position === 2
                                  ? "bg-slate-200 text-[#0D0B24]"
                                  : row.position === 3
                                    ? "bg-amber-500 text-[#0D0B24]"
                                    : "bg-[#241F57] text-white"
                            }`}
                          >
                            {posLabel}
                          </span>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-bold text-white">
                            {row.ign}
                            {isMe && <span className="ml-1 text-[10px] text-[#FFC933]">(You)</span>}
                          </div>
                          <div className="text-[10px] text-[#8F8CB8]">{row.userName}</div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-white truncate max-w-[140px]">
                            {t?.title || "Free Fire Match"}
                          </div>
                          <div className="text-[10px] text-[#8F8CB8]">
                            {t ? `${t.mode} • ${t.mapName}` : "Custom Room"}
                          </div>
                        </td>
                        <td className="px-2.5 py-2.5 text-center font-numbers font-bold text-[#7C83FF]">
                          {row.kills || 0}
                        </td>
                        <td className="px-3 py-2.5 text-right font-numbers font-black text-[#22C55E]">
                          {formatInr(row.prizeWon || 0)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Sticky "My Rank" Card */}
      <div className="sticky bottom-24 lg:bottom-4 z-20 rounded-2xl border border-[#FFC933]/45 bg-[#15123A]/95 backdrop-blur-xl p-3.5 shadow-[0_8px_28px_rgba(6,4,24,0.75)] flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-10 w-10 rounded-xl bg-[#FFC933]/15 border border-[#FFC933]/40 flex flex-col items-center justify-center shrink-0">
            <span className="text-[8px] font-bold uppercase text-[#8F8CB8]">Rank</span>
            <span className="font-numbers text-xs font-black text-[#FFC933]">
              {myRank ? `#${myRank}` : "—"}
            </span>
          </div>
          <AvatarDisplay
            name={profile.name}
            avatarUrl={profile.avatarUrl}
            sizeClass="h-10 w-10"
            roundedClass="rounded-xl"
            className="border border-[#7C83FF]/50"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-display text-xs font-extrabold text-white truncate">
                {profile.ffIgn || profile.name}
              </span>
              {profile.publicId && (
                <span className="rounded bg-[#241F57] px-1.5 py-0.5 font-numbers text-[9px] font-bold text-[#FFC933]">
                  {profile.publicId}
                </span>
              )}
            </div>
            <div className="text-[10px] text-[#8F8CB8]">
              {myPlayed} Matches &bull; {myWon} Wins &bull; {myKills} Kills &bull; {myWinRate}% Win
            </div>
          </div>
        </div>
        <div className="text-right shrink-0">
          <div className="text-[9px] uppercase text-[#8F8CB8]">
            {section === "WEEKLY" ? "This Week" : "Total Won"}
          </div>
          <div className="font-numbers text-sm font-black text-[#FFC933]">
            {formatInr(myWinnings)}
          </div>
        </div>
      </div>
    </div>
  );
}
