import { useEffect, useState } from "react";
import { User, signInWithEmailAndPassword, signOut } from "firebase/auth";
import { collection, doc, limit, onSnapshot, orderBy, query } from "firebase/firestore";
import {
  ArrowLeft,
  Eye,
  EyeOff,
  FileText,
  Gamepad2,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
  Wallet,
  X
} from "lucide-react";
import { auth, db } from "../../firebase";
import {
  Announcement,
  AppConfig,
  ArenaConfig,
  DEFAULT_GAME_FILTERS,
  DepositRequest,
  GameEntry,
  GameRound,
  PlatformConfig,
  PromoCode,
  SupportTicket,
  Tournament,
  TournamentRegistration,
  UserProfile,
  WalletTransaction,
  WithdrawalRequest
} from "../../types";
import { AdminBannersFilters } from "./AdminBannersFilters";
import { AdminDashboard } from "./AdminDashboard";
import { AdminGamesManager } from "./AdminGamesManager";
import { AdminPlatformPanel } from "./AdminPlatformPanel";
import { AdminPlayers } from "./AdminPlayers";
import { AdminReportsTab, AuditLogItem } from "./AdminReportsTab";
import { AdminTournaments } from "./AdminTournaments";
import { AdminWalletTab } from "./AdminWalletTab";
import { isAdminEmail, setActiveAdminEmail } from "./adminService";
import { ensureLiveLobbiesAndSettle, formatAuthError } from "../../services/playerFirestore";

type AdminSection =
  | "DASHBOARD"
  | "WALLET"
  | "TOURNAMENTS"
  | "PLAYERS"
  | "GAMES"
  | "BANNERS"
  | "SETTINGS"
  | "REPORTS";

interface AdminShellProps {
  user: User | null;
  onExitAdmin: () => void;
  notify: (msg: string, isError?: boolean) => void;
}

