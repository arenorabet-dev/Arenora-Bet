import { useEffect, useState } from "react";
import { User, onAuthStateChanged, signInWithEmailAndPassword, signOut } from "firebase/auth";
import { collection, doc, limit, onSnapshot, orderBy, query } from "firebase/firestore";
import { Eye, EyeOff, LogOut, ShieldCheck, Wallet, Gamepad2, Users, Gift, FileText, LayoutDashboard } from "lucide-react";
import { auth, db } from "./firebase";
import { InstallPwaBanner } from "./components/InstallPwaBanner";
import { OverviewTab } from "./tabs/OverviewTab";
import { PaymentsTab } from "./tabs/PaymentsTab";
import { GamesPoolTab } from "./tabs/GamesPoolTab";
import { UsersKycTab } from "./tabs/UsersKycTab";
import { ReferralsTab } from "./tabs/ReferralsTab";
import { TicketsLogsTab } from "./tabs/TicketsLogsTab";
import {
  Announcement,
  AppConfig,
  AuditLog,
  DepositRequest,
  GameEntry,
  GameRound,
  ReferralRecord,
  ReferralSettings,
  SupportTicket,
  Tournament,
  TournamentRegistration,
  UserProfile,
  WithdrawalRequest
} from "./types";

type AdminTab = "OVERVIEW" | "PAYMENTS" | "GAMES" | "REFERRALS" | "USERS" | "TICKETS";

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [hasAdminDoc, setHasAdminDoc] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [tab, setTab] = useState<AdminTab>("GAMES");
  const [toast, setToast] = useState<{ msg: string; isError: boolean } | null>(null);

  // Live Firestore streams
  const [appConfig, setAppConfig] = useState<AppConfig | null>(null);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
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
    if (!user) {
      setHasAdminDoc(false);
      return;
    }
    return onSnapshot(doc(db, "admins", user.uid), (snap) => {
      setHasAdminDoc(snap.exists());
    });
  }, [user]);

  const isAdmin =
    Boolean(user) &&
    (hasAdminDoc ||
      (user?.emailVerified === true &&
        user?.email?.toLowerCase() === "arenorabet@gmail.com"));

  useEffect(() => {
    if (!isAdmin) return;
    const unsubs = [
      onSnapshot(doc(db, "app_config", "payments"), (s) => {
        setAppConfig(s.exists() ? ({ id: s.id, ...s.data() } as AppConfig) : null);
      }),
      onSnapshot(query(collection(db, "announcements"), orderBy("createdAt", "desc")), (s) =>
        setAnnouncements(s.docs.map((d) => ({ id: d.id, ...d.data() } as Announcement)))
      ),
      onSnapshot(collection(db, "deposits"), (s) =>
        setDeposits(
          s.docs
            .map((d) => ({ id: d.id, ...d.data() } as DepositRequest))
            .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0))
        )
      ),
      onSnapshot(collection(db, "withdrawals"), (s) =>
        setWithdrawals(
          s.docs
            .map((d) => ({ id: d.id, ...d.data() } as WithdrawalRequest))
            .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0))
        )
      ),
      onSnapshot(query(collection(db, "tournaments"), orderBy("createdAt", "desc")), (s) =>
        setTournaments(s.docs.map((d) => ({ id: d.id, ...d.data() } as Tournament)))
      ),
      onSnapshot(collection(db, "tournament_registrations"), (s) =>
        setRegistrations(s.docs.map((d) => ({ id: d.id, ...d.data() } as TournamentRegistration)))
      ),
      onSnapshot(query(collection(db, "game_rounds"), orderBy("createdAt", "desc")), (s) =>
        setRounds(s.docs.map((d) => ({ id: d.id, ...d.data() } as GameRound)))
      ),
      onSnapshot(collection(db, "game_entries"), (s) =>
        setEntries(s.docs.map((d) => ({ id: d.id, ...d.data() } as GameEntry)))
      ),
      onSnapshot(collection(db, "users"), (s) =>
        setUsers(s.docs.map((d) => ({ id: d.id, ...d.data() } as UserProfile)))
      ),
      onSnapshot(doc(db, "referralSettings", "config"), (s) =>
        setRefSettings(s.exists() ? (s.data() as ReferralSettings) : null)
      ),
      onSnapshot(collection(db, "referrals"), (s) =>
        setReferrals(
          s.docs
            .map((d) => ({ id: d.id, ...d.data() } as ReferralRecord))
            .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0))
        )
      ),
      onSnapshot(collection(db, "support_tickets"), (s) =>
        setTickets(
          s.docs
            .map((d) => ({ id: d.id, ...d.data() } as SupportTicket))
            .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0))
        )
      ),
      onSnapshot(query(collection(db, "audit_logs"), orderBy("createdAt", "desc"), limit(100)), (s) =>
        setLogs(s.docs.map((d) => ({ id: d.id, ...d.data() } as AuditLog)))
      )
    ];
    return () => unsubs.forEach((u) => u());
  }, [isAdmin]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setAuthBusy(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      notify((err as Error).message, true);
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
          <div className="rounded-3xl border border-amber-500/35 bg-slatecard p-6 shadow-2xl space-y-5">
            <div className="flex items-center gap-3">
              <img src="/icons/icon-192.png" alt="Arenora Bet Logo" className="h-14 w-14 rounded-2xl border border-amber-500/40" />
              <div>
                <h1 className="text-xl font-extrabold tracking-tight text-white">Arenora Bet Admin</h1>
                <p className="text-xs text-amber-300">Operations, Live Pools &amp; Crypto/UPI Console</p>
              </div>
            </div>

            {user && !isAdmin ? (
              <div className="space-y-3 rounded-2xl border border-red-500/40 bg-red-950/30 p-4 text-sm text-red-200">
                <p>
                  Signed in as <strong>{user.email}</strong>, which does not have verified Admin authorization in Firestore.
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
                    placeholder="admin@yourdomain.com"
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

  const tabs: { id: AdminTab; label: string; icon: React.ReactNode }[] = [
    { id: "OVERVIEW", label: "Overview", icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: "PAYMENTS", label: "UPI & Crypto", icon: <Wallet className="h-4 w-4" /> },
    { id: "GAMES", label: "Pools & Games", icon: <Gamepad2 className="h-4 w-4" /> },
    { id: "REFERRALS", label: "Referrals", icon: <Gift className="h-4 w-4" /> },
    { id: "USERS", label: "Users & KYC", icon: <Users className="h-4 w-4" /> },
    { id: "TICKETS", label: "Tickets & Logs", icon: <FileText className="h-4 w-4" /> }
  ];

  return (
    <div className="min-h-screen bg-obsidian text-slate-100 safe-bottom">
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-obsidian/95 backdrop-blur safe-top">
        <div className="mx-auto max-w-5xl px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <img src="/icons/icon-192.png" alt="Arenora" className="h-9 w-9 rounded-xl border border-amber-500/40" />
            <div>
              <div className="flex items-center gap-1.5 font-extrabold text-white text-sm sm:text-base">
                <span>Arenora Admin</span>
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
              </div>
              <div className="text-[11px] text-slate-400 truncate max-w-[180px] sm:max-w-none">{user.email}</div>
            </div>
          </div>
          <button
            onClick={() => signOut(auth)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slatecard px-3 py-2 text-xs font-semibold text-slate-200 hover:border-red-400"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </button>
        </div>

        <nav className="mx-auto max-w-5xl px-4 pb-2.5 flex gap-2 overflow-x-auto no-scrollbar">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                tab === t.id
                  ? "bg-amber-500 text-slate-950"
                  : "bg-slatecard text-slate-300 border border-slate-800"
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-4">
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

        {tab === "OVERVIEW" && (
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
        {tab === "PAYMENTS" && (
          <PaymentsTab
            appConfig={appConfig}
            deposits={deposits}
            withdrawals={withdrawals}
            notify={notify}
          />
        )}
        {tab === "GAMES" && (
          <GamesPoolTab
            rounds={rounds}
            allEntries={entries}
            tournaments={tournaments}
            registrations={registrations}
            notify={notify}
          />
        )}
        {tab === "REFERRALS" && (
          <ReferralsTab settings={refSettings} referrals={referrals} notify={notify} />
        )}
        {tab === "USERS" && <UsersKycTab users={users} notify={notify} />}
        {tab === "TICKETS" && <TicketsLogsTab tickets={tickets} logs={logs} notify={notify} />}
      </main>
    </div>
  );
}
