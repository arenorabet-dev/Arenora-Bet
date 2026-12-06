import { useEffect, useRef, useState } from "react";
import { User, onAuthStateChanged, signOut } from "firebase/auth";
import { collection, doc, limit, onSnapshot, orderBy, query, where } from "firebase/firestore";
import {
  Crown,
  Gamepad2,
  Home,
  LifeBuoy,
  LogOut,
  ShieldCheck,
  Trophy,
  User as UserIcon,
  Wallet
} from "lucide-react";
import { auth, db } from "./firebase";
import { AuthView } from "./components/AuthView";
import { GamesTab } from "./components/GamesTab";
import { HeaderBar } from "./components/HeaderBar";
import { HomeTab, PlayGameSection } from "./components/HomeTab";
import { InstallPrompt } from "./components/InstallPrompt";
import { LegalPage } from "./components/LegalPage";
import { ProfileTab } from "./components/ProfileTab";
import { RankTab } from "./components/RankTab";
import { SupportTab } from "./components/SupportTab";
import { TournamentDetailModal } from "./components/TournamentDetailModal";
import { TournamentsTab } from "./components/TournamentsTab";
import { WalletTab } from "./components/WalletTab";
import { AdminShell } from "./components/admin/AdminShell";
import { isAdminEmail } from "./components/admin/adminService";
import { BottomNav, MainNavTab } from "./components/ui/BottomNav";
import { CoinBadgeIcon } from "./components/ui/GamingCard";
import { SplashScreen } from "./components/ui/SplashScreen";
import {
  claimDailyReward,
  ensureLiveLobbiesAndSettle,
  ensureUserPublicId,
  toggleFavoriteTournament
} from "./services/playerFirestore";
import {
  Announcement,
  AppConfig,
  ArenaConfig,
  DEFAULT_GAME_FILTERS,
  DepositRequest,
  GameEntry,
  GameRound,
  LeaderboardEntry,
  PromoCode,
  ReferralRecord,
  SupportTicket,
  Tournament,
  TournamentRegistration,
  UserProfile,
  WalletTransaction,
  WithdrawalRequest,
  formatInr
} from "./types";