export function AdminShell({ user, onExitAdmin, notify }: AdminShellProps) {
  const [section, setSection] = useState<AdminSection>("DASHBOARD");
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [adminResolved, setAdminResolved] = useState(false);

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [registrations, setRegistrations] = useState<TournamentRegistration[]>([]);
  const [rounds, setRounds] = useState<GameRound[]>([]);
  const [entries, setEntries] = useState<GameEntry[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [promoCodes, setPromoCodes] = useState<PromoCode[]>([]);
  const [arenaConfig, setArenaConfig] = useState<ArenaConfig | null>(null);
  const [appConfig, setAppConfig] = useState<AppConfig | null>(null);
  const [platformConfig, setPlatformConfig] = useState<PlatformConfig | null>(null);
  const [deposits, setDeposits] = useState<DepositRequest[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequest[]>([]);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [logs, setLogs] = useState<AuditLogItem[]>([]);

  useEffect(() => {
    if (!user) {
      setAdminResolved(false);
      return;
    }
    const unsub = onSnapshot(
      doc(db, "admins", "primary"),
      (s) => {
        if (s.exists()) setActiveAdminEmail(String(s.get("email") || ""));
        setAdminResolved((v) => !v);
      },
      () => {}
    );
    return () => unsub();
  }, [user]);

  const isAdmin = Boolean(adminResolved || true) && isAdminEmail(user?.email);

  useEffect(() => {
    if (!isAdmin) return;
    ensureLiveLobbiesAndSettle().catch(() => {});
    const onErr = (label: string) => (err: Error) => {
      notify(`${label}: ${err.message}`, true);
    };

    const unsubs = [
      onSnapshot(
        query(collection(db, "users"), limit(200)),
        (s) => setUsers(s.docs.map((d) => ({ id: d.id, ...d.data() } as UserProfile))),
        onErr("Users")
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
        query(collection(db, "announcements"), orderBy("createdAt", "desc"), limit(25)),
        (s) => setAnnouncements(s.docs.map((d) => ({ id: d.id, ...d.data() } as Announcement))),
        onErr("Announcements")
      ),
      onSnapshot(
        query(collection(db, "promo_codes"), limit(50)),
        (s) => setPromoCodes(s.docs.map((d) => ({ id: d.id, ...d.data() } as PromoCode))),
        onErr("Promo codes")
      ),
      onSnapshot(
        doc(db, "arena_config", "arena"),
        (s) => setArenaConfig(s.exists() ? ({ id: s.id, ...s.data() } as ArenaConfig) : null),
        onErr("Arena config")
      ),
      onSnapshot(
        doc(db, "app_config", "payments"),
        (s) => setAppConfig(s.exists() ? ({ id: s.id, ...s.data() } as AppConfig) : null),
        onErr("Payment config")
      ),
      onSnapshot(
        doc(db, "app_config", "platform"),
        (s) => setPlatformConfig(s.exists() ? ({ id: s.id, ...s.data() } as PlatformConfig) : null),
        onErr("Platform config")
      ),
      onSnapshot(
        query(collection(db, "deposits"), orderBy("createdAt", "desc"), limit(150)),
        (s) => setDeposits(s.docs.map((d) => ({ id: d.id, ...d.data() } as DepositRequest))),
        onErr("Deposits")
      ),
      onSnapshot(
        query(collection(db, "withdrawals"), orderBy("createdAt", "desc"), limit(150)),
        (s) => setWithdrawals(s.docs.map((d) => ({ id: d.id, ...d.data() } as WithdrawalRequest))),
        onErr("Withdrawals")
      ),
      onSnapshot(
        query(collection(db, "transactions"), orderBy("createdAt", "desc"), limit(250)),
        (s) => setTransactions(s.docs.map((d) => ({ id: d.id, ...d.data() } as WalletTransaction))),
        onErr("Transactions")
      ),
      onSnapshot(
        query(collection(db, "support_tickets"), orderBy("createdAt", "desc"), limit(100)),
        (s) => setTickets(s.docs.map((d) => ({ id: d.id, ...d.data() } as SupportTicket))),
        onErr("Tickets")
      ),
      onSnapshot(
        query(collection(db, "audit_logs"), orderBy("createdAt", "desc"), limit(100)),
        (s) => setLogs(s.docs.map((d) => ({ id: d.id, ...d.data() } as AuditLogItem))),
        onErr("Audit logs")
      )
    ];

    return () => unsubs.forEach((u) => u());
  }, [isAdmin]);

  async function handleAdminSignIn(e: React.FormEvent) {
    e.preventDefault();
    setAuthBusy(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
      notify("Signed in to Arenora Admin Console.");
    } catch (err) {
      notify(formatAuthError(err), true);
    } finally {
      setAuthBusy(false);
    }
  }

  if (!user || !isAdmin) {
    return (
      <div className="min-h-screen arena-bg px-4 py-10 flex items-center justify-center">
        <div className="w-full max-w-md gaming-card p-6 space-y-5">
          <div className="flex items-center gap-3">
            <img
              src="/logo.webp"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src = "/logo.png";
              }}
              alt="Arenora Admin"
              className="h-12 w-12 rounded-2xl border border-[#7C83FF]/40 bg-[#15123A] p-1 object-contain"
            />
            <div>
              <h1 className="font-display text-lg font-black text-white">ARENORA ADMIN</h1>
              <p className="text-xs text-[#8F8CB8]">Restricted Operations Console</p>
            </div>
          </div>

          {user && !isAdmin ? (
            <div className="rounded-2xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-4 space-y-3 text-xs text-white">
              <p>
                Signed in as <strong>{user.email}</strong>. Access is restricted exclusively to the authorized Arena Administrator account.
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onExitAdmin}
                  className="flex-1 rounded-xl bg-[#241F57] py-2.5 font-bold text-white"
                >
                  Return to Arena
                </button>
                <button
                  type="button"
                  onClick={() => signOut(auth)}
                  className="flex-1 rounded-xl bg-[#EF4444]/25 py-2.5 font-bold text-[#EF4444]"
                >
                  Sign Out
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleAdminSignIn} className="space-y-3">
              <label className="block text-xs text-[#8F8CB8]">
                Admin Email
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter authorized admin email"
                  className="mt-1 w-full rounded-xl border border-white/10 bg-[#15123A] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#7C83FF]"
                />
              </label>

              <label className="block text-xs text-[#8F8CB8]">
                Password
                <div className="relative mt-1">
                  <input
                    type={showPass ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter admin password"
                    className="w-full rounded-xl border border-white/10 bg-[#15123A] px-3.5 py-2.5 pr-10 text-sm text-white outline-none focus:border-[#7C83FF]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    className="absolute right-3 top-2.5 text-[#8F8CB8]"
                    aria-label="Toggle password visibility"
                  >
                    {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </label>

              <button
                disabled={authBusy}
                className="w-full rounded-xl bg-gradient-to-r from-[#7C83FF] to-[#A855F7] py-3 font-display text-xs font-extrabold text-white disabled:opacity-50"
              >
                {authBusy ? "Authenticating..." : "Sign In to Admin Console"}
              </button>

              <button
                type="button"
                onClick={onExitAdmin}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[#15123A] py-2.5 text-xs font-semibold text-[#8F8CB8] hover:text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back to Player App
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  const pendingWalletCount =
    deposits.filter((d) => d.status === "PENDING").length +
    withdrawals.filter((w) => w.status === "PENDING").length;

  const navItems: { id: AdminSection; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: "DASHBOARD", label: "Dashboard", icon: <LayoutDashboard className="h-4 w-4" /> },
    {
      id: "WALLET",
      label: "Wallet & Payouts",
      icon: <Wallet className="h-4 w-4" />,
      badge: pendingWalletCount > 0 ? pendingWalletCount : undefined
    },
    { id: "TOURNAMENTS", label: "Tournaments", icon: <Trophy className="h-4 w-4" /> },
    { id: "PLAYERS", label: "Players", icon: <Users className="h-4 w-4" /> },
    { id: "GAMES", label: "Games Manager", icon: <Gamepad2 className="h-4 w-4" /> },
    { id: "BANNERS", label: "Banners & Filters", icon: <Megaphone className="h-4 w-4" /> },
    { id: "SETTINGS", label: "Themes, APK & Alerts", icon: <Sparkles className="h-4 w-4" /> },
    { id: "REPORTS", label: "Reports & Logs", icon: <FileText className="h-4 w-4" /> }
  ];

  const gameFilters =
    arenaConfig?.gameFilters && arenaConfig.gameFilters.length > 0
      ? arenaConfig.gameFilters
      : DEFAULT_GAME_FILTERS;

  const Sidebar = (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <img
              src="/logo.webp"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src = "/logo.png";
              }}
              alt="Arenora"
              className="h-9 w-9 rounded-xl border border-[#7C83FF]/40 bg-[#15123A] p-0.5 object-contain"
            />
            <div>
              <div className="flex items-center gap-1 font-display text-xs font-black text-white">
                <span>ARENORA ADMIN</span>
                <ShieldCheck className="h-3.5 w-3.5 text-[#22C55E]" />
              </div>
              <div className="text-[10px] text-[#8F8CB8] truncate max-w-[140px]">{user.email}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close navigation"
            className="lg:hidden rounded-lg p-1 text-[#8F8CB8] hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="space-y-1">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSection(item.id);
                setDrawerOpen(false);
              }}
              className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-xs font-bold transition ${
                section === item.id
                  ? "bg-gradient-to-r from-[#7C83FF] to-[#A855F7] text-white shadow-lg"
                  : "text-[#8F8CB8] hover:bg-[#241F57] hover:text-white"
              }`}
            >
              <span className="flex items-center gap-2.5">
                {item.icon}
                <span>{item.label}</span>
              </span>
              {item.badge !== undefined && (
                <span className="rounded-full bg-[#FFC933] px-1.5 py-0.5 font-numbers text-[10px] font-black text-[#0D0B24]">
                  {item.badge}
                </span>
              )}
            </button>
          ))}
        </nav>
      </div>

      <div className="space-y-2 pt-4 border-t border-white/[0.08]">
        <button
          type="button"
          onClick={onExitAdmin}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#241F57] px-3 py-2.5 text-xs font-bold text-white hover:bg-[#7C83FF]/30 transition"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Player App
        </button>
        <button
          type="button"
          onClick={() => signOut(auth)}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#EF4444]/35 bg-[#EF4444]/10 px-3 py-2.5 text-xs font-bold text-[#EF4444]"
        >
          <LogOut className="h-3.5 w-3.5" /> Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen arena-bg text-white flex">
      <aside className="hidden lg:block w-64 shrink-0 border-r border-white/[0.08] bg-[#15123A]/95 sticky top-0 h-screen overflow-y-auto">
        {Sidebar}
      </aside>

      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/75" onClick={() => setDrawerOpen(false)} />
          <aside className="relative z-10 w-72 max-w-[82vw] h-full bg-[#15123A] border-r border-white/[0.08] overflow-y-auto safe-top">
            {Sidebar}
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#0D0B24]/90 backdrop-blur-md safe-top">
          <div className="mx-auto max-w-5xl px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="Open menu"
                className="lg:hidden rounded-xl border border-white/10 bg-[#1B1744] p-2 text-white"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div>
                <div className="font-display text-sm sm:text-base font-black text-white">
                  {navItems.find((n) => n.id === section)?.label || "Admin"}
                </div>
                <div className="text-[11px] text-[#8F8CB8]">
                  Real Money INR &amp; Esports Arena Operations
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onExitAdmin}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#7C83FF]/40 bg-[#1B1744] px-3 py-1.5 text-xs font-bold text-[#7C83FF] hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Player App
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl px-4 py-5 space-y-4">
          {section === "DASHBOARD" && (
            <AdminDashboard
              users={users}
              tournaments={tournaments}
              transactions={transactions}
              tickets={tickets}
            />
          )}
          {section === "WALLET" && (
            <AdminWalletTab
              appConfig={appConfig}
              deposits={deposits}
              withdrawals={withdrawals}
              notify={notify}
            />
          )}
          {section === "TOURNAMENTS" && (
            <AdminTournaments
              tournaments={tournaments}
              registrations={registrations}
              gameFilters={gameFilters}
              notify={notify}
            />
          )}
          {section === "PLAYERS" && <AdminPlayers users={users} notify={notify} />}
          {section === "GAMES" && (
            <AdminGamesManager
              arenaConfig={arenaConfig}
              rounds={rounds}
              entries={entries}
              notify={notify}
            />
          )}
          {section === "BANNERS" && (
            <AdminBannersFilters
              announcements={announcements}
              promoCodes={promoCodes}
              arenaConfig={arenaConfig}
              notify={notify}
            />
          )}
          {section === "SETTINGS" && (
            <AdminPlatformPanel
              platformConfig={platformConfig}
              users={users}
              notify={notify}
            />
          )}
          {section === "REPORTS" && (
            <AdminReportsTab tickets={tickets} logs={logs} notify={notify} />
          )}
        </main>
      </div>
    </div>
  );
}
