import { useEffect, useState } from "react";
import { User, onAuthStateChanged, signInWithEmailAndPassword, signOut } from "firebase/auth";
import { collection, doc, limit, onSnapshot, orderBy, query } from "firebase/firestore";
import {
  Dices,
  Eye,
  EyeOff,
  FileText,
  Flame,
  Gift,
  LayoutDashboard,
  LogOut,
  Menu,
  Palette,
  ShieldCheck,
  Sparkles,
  Tag,
  Users,
  Wallet,
  X
} from "lucide-react";
import { auth, db } from "./firebase";
import { isAdminEmail, setActiveAdminEmail, syncLiveGameRounds } from "./services/adminFirestore";
import { InstallPwaBanner } from "./components/InstallPwaBanner";
import { OverviewTab } from "./tabs/OverviewTab";
import { PaymentsTab } from "./tabs/PaymentsTab";
import { FreeFireTab } from "./tabs/FreeFireTab";
import { GamePoolTab } from "./tabs/GamePoolTab";
import { PlatformTab } from "./tabs/PlatformTab";
import { PromoBonusTab } from "./tabs/PromoBonusTab";
import { UserDataTab } from "./tabs/UserDataTab";
import { ReferralsTab } from "./tabs/ReferralsTab";
import { TicketsLogsTab } from "./tabs/TicketsLogsTab";
import {
  Announcement,
  AppConfig,
  AuditLog,
  DepositRequest,
  GameEntry,
  GameRound,
  PlatformConfig,
  PromoCode,
  ReferralRecord,
  ReferralSettings,
  SupportTicket,
  Tournament,
  TournamentRegistration,
  UserProfile,
  WithdrawalRequest
} from "./types";