function syncManifestLink(isAdminRoute: boolean) {
  const manifestLink = document.getElementById("app-manifest");
  if (manifestLink) {
    manifestLink.setAttribute(
      "href",
      isAdminRoute ? "/admin-manifest.webmanifest" : "/manifest.webmanifest"
    );
  }
  document.title = isAdminRoute
    ? "Arenora Admin — Arena Control"
    : "Arenora Bet — Real INR Esports & Mini-Games";
}

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(() =>
    typeof window !== "undefined" && window.location.pathname.startsWith("/admin")
  );
  const [legalRoute, setLegalRoute] = useState<"PRIVACY" | "TERMS" | null>(() => {
    if (typeof window === "undefined") return null;
    if (window.location.pathname.startsWith("/privacy")) return "PRIVACY";
    if (window.location.pathname.startsWith("/terms")) return "TERMS";
    return null;
  });
  const [pendingDeepTournamentId, setPendingDeepTournamentId] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    const match = window.location.pathname.match(/^\/tournament\/([^/]+)/);
    return match ? decodeURIComponent(match[1]) : null;
  });

  const [tab, setTab] = useState<MainNavTab>("HOME");
  const [menuOpen, setMenuOpen] = useState(false);

  const [tournamentPill, setTournamentPill] = useState<"LIVE" | "UPCOMING" | "POPULAR" | "COMPLETED">("UPCOMING");
  const [tournamentGameFilter, setTournamentGameFilter] = useState<string | undefined>(undefined);
  const [selectedGame, setSelectedGame] = useState<PlayGameSection | null>(null);
  const [rankSection, setRankSection] = useState<"TOP" | "STATS" | "WEEKLY">("TOP");
  const [detailTournament, setDetailTournament] = useState<Tournament | null>(null);

  const [toast, setToast] = useState<{ msg: string; isError: boolean } | null>(null);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [appConfig, setAppConfig] = useState<AppConfig | null>(null);
  const [arenaConfig, setArenaConfig] = useState<ArenaConfig | null>(null);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [promoCodes, setPromoCodes] = useState<PromoCode[]>([]);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [registrations, setRegistrations] = useState<TournamentRegistration[]>([]);
  const [allRegistrations, setAllRegistrations] = useState<TournamentRegistration[]>([]);
  const [rounds, setRounds] = useState<GameRound[]>([]);
  const [myEntries, setMyEntries] = useState<GameEntry[]>([]);
  const [deposits, setDeposits] = useState<DepositRequest[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequest[]>([]);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [loadingTransactions, setLoadingTransactions] = useState(true);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [referrals, setReferrals] = useState<ReferralRecord[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);

  const backfilledUidRef = useRef<string | null>(null);

  function notify(msg: string, isError = false) {
    setToast({ msg, isError });
    window.setTimeout(() => {
      setToast((prev) => (prev?.msg === msg ? null : prev));
    }, 3600);
  }

  function applyPathname(rawPath: string) {
    const path = rawPath.startsWith("/") ? rawPath : `/${rawPath}`;
    const nextAdmin = path.startsWith("/admin");
    setIsAdminRoute(nextAdmin);
    syncManifestLink(nextAdmin);
    if (path.startsWith("/privacy")) {
      setLegalRoute("PRIVACY");
    } else if (path.startsWith("/terms")) {
      setLegalRoute("TERMS");
    } else {
      setLegalRoute(null);
    }
    const tMatch = path.match(/^\/tournament\/([^/?#]+)/);
    if (tMatch) {
      setTab("TOURNAMENTS");
      setPendingDeepTournamentId(decodeURIComponent(tMatch[1]));
    }
  }

  function navigateToPath(path: "/" | "/admin" | "/privacy" | "/terms") {
    if (window.location.pathname !== path) {
      window.history.pushState({}, "", path);
    }
    applyPathname(path);
  }

  useEffect(() => {
    syncManifestLink(isAdminRoute);
    const onPop = () => applyPathname(window.location.pathname);
    (window as unknown as { __ARENORA_OPEN_PATH__?: (p: string) => void }).__ARENORA_OPEN_PATH__ = (p: string) => {
      if (window.location.pathname !== p) window.history.pushState({}, "", p);
      applyPathname(p);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => setShowSplash(false), 950);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    return onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
  }, []);

  useEffect(() => {
    if (!user) {
      setProfile(null);
      setDeposits([]);
      setWithdrawals([]);
      setAllRegistrations([]);
      setLoadingTransactions(false);
      backfilledUidRef.current = null;
      return;
    }

    setLoadingTransactions(true);
    ensureLiveLobbiesAndSettle().catch(() => {});
    const syncTimer = window.setInterval(() => {
      ensureLiveLobbiesAndSettle().catch(() => {});
    }, 60000);

    const uid = user.uid;
    const unsubs = [
      onSnapshot(doc(db, "users", uid), (s) => {
        setProfile(s.exists() ? ({ id: s.id, ...s.data() } as UserProfile) : null);
      }),
      onSnapshot(doc(db, "app_config", "payments"), (s) => {
        setAppConfig(s.exists() ? ({ id: s.id, ...s.data() } as AppConfig) : null);
      }),
      onSnapshot(doc(db, "arena_config", "arena"), (s) => {
        setArenaConfig(s.exists() ? ({ id: s.id, ...s.data() } as ArenaConfig) : null);
      }),
      onSnapshot(query(collection(db, "announcements"), orderBy("createdAt", "desc")), (s) =>
        setAnnouncements(s.docs.map((d) => ({ id: d.id, ...d.data() } as Announcement)))
      ),
      onSnapshot(collection(db, "promo_codes"), (s) =>
        setPromoCodes(s.docs.map((d) => ({ id: d.id, ...d.data() } as PromoCode)))
      ),
      onSnapshot(query(collection(db, "tournaments"), orderBy("createdAt", "desc")), (s) =>
        setTournaments(s.docs.map((d) => ({ id: d.id, ...d.data() } as Tournament)))
      ),
      onSnapshot(query(collection(db, "tournament_registrations"), where("userId", "==", uid)), (s) =>
        setRegistrations(s.docs.map((d) => ({ id: d.id, ...d.data() } as TournamentRegistration)))
      ),
      onSnapshot(
        query(collection(db, "tournament_registrations"), limit(200)),
        (s) =>
          setAllRegistrations(s.docs.map((d) => ({ id: d.id, ...d.data() } as TournamentRegistration))),
        () => {}
      ),
      onSnapshot(query(collection(db, "game_rounds"), orderBy("createdAt", "desc")), (s) =>
        setRounds(s.docs.map((d) => ({ id: d.id, ...d.data() } as GameRound)))
      ),
      onSnapshot(query(collection(db, "game_entries"), where("userId", "==", uid)), (s) =>
        setMyEntries(
          s.docs
            .map((d) => ({ id: d.id, ...d.data() } as GameEntry))
            .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0))
        )
      ),
      onSnapshot(query(collection(db, "deposits"), where("userId", "==", uid)), (s) =>
        setDeposits(
          s.docs
            .map((d) => ({ id: d.id, ...d.data() } as DepositRequest))
            .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0))
        )
      ),
      onSnapshot(query(collection(db, "withdrawals"), where("userId", "==", uid)), (s) =>
        setWithdrawals(
          s.docs
            .map((d) => ({ id: d.id, ...d.data() } as WithdrawalRequest))
            .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0))
        )
      ),
      onSnapshot(query(collection(db, "transactions"), where("userId", "==", uid)), (s) => {
        setTransactions(
          s.docs
            .map((d) => ({ id: d.id, ...d.data() } as WalletTransaction))
            .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0))
        );
        setLoadingTransactions(false);
      }),
      onSnapshot(
        query(collection(db, "leaderboard"), orderBy("coinsWon", "desc"), limit(50)),
        (s) => setLeaderboard(s.docs.map((d) => ({ id: d.id, ...d.data() } as LeaderboardEntry))),
        () => {}
      ),
      onSnapshot(query(collection(db, "referrals"), where("referrerId", "==", uid)), (s) =>
        setReferrals(s.docs.map((d) => ({ id: d.id, ...d.data() } as ReferralRecord)))
      ),
      onSnapshot(query(collection(db, "support_tickets"), where("userId", "==", uid)), (s) =>
        setTickets(
          s.docs
            .map((d) => ({ id: d.id, ...d.data() } as SupportTicket))
            .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0))
        )
      )
    ];

    return () => {
      window.clearInterval(syncTimer);
      unsubs.forEach((u) => u());
    };
  }, [user]);

  // Backfill unique ARN###### ID & phone login index once per signed-in user
  useEffect(() => {
    if (!profile) return;
    if (backfilledUidRef.current === profile.userId) return;
    backfilledUidRef.current = profile.userId;
    ensureUserPublicId(profile).catch(() => {});
  }, [profile]);

  useEffect(() => {
    if (!pendingDeepTournamentId || tournaments.length === 0) return;
    const found = tournaments.find((t) => t.id === pendingDeepTournamentId);
    if (found) {
      setDetailTournament(found);
      setPendingDeepTournamentId(null);
    }
  }, [pendingDeepTournamentId, tournaments]);

  async function handleClaimDaily() {
    try {
      const rewardAmt = arenaConfig?.dailyRewardCoins || 25;
      const res = await claimDailyReward(rewardAmt);
      notify(`Daily bonus claimed! +${formatInr(res.coins)} (Streak #${res.streak})`);
    } catch (err) {
      notify((err as Error).message, true);
    }
  }

  async function handleToggleFavorite(tournamentId: string) {
    if (!profile) return;
    try {
      await toggleFavoriteTournament(tournamentId, profile.favoriteTournaments || []);
    } catch (err) {
      notify((err as Error).message, true);
    }
  }

  if (showSplash || !authReady) {
    return (
      <SplashScreen
        subtitle={isAdminRoute ? "Admin Control Panel" : "Free Fire Custom Rooms • Real INR Rewards"}
      />
    );
  }

  if (legalRoute) {
    return (
      <LegalPage
        mode={legalRoute}
        onBack={() => navigateToPath("/")}
        onSwitchMode={(m) => navigateToPath(m === "PRIVACY" ? "/privacy" : "/terms")}
      />
    );
  }

  if (isAdminRoute) {
    return (
      <>
        {toast && (
          <div
            className={`fixed top-4 left-1/2 z-50 -translate-x-1/2 rounded-2xl border px-4 py-2.5 text-xs font-bold shadow-2xl ${
              toast.isError
                ? "border-[#EF4444]/50 bg-[#EF4444]/20 text-white"
                : "border-[#22C55E]/50 bg-[#1B1744] text-[#22C55E]"
            }`}
          >
            {toast.msg}
          </div>
        )}
        <AdminShell user={user} onExitAdmin={() => navigateToPath("/")} notify={notify} />
      </>
    );
  }

  if (!user) {
    return (
      <>
        {toast && (
          <div className="fixed top-4 left-1/2 z-50 -translate-x-1/2 rounded-2xl border border-[#7C83FF]/50 bg-[#1B1744] px-4 py-2.5 text-xs font-bold text-white shadow-2xl">
            {toast.msg}
          </div>
        )}
        <AuthView notify={notify} />
      </>
    );
  }

  if (!profile) {
    return <SplashScreen subtitle="Syncing your Real INR Arena wallet..." />;
  }

  const isAdmin = isAdminEmail(user.email);
  const totalInr =
    (profile.depositBalance || 0) + (profile.winningBalance || 0) + (profile.bonusBalance || 0);
  const gameFilters =
    arenaConfig?.gameFilters && arenaConfig.gameFilters.length > 0
      ? arenaConfig.gameFilters
      : DEFAULT_GAME_FILTERS;

  const desktopNav: { id: MainNavTab; label: string; icon: React.ReactNode }[] = [
    { id: "HOME", label: "Home", icon: <Home className="h-4 w-4" /> },
    { id: "TOURNAMENTS", label: "Tournaments", icon: <Trophy className="h-4 w-4" /> },
    { id: "GAMES", label: "Mini Games", icon: <Gamepad2 className="h-4 w-4" /> },
    { id: "RANK", label: "Rank", icon: <Crown className="h-4 w-4" /> },
    { id: "WALLET", label: "INR Wallet", icon: <Wallet className="h-4 w-4" /> },
    { id: "PROFILE", label: "Profile", icon: <UserIcon className="h-4 w-4" /> },
    { id: "SUPPORT", label: "Support", icon: <LifeBuoy className="h-4 w-4" /> }
  ];

  return (
    <div className="min-h-screen arena-bg text-white lg:flex">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:justify-between border-r border-white/[0.06] bg-[#15123A]/95 p-4 sticky top-0 h-screen">
        <div className="space-y-6">
          <button
            type="button"
            onClick={() => setTab("HOME")}
            className="flex items-center gap-3 pb-4 border-b border-white/[0.06] w-full text-left"
          >
            <img
              src="/logo.webp"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src = "/logo.png";
              }}
              alt="Arenora Bet"
              className="h-10 w-10 rounded-xl border border-[#7C83FF]/40 bg-[#1B1744] p-0.5 object-contain"
            />
            <div>
              <div className="font-display text-sm font-black tracking-wider text-white">
                ARENORA <span className="text-[#FFC933]">BET</span>
              </div>
              <div className="text-[10px] text-[#8F8CB8]">Real Money INR Arena</div>
            </div>
          </button>

          <nav className="space-y-1">
            {desktopNav.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-xs font-bold transition ${
                  tab === item.id
                    ? "bg-gradient-to-r from-[#7C83FF] to-[#A855F7] text-white shadow-lg"
                    : "text-[#8F8CB8] hover:bg-[#241F57] hover:text-white"
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </nav>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => setTab("WALLET")}
            className="w-full text-left rounded-2xl border border-white/[0.06] bg-[#1B1744] p-3.5 hover:border-[#FFC933]/40 transition"
          >
            <div className="text-[10px] uppercase tracking-wider text-[#8F8CB8]">INR Balance</div>
            <div className="mt-1 flex items-center gap-1.5 font-numbers text-lg font-black text-[#FFC933]">
              <CoinBadgeIcon className="h-4 w-4" />
              <span>{formatInr(totalInr)}</span>
            </div>
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={() => navigateToPath("/admin")}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#FFC933]/40 bg-[#FFC933]/15 py-2.5 text-xs font-bold text-[#FFC933]"
            >
              <ShieldCheck className="h-4 w-4" /> Admin Console
            </button>
          )}

          <button
            type="button"
            onClick={() => signOut(auth)}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#EF4444]/30 bg-[#EF4444]/10 py-2 text-xs font-semibold text-[#EF4444]"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0">
        <HeaderBar
          profile={profile}
          onOpenHome={() => setTab("HOME")}
          onOpenWallet={() => setTab("WALLET")}
          onOpenProfile={() => setTab("PROFILE")}
          onClaimDaily={handleClaimDaily}
        />

        <main className="mx-auto max-w-2xl lg:max-w-5xl px-4 pt-4 pb-[calc(96px+env(safe-area-inset-bottom))] lg:pb-8 space-y-4">
          <InstallPrompt />

          {toast && (
            <div
              className={`rounded-2xl border px-4 py-3 text-xs font-bold shadow-lg ${
                toast.isError
                  ? "border-[#EF4444]/50 bg-[#EF4444]/15 text-white"
                  : "border-[#22C55E]/50 bg-[#22C55E]/15 text-[#22C55E]"
              }`}
            >
              {toast.msg}
            </div>
          )}

          {profile.accountStatus === "BANNED" && (
            <div className="rounded-2xl border border-[#EF4444]/50 bg-[#EF4444]/15 p-4 text-xs font-semibold text-white">
              Your account is currently restricted by Arena Admins. Please contact Support.
            </div>
          )}

          {tab === "HOME" && (
            <HomeTab
              profile={profile}
              announcements={announcements}
              tournaments={tournaments}
              registrations={registrations}
              gameFilters={gameFilters}
              onNavigateTournaments={(filterGame, pill) => {
                setTournamentGameFilter(filterGame);
                if (pill) setTournamentPill(pill);
                setTab("TOURNAMENTS");
              }}
              onOpenMiniGame={(game) => {
                setSelectedGame(game || null);
                setTab("GAMES");
              }}
              onOpenRank={(sec) => {
                if (sec) setRankSection(sec);
                setTab("RANK");
              }}
              onOpenWallet={() => setTab("WALLET")}
              onOpenTournamentDetail={(t) => setDetailTournament(t)}
              onQuickJoinTournament={(t) => setDetailTournament(t)}
              onToggleFavorite={handleToggleFavorite}
            />
          )}

          {tab === "TOURNAMENTS" && (
            <TournamentsTab
              tournaments={tournaments}
              registrations={registrations}
              profile={profile}
              gameFilters={gameFilters}
              initialPill={tournamentPill}
              initialGameFilter={tournamentGameFilter}
              onOpenDetail={(t) => setDetailTournament(t)}
              onQuickJoin={(t) => setDetailTournament(t)}
              onToggleFavorite={handleToggleFavorite}
            />
          )}

          {tab === "GAMES" && (
            <GamesTab
              initialGame={selectedGame}
              onClearInitialGame={() => setSelectedGame(null)}
              profile={profile}
              appConfig={appConfig}
              arenaConfig={arenaConfig}
              rounds={rounds}
              myEntries={myEntries}
              onOpenWallet={() => setTab("WALLET")}
              onOpenTournaments={() => setTab("TOURNAMENTS")}
              notify={notify}
            />
          )}

          {tab === "RANK" && (
            <RankTab
              initialSection={rankSection}
              profile={profile}
              leaderboard={leaderboard}
              tournaments={tournaments}
              registrations={allRegistrations}
            />
          )}

          {tab === "WALLET" && (
            <WalletTab
              profile={profile}
              appConfig={appConfig}
              promoCodes={promoCodes}
              deposits={deposits}
              withdrawals={withdrawals}
              transactions={transactions}
              loadingTransactions={loadingTransactions}
              onOpenRefer={() => setTab("PROFILE")}
              notify={notify}
            />
          )}

          {tab === "PROFILE" && (
            <ProfileTab
              profile={profile}
              referrals={referrals}
              isAdmin={isAdmin}
              onOpenAdmin={() => navigateToPath("/admin")}
              notify={notify}
            />
          )}

          {tab === "SUPPORT" && (
            <SupportTab profile={profile} tickets={tickets} notify={notify} />
          )}

          <footer className="mt-6 pt-4 pb-2 border-t border-white/[0.06] text-center space-y-1 text-[11px] text-[#8F8CB8]">
            <div>
              Real Money INR Arena &bull; 18+ Only &bull; Manual Admin-Verified UPI &amp; Crypto Payouts
            </div>
            <div className="flex items-center justify-center gap-3 text-[10px]">
              <button
                type="button"
                onClick={() => navigateToPath("/privacy")}
                className="text-[#7C83FF] hover:underline"
              >
                Privacy Policy
              </button>
              <span>&bull;</span>
              <button
                type="button"
                onClick={() => navigateToPath("/terms")}
                className="text-[#7C83FF] hover:underline"
              >
                Terms &amp; Fair Play
              </button>
            </div>
            <div className="text-[10px] opacity-80">Not affiliated with Garena Free Fire.</div>
          </footer>
        </main>
      </div>

      <BottomNav
        activeTab={tab}
        onSelectTab={(nextTab) => {
          if (nextTab === "GAMES") setSelectedGame(null);
          setTab(nextTab);
        }}
        menuOpen={menuOpen}
        onSetMenuOpen={setMenuOpen}
        isAdmin={isAdmin}
        onOpenAdmin={() => navigateToPath("/admin")}
        onSignOut={() => signOut(auth)}
      />

      <TournamentDetailModal
        tournament={detailTournament}
        profile={profile}
        myRegistrations={registrations}
        isFavorite={Boolean(
          detailTournament && (profile.favoriteTournaments || []).includes(detailTournament.id)
        )}
        onToggleFavorite={handleToggleFavorite}
        onClose={() => setDetailTournament(null)}
        notify={notify}
      />
    </div>
  );
}
