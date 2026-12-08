import { useEffect, useRef, useState } from "react";
import { User, onAuthStateChanged, signOut } from "firebase/auth";
import { collection, doc, getDoc, getDocs, limit, onSnapshot, orderBy, query, where } from "firebase/firestore";
import {
  Crown,
  Gamepad2,
  Home,
  LifeBuoy,
  LogOut,
  ShieldCheck,
  Sparkles,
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
import { isAdminEmail, setActiveAdminEmail } from "./components/admin/adminService";
import { BannedScreen } from "./components/ui/BannedScreen";
import { BottomNav, MainNavTab } from "./components/ui/BottomNav";
import { FestivalBannerStrip, FestivalOverlay } from "./components/ui/FestivalOverlay";
import { CoinBadgeIcon } from "./components/ui/GamingCard";
import { Modal } from "./components/ui/Modal";
import { SplashScreen } from "./components/ui/SplashScreen";
import {
  claimDailyReward,
  ensureLiveLobbiesAndSettle,
  ensureUserPublicId,
  markNotificationRead,
  toggleFavoriteTournament
} from "./services/playerFirestore";
import {
  Announcement,
  AppConfig,
  AppNotification,
  ArenaConfig,
  DEFAULT_GAME_FILTERS,
  DepositRequest,
  GameEntry,
  GameRound,
  LeaderboardEntry,
  PlatformConfig,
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
  const [platformConfig, setPlatformConfig] = useState<PlatformConfig | null>(null);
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
  const [personalNotifs, setPersonalNotifs] = useState<AppNotification[]>([]);
  const [broadcastNotifs, setBroadcastNotifs] = useState<AppNotification[]>([]);
  const [readBroadcastIds, setReadBroadcastIds] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem("arenora_read_broadcasts");
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [celebrationNotif, setCelebrationNotif] = useState<AppNotification | null>(null);
  const [, setAdminEpoch] = useState(0);

  const backfilledUidRef = useRef<string | null>(null);
  const seenNotifIdsRef = useRef<Set<string>>(new Set());
  const notifBootstrappedRef = useRef(false);
  const promptDeclarationShownRef = useRef<Set<string>>(new Set());
  const lastStaticSyncRef = useRef<number>(0);
  const lastRankSyncRef = useRef<number>(0);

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
    let active = true;
    getDoc(doc(db, "app_config", "platform"))
      .then((s) => {
        if (active) {
          setPlatformConfig(s.exists() ? ({ id: s.id, ...s.data() } as PlatformConfig) : null);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!user) {
      setProfile(null);
      setDeposits([]);
      setWithdrawals([]);
      setAllRegistrations([]);
      setPersonalNotifs([]);
      setBroadcastNotifs([]);
      setCelebrationNotif(null);
      setLoadingTransactions(false);
      backfilledUidRef.current = null;
      seenNotifIdsRef.current.clear();
      notifBootstrappedRef.current = false;
      promptDeclarationShownRef.current.clear();
      lastStaticSyncRef.current = 0;
      lastRankSyncRef.current = 0;
      return;
    }

    if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "default") {
      Notification.requestPermission().catch(() => {});
    }

    setLoadingTransactions(true);
    let cancelled = false;
    const uid = user.uid;

    const loadStaticMetadata = async () => {
      lastStaticSyncRef.current = Date.now();
      await Promise.allSettled([
        getDoc(doc(db, "admins", "primary")).then((s) => {
          if (!cancelled && s.exists()) {
            setActiveAdminEmail((s.data() as { email?: string }).email);
            setAdminEpoch((n) => n + 1);
          }
        }),
        getDoc(doc(db, "app_config", "payments")).then((s) => {
          if (!cancelled) setAppConfig(s.exists() ? ({ id: s.id, ...s.data() } as AppConfig) : null);
        }),
        getDoc(doc(db, "arena_config", "arena")).then((s) => {
          if (!cancelled) setArenaConfig(s.exists() ? ({ id: s.id, ...s.data() } as ArenaConfig) : null);
        }),
        getDocs(query(collection(db, "announcements"), orderBy("createdAt", "desc"), limit(15))).then(
          (s) => {
            if (!cancelled) {
              setAnnouncements(s.docs.map((d) => ({ id: d.id, ...d.data() } as Announcement)));
            }
          }
        ),
        getDocs(query(collection(db, "promo_codes"), limit(20))).then((s) => {
          if (!cancelled) setPromoCodes(s.docs.map((d) => ({ id: d.id, ...d.data() } as PromoCode)));
        }),
        getDocs(query(collection(db, "leaderboard"), orderBy("coinsWon", "desc"), limit(25))).then((s) => {
          if (!cancelled) setLeaderboard(s.docs.map((d) => ({ id: d.id, ...d.data() } as LeaderboardEntry)));
        })
      ]);
    };

    loadStaticMetadata().catch(() => {});

    const unsubs = [
      onSnapshot(doc(db, "users", uid), (s) => {
        setProfile(s.exists() ? ({ id: s.id, ...s.data() } as UserProfile) : null);
      }),
      onSnapshot(query(collection(db, "tournaments"), orderBy("createdAt", "desc"), limit(25)), (s) =>
        setTournaments(s.docs.map((d) => ({ id: d.id, ...d.data() } as Tournament)))
      ),
      onSnapshot(
        query(collection(db, "tournament_registrations"), where("userId", "==", uid), limit(30)),
        (s) => setRegistrations(s.docs.map((d) => ({ id: d.id, ...d.data() } as TournamentRegistration)))
      ),
      onSnapshot(query(collection(db, "game_rounds"), orderBy("createdAt", "desc"), limit(25)), (s) =>
        setRounds(s.docs.map((d) => ({ id: d.id, ...d.data() } as GameRound)))
      ),
      onSnapshot(
        query(collection(db, "game_entries"), where("userId", "==", uid), limit(30)),
        (s) =>
          setMyEntries(
            s.docs
              .map((d) => ({ id: d.id, ...d.data() } as GameEntry))
              .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0))
          )
      ),
      onSnapshot(
        query(collection(db, "deposits"), where("userId", "==", uid), limit(20)),
        (s) =>
          setDeposits(
            s.docs
              .map((d) => ({ id: d.id, ...d.data() } as DepositRequest))
              .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0))
          )
      ),
      onSnapshot(
        query(collection(db, "withdrawals"), where("userId", "==", uid), limit(20)),
        (s) =>
          setWithdrawals(
            s.docs
              .map((d) => ({ id: d.id, ...d.data() } as WithdrawalRequest))
              .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0))
          )
      ),
      onSnapshot(
        query(collection(db, "transactions"), where("userId", "==", uid), limit(30)),
        (s) => {
          setTransactions(
            s.docs
              .map((d) => ({ id: d.id, ...d.data() } as WalletTransaction))
              .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0))
          );
          setLoadingTransactions(false);
        }
      ),
      onSnapshot(
        query(collection(db, "referrals"), where("referrerId", "==", uid), limit(30)),
        (s) => setReferrals(s.docs.map((d) => ({ id: d.id, ...d.data() } as ReferralRecord)))
      ),
      onSnapshot(
        query(collection(db, "support_tickets"), where("userId", "==", uid), limit(20)),
        (s) =>
          setTickets(
            s.docs
              .map((d) => ({ id: d.id, ...d.data() } as SupportTicket))
              .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0))
          )
      ),
      onSnapshot(
        query(collection(db, "notifications"), where("userId", "==", uid), limit(25)),
        (s) =>
          setPersonalNotifs(
            s.docs
              .map((d) => ({ id: d.id, ...d.data() } as AppNotification))
              .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0))
          ),
        () => {}
      ),
      onSnapshot(
        query(collection(db, "notifications"), where("userId", "==", "ALL"), limit(15)),
        (s) =>
          setBroadcastNotifs(
            s.docs
              .map((d) => ({ id: d.id, ...d.data() } as AppNotification))
              .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0))
          ),
        () => {}
      )
    ];

    return () => {
      cancelled = true;
      unsubs.forEach((u) => u());
    };
  }, [user]);

  // Lazy Spark-friendly refresh when visiting WALLET, GAMES, or RANK (5-min / 2-min TTL)
  useEffect(() => {
    if (!user) return;
    const now = Date.now();
    if (tab === "GAMES") {
      ensureLiveLobbiesAndSettle().catch(() => {});
    }
    if ((tab === "WALLET" || tab === "GAMES") && now - lastStaticSyncRef.current > 5 * 60 * 1000) {
      lastStaticSyncRef.current = now;
      getDoc(doc(db, "app_config", "payments"))
        .then((s) => setAppConfig(s.exists() ? ({ id: s.id, ...s.data() } as AppConfig) : null))
        .catch(() => {});
      getDocs(query(collection(db, "promo_codes"), limit(20)))
        .then((s) => setPromoCodes(s.docs.map((d) => ({ id: d.id, ...d.data() } as PromoCode))))
        .catch(() => {});
    }
    if (tab === "RANK" && now - lastRankSyncRef.current > 2 * 60 * 1000) {
      lastRankSyncRef.current = now;
      getDocs(query(collection(db, "leaderboard"), orderBy("coinsWon", "desc"), limit(25)))
        .then((s) => setLeaderboard(s.docs.map((d) => ({ id: d.id, ...d.data() } as LeaderboardEntry))))
        .catch(() => {});
      getDocs(query(collection(db, "tournament_registrations"), limit(60)))
        .then((s) =>
          setAllRegistrations(s.docs.map((d) => ({ id: d.id, ...d.data() } as TournamentRegistration)))
        )
        .catch(() => {});
    }
  }, [user, tab]);

  const notifications: AppNotification[] = [
    ...personalNotifs,
    ...broadcastNotifs.map((n) => ({
      ...n,
      read: Boolean(n.read || readBroadcastIds.includes(n.id))
    }))
  ].sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));

  useEffect(() => {
    if (!user || notifications.length === 0) return;

    if (!notifBootstrappedRef.current) {
      notifications.forEach((n) => seenNotifIdsRef.current.add(n.id));
      notifBootstrappedRef.current = true;
      const unreadWin = notifications.find((n) => !n.read && n.type === "TOURNAMENT_WIN");
      if (unreadWin) setCelebrationNotif(unreadWin);
      return;
    }

    for (const n of notifications) {
      if (seenNotifIdsRef.current.has(n.id)) continue;
      seenNotifIdsRef.current.add(n.id);
      if (!n.read) {
        if (n.type === "TOURNAMENT_WIN") {
          setCelebrationNotif(n);
        }
        if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
          if ("serviceWorker" in navigator) {
            navigator.serviceWorker.ready
              .then((reg) =>
                reg.showNotification(n.title, {
                  body: n.body,
                  icon: "/logo.png",
                  badge: "/logo.png"
                })
              )
              .catch(() => {
                try {
                  new Notification(n.title, { body: n.body, icon: "/logo.png" });
                } catch {
                  // ignore
                }
              });
          } else {
            try {
              new Notification(n.title, { body: n.body, icon: "/logo.png" });
            } catch {
              // ignore
            }
          }
        }
      }
    }
  }, [user, notifications]);

  useEffect(() => {
    if (!user || tournaments.length === 0 || registrations.length === 0) return;

    const checkEndedDeclarations = () => {
      const nowMs = Date.now();
      for (const reg of registrations) {
        if ((reg.declaredResult || "NONE") !== "NONE") continue;
        const t = tournaments.find((item) => item.id === reg.tournamentId);
        if (!t || t.status !== "ENDED") continue;
        const deadline =
          t.resultDeadlineMillis || (t.endedAtMillis ? t.endedAtMillis + 15 * 60 * 1000 : 0);
        if (deadline > 0 && nowMs >= deadline && !promptDeclarationShownRef.current.has(t.id)) {
          promptDeclarationShownRef.current.add(t.id);
          setDetailTournament(t);
          break;
        }
      }
    };

    checkEndedDeclarations();
    const timer = window.setInterval(checkEndedDeclarations, 10000);
    return () => window.clearInterval(timer);
  }, [user, tournaments, registrations]);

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

  async function handleMarkNotificationRead(id: string) {
    const target = notifications.find((n) => n.id === id);
    if (!target) return;
    if (target.userId === "ALL") {
      setReadBroadcastIds((prev) => {
        if (prev.includes(id)) return prev;
        const next = [...prev, id].slice(-100);
        try {
          window.localStorage.setItem("arenora_read_broadcasts", JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      return;
    }
    try {
      await markNotificationRead(id);
    } catch {
      // ignore
    }
  }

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
      <>
        <FestivalOverlay platformConfig={platformConfig} />
        <SplashScreen
          subtitle={isAdminRoute ? "Admin Control Panel" : "Free Fire Custom Rooms • Real INR Rewards"}
          platformConfig={platformConfig}
        />
      </>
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
        <FestivalOverlay platformConfig={platformConfig} />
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
    return (
      <>
        <FestivalOverlay platformConfig={platformConfig} />
        <SplashScreen
          subtitle="Syncing your Real INR Arena wallet..."
          platformConfig={platformConfig}
        />
      </>
    );
  }

  const isAdmin = isAdminEmail(user.email);

  if (profile.accountStatus === "BANNED" && !isAdmin) {
    return (
      <>
        <FestivalOverlay platformConfig={platformConfig} />
        {toast && (
          <div className="fixed top-4 left-1/2 z-50 -translate-x-1/2 rounded-2xl border border-[#EF4444]/50 bg-[#1B1744] px-4 py-2.5 text-xs font-bold text-white shadow-2xl">
            {toast.msg}
          </div>
        )}
        <BannedScreen profile={profile} tickets={tickets} notify={notify} />
      </>
    );
  }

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
      <FestivalOverlay platformConfig={platformConfig} />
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
          notifications={notifications}
          onMarkNotificationRead={handleMarkNotificationRead}
          onOpenHome={() => setTab("HOME")}
          onOpenWallet={() => setTab("WALLET")}
          onOpenProfile={() => setTab("PROFILE")}
          onClaimDaily={handleClaimDaily}
        />

        <main className="mx-auto max-w-2xl lg:max-w-5xl px-4 pt-4 pb-[calc(96px+env(safe-area-inset-bottom))] lg:pb-8 space-y-4">
          <InstallPrompt />

          <FestivalBannerStrip platformConfig={platformConfig} />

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
              platformConfig={platformConfig}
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

      <Modal
        open={Boolean(celebrationNotif)}
        onClose={() => {
          if (celebrationNotif) handleMarkNotificationRead(celebrationNotif.id);
          setCelebrationNotif(null);
        }}
        title="Congratulations, Champion!"
        subtitle="Tournament Prize Credited"
      >
        {celebrationNotif && (
          <div className="space-y-4 text-center py-2">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-[#FFC933]/50 bg-[#FFC933]/15 text-[#FFC933] shadow-[0_0_24px_rgba(255,201,51,0.35)]">
              <Trophy className="h-9 w-9" />
            </div>
            <div className="space-y-1">
              <div className="font-display text-base font-black text-white">
                {celebrationNotif.title}
              </div>
              <p className="text-xs text-[#8F8CB8]">{celebrationNotif.body}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                handleMarkNotificationRead(celebrationNotif.id);
                setCelebrationNotif(null);
                setTab("WALLET");
              }}
              className="touch-target flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FFC933] to-[#F59E0B] py-3 font-display text-xs font-black text-[#0D0B24] shadow-lg"
            >
              <Sparkles className="h-4 w-4" /> Collect &amp; Celebrate
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
}