type AdminSection =
  | "OVERVIEW"
  | "PAYMENTS"
  | "FREE_FIRE"
  | "BIG_SMALL"
  | "COLOR_PREDICTION"
  | "GALI_DISAWAR"
  | "PROMO_BONUS"
  | "USERS"
  | "REFERRALS"
  | "PLATFORM"
  | "TICKETS";

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [section, setSection] = useState<AdminSection>("BIG_SMALL");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [toast, setToast] = useState<{ msg: string; isError: boolean } | null>(null);

  const [appConfig, setAppConfig] = useState<AppConfig | null>(null);
  const [platformConfig, setPlatformConfig] = useState<PlatformConfig | null>(null);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [promoCodes, setPromoCodes] = useState<PromoCode[]>([]);
  const [deposits, setDeposits] = useState<DepositRequest[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequest[]>([]);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [registrations, setRegistrations] = useState<TournamentRegistration[]>([]);
  const [rounds, setRounds] = useState<GameRound[]>([]);
  const [entries, setEntries] = useState<GameEntry[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [refSettings, setRefSettings] = useState<ReferralSettings | null>(null);
  const [referrals, setReferrals] = useState<ReferralRecord[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [adminEpoch, setAdminEpoch] = useState(0);

  function notify(msg: string, isError = false) {
    setToast({ msg, isError });
    window.setTimeout(() => {
      setToast((prev) => (prev?.msg === msg ? null : prev));
    }, 3800);
  }

  useEffect(() => {
    return onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
  }, []);

  useEffect(() => {
    if (!user) return;
    return onSnapshot(
      doc(db, "admins", "primary"),
      (s) => {
        if (s.exists()) setActiveAdminEmail(String(s.get("email") || ""));
        setAdminEpoch((n) => n + 1);
      },
      () => {}
    );
  }, [user]);

  const isAdmin = adminEpoch >= 0 && isAdminEmail(user?.email);

  useEffect(() => {
    if (!isAdmin) return;
    const onErr = (label: string) => (err: Error) => {
      notify(`${label}: ${err.message}`, true);
    };
    syncLiveGameRounds().catch(() => {});
    const unsubs = [
      onSnapshot(
        doc(db, "app_config", "payments"),
        (s) => {
          setAppConfig(s.exists() ? ({ id: s.id, ...s.data() } as AppConfig) : null);
        },
        onErr("Config")
      ),
      onSnapshot(
        doc(db, "app_config", "platform"),
        (s) => {
          setPlatformConfig(s.exists() ? ({ id: s.id, ...s.data() } as PlatformConfig) : null);
        },
        onErr("Platform config")
      ),
      onSnapshot(
        query(collection(db, "announcements"), orderBy("createdAt", "desc"), limit(25)),
        (s) => setAnnouncements(s.docs.map((d) => ({ id: d.id, ...d.data() } as Announcement))),
        onErr("Announcements")
      ),
      onSnapshot(
        query(collection(db, "promo_codes"), limit(50)),
        (s) =>
          setPromoCodes(
            s.docs
              .map((d) => ({ id: d.id, ...d.data() } as PromoCode))
              .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0))
          ),
        onErr("Promo codes")
      ),
      onSnapshot(
        query(collection(db, "deposits"), orderBy("createdAt", "desc"), limit(120)),
        (s) =>
          setDeposits(
            s.docs
              .map((d) => ({ id: d.id, ...d.data() } as DepositRequest))
              .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0))
          ),
        onErr("Deposits")
      ),
      onSnapshot(
        query(collection(db, "withdrawals"), orderBy("createdAt", "desc"), limit(120)),
        (s) =>
          setWithdrawals(
            s.docs
              .map((d) => ({ id: d.id, ...d.data() } as WithdrawalRequest))
              .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0))
          ),
        onErr("Withdrawals")
      ),
      onSnapshot(
        query(collection(db, "tournaments"), orderBy("createdAt", "desc"), limit(60)),
        (s) => setTournaments(s.docs.map((d) => ({ id: d.id, ...d.data() } as Tournament))),
        onErr("Tournaments")
      ),
      onSnapshot(
        query(collection(db, "tournament_registrations"), limit(200)),
        (s) => setRegistrations(s.docs.map((d) => ({ id: d.id, ...d.data() } as TournamentRegistration))),
        onErr("Registrations")
      ),
      onSnapshot(
        query(collection(db, "game_rounds"), orderBy("createdAt", "desc"), limit(50)),
        (s) => setRounds(s.docs.map((d) => ({ id: d.id, ...d.data() } as GameRound))),
        onErr("Game rounds")
      ),
      onSnapshot(
        query(collection(db, "game_entries"), orderBy("createdAt", "desc"), limit(150)),
        (s) => setEntries(s.docs.map((d) => ({ id: d.id, ...d.data() } as GameEntry))),
        onErr("Game entries")
      ),
      onSnapshot(
        query(collection(db, "users"), limit(200)),
        (s) => setUsers(s.docs.map((d) => ({ id: d.id, ...d.data() } as UserProfile))),
        onErr("Users")
      ),
      onSnapshot(
        doc(db, "referralSettings", "config"),
        (s) => setRefSettings(s.exists() ? (s.data() as ReferralSettings) : null),
        onErr("Referral settings")
      ),
      onSnapshot(
        query(collection(db, "referrals"), limit(150)),
        (s) =>
          setReferrals(
            s.docs
              .map((d) => ({ id: d.id, ...d.data() } as ReferralRecord))
              .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0))
          ),
        onErr("Referrals")
      ),
      onSnapshot(
        query(collection(db, "support_tickets"), orderBy("createdAt", "desc"), limit(100)),
        (s) =>
          setTickets(
            s.docs
              .map((d) => ({ id: d.id, ...d.data() } as SupportTicket))
              .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0))
          ),
        onErr("Support tickets")
      ),
      onSnapshot(
        query(collection(db, "audit_logs"), orderBy("createdAt", "desc"), limit(100)),
        (s) => setLogs(s.docs.map((d) => ({ id: d.id, ...d.data() } as AuditLog))),
        onErr("Audit logs")
      )
    ];
    return () => unsubs.forEach((u) => u());
  }, [isAdmin]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setAuthBusy(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
    } catch (err) {
      const code = String((err as { code?: string })?.code || "").toLowerCase();
      if (
        code.includes("invalid-credential") ||
        code.includes("wrong-password") ||
        code.includes("user-not-found")
      ) {
        notify("Invalid admin email or password.", true);
      } else {
        notify((err as Error).message, true);
      }
    } finally {
      setAuthBusy(false);
    }
  }

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-obsidian text-slate-300">
        Loading Arenora Admin...
      </div>
    );
  }

  if (!user || !isAdmin) {
    return (
      <div className="min-h-screen bg-obsidian px-4 py-8 safe-top safe-bottom flex flex-col items-center justify-center">
        <div className="w-full max-w-md space-y-4">
          <InstallPwaBanner />
          <div className="rounded-3xl border border-[#7C83FF]/35 bg-slatecard p-6 shadow-2xl space-y-5">
            <div className="flex items-center gap-3">
              <img
                src="/logo.webp"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src = "/logo.png";
                }}
                alt="Arenora Bet Logo"
                className="h-14 w-14 rounded-2xl border border-[#7C83FF]/40 bg-obsidian-deep p-1 object-contain"
              />
              <div>
                <h1 className="font-display text-xl font-extrabold tracking-tight text-white">Arenora Bet Admin</h1>
                <p className="text-xs text-[#FFC933]">Operations, Live Pools &amp; Arena Console</p>
              </div>
            </div>

            {user && !isAdmin ? (
              <div className="space-y-3 rounded-2xl border border-red-500/40 bg-red-950/30 p-4 text-sm text-red-200">
                <p>
                  Signed in as <strong>{user.email}</strong>. Admin access is restricted exclusively to the authorized Administrator account.
                </p>
                <button
                  onClick={() => signOut(auth)}
                  className="w-full rounded-xl bg-red-500/20 py-2 text-xs font-bold text-red-200 border border-red-500/40"
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <form onSubmit={handleLogin} className="space-y-3">
                <label className="block text-xs text-slate-400">
                  Admin Email
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter authorized admin email"
                    className="mt-1 w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3.5 py-2.5 text-sm text-white outline-none focus:border-amber-500"
                  />
                </label>
                <label className="block text-xs text-slate-400">
                  Password
                  <div className="relative mt-1">
                    <input
                      type={showPass ? "text" : "password"}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter admin password"
                      className="w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3.5 py-2.5 pr-10 text-sm text-white outline-none focus:border-amber-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass((v) => !v)}
                      className="absolute right-3 top-2.5 text-slate-400"
                    >
                      {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </label>
                <button
                  disabled={authBusy}
                  className="w-full rounded-xl bg-amber-500 py-3 text-sm font-extrabold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
                >
                  {authBusy ? "Authenticating..." : "Sign In to Admin Console"}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    );
  }

  const navItems: { id: AdminSection; label: string; group: string; icon: React.ReactNode }[] = [
    { id: "OVERVIEW", label: "Overview & Banners", group: "Operations", icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: "PAYMENTS", label: "UPI & Crypto", group: "Operations", icon: <Wallet className="h-4 w-4" /> },
    { id: "FREE_FIRE", label: "Free Fire", group: "Games", icon: <Flame className="h-4 w-4" /> },
    { id: "BIG_SMALL", label: "Big / Small (3m)", group: "Games", icon: <Sparkles className="h-4 w-4" /> },
    { id: "COLOR_PREDICTION", label: "Color Prediction (3m)", group: "Games", icon: <Palette className="h-4 w-4" /> },
    { id: "GALI_DISAWAR", label: "Gali / Disawar", group: "Games", icon: <Dices className="h-4 w-4" /> },
    { id: "PROMO_BONUS", label: "Promo & Bonus", group: "Growth & Users", icon: <Tag className="h-4 w-4" /> },
    { id: "USERS", label: "User Data", group: "Growth & Users", icon: <Users className="h-4 w-4" /> },
    { id: "REFERRALS", label: "Referrals", group: "Growth & Users", icon: <Gift className="h-4 w-4" /> },
    { id: "PLATFORM", label: "Themes, APK & Alerts", group: "Growth & Users", icon: <Sparkles className="h-4 w-4" /> },
    { id: "TICKETS", label: "Tickets & Logs", group: "Growth & Users", icon: <FileText className="h-4 w-4" /> }
  ];

  const activeNav = navItems.find((n) => n.id === section);

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <img
              src="/logo.webp"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src = "/logo.png";
              }}
              alt="Arenora"
              className="h-9 w-9 rounded-xl border border-[#7C83FF]/40 bg-obsidian-deep p-0.5 object-contain"
            />
            <div>
              <div className="flex items-center gap-1 font-display font-extrabold text-white text-sm">
                <span>Arenora Admin</span>
                <ShieldCheck className="h-4 w-4 text-[#22C55E]" />
              </div>
              <div className="text-[11px] text-[#8F8CB8] truncate max-w-[155px]">{user.email}</div>
            </div>
          </div>
          <button
            onClick={() => setDrawerOpen(false)}
            aria-label="Close menu"
            className="lg:hidden rounded-lg p-1 text-slate-400 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="space-y-1">
          {navItems.map((item, idx) => {
            const prevGroup = idx > 0 ? navItems[idx - 1].group : "";
            return (
              <div key={item.id}>
                {item.group !== prevGroup && (
                  <div className="px-2.5 pt-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    {item.group}
                  </div>
                )}
                <button
                  onClick={() => {
                    setSection(item.id);
                    setDrawerOpen(false);
                  }}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-bold transition ${
                    section === item.id
                      ? "bg-gradient-to-r from-[#7C83FF] to-[#A855F7] text-white shadow-lg"
                      : "text-slate-300 hover:bg-slate-elevated"
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              </div>
            );
          })}
        </nav>
      </div>

      <button
        onClick={() => signOut(auth)}
        className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2.5 text-xs font-semibold text-slate-200 hover:border-red-400"
      >
        <LogOut className="h-3.5 w-3.5" /> Sign Out
      </button>
    </div>
  );

  return (
    <div className="min-h-screen bg-obsidian text-slate-100 flex safe-bottom">
      {/* Desktop Permanent Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-800 bg-slatecard/95 sticky top-0 h-screen overflow-y-auto">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/75" onClick={() => setDrawerOpen(false)} />
          <aside className="relative z-10 w-72 max-w-[82vw] h-full bg-slatecard border-r border-slate-800 overflow-y-auto safe-top">
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 border-b border-slate-800 bg-obsidian/95 backdrop-blur safe-top">
          <div className="mx-auto max-w-5xl px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <button
                onClick={() => setDrawerOpen(true)}
                aria-label="Open navigation sidebar"
                className="lg:hidden rounded-xl border border-slate-700 bg-slatecard p-2 text-slate-200"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div>
                <div className="font-extrabold text-white text-sm sm:text-base">
                  {activeNav?.label || "Arenora Admin"}
                </div>
                <div className="text-[11px] text-slate-400 hidden sm:block">
                  Real-Money INR &amp; Crypto Operations Console
                </div>
              </div>
            </div>
            <div className="text-xs font-semibold text-emerald-400 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1">
              Auto-Mode Ready
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl px-4 py-4">
          <InstallPwaBanner />

          {toast && (
            <div
              className={`mb-4 rounded-2xl border px-4 py-3 text-sm font-semibold ${
                toast.isError
                  ? "border-red-500/50 bg-red-950/60 text-red-200"
                  : "border-emerald-500/50 bg-emerald-950/60 text-emerald-200"
              }`}
            >
              {toast.msg}
            </div>
          )}

          {section === "OVERVIEW" && (
            <OverviewTab
              users={users}
              deposits={deposits}
              withdrawals={withdrawals}
              tournaments={tournaments}
              announcements={announcements}
              tickets={tickets}
              notify={notify}
            />
          )}
          {section === "PAYMENTS" && (
            <PaymentsTab
              appConfig={appConfig}
              deposits={deposits}
              withdrawals={withdrawals}
              notify={notify}
            />
          )}
          {section === "FREE_FIRE" && (
            <FreeFireTab
              tournaments={tournaments}
              registrations={registrations}
              notify={notify}
            />
          )}
          {section === "BIG_SMALL" && (
            <GamePoolTab
              gameType="BIG_SMALL"
              rounds={rounds}
              allEntries={entries}
              notify={notify}
            />
          )}
          {section === "COLOR_PREDICTION" && (
            <GamePoolTab
              gameType="COLOR_PREDICTION"
              rounds={rounds}
              allEntries={entries}
              notify={notify}
            />
          )}
          {section === "GALI_DISAWAR" && (
            <GamePoolTab
              gameType="NUMBER_DRAW"
              rounds={rounds}
              allEntries={entries}
              notify={notify}
            />
          )}
          {section === "PROMO_BONUS" && (
            <PromoBonusTab
              promoCodes={promoCodes}
              users={users}
              notify={notify}
            />
          )}
          {section === "USERS" && <UserDataTab users={users} notify={notify} />}
          {section === "REFERRALS" && (
            <ReferralsTab settings={refSettings} referrals={referrals} notify={notify} />
          )}
          {section === "PLATFORM" && (
            <PlatformTab platformConfig={platformConfig} users={users} notify={notify} />
          )}
          {section === "TICKETS" && <TicketsLogsTab tickets={tickets} logs={logs} notify={notify} />}
        </main>
      </div>
    </div>
  );
}
