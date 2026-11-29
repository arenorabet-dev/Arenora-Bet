import { useEffect, useState } from "react";
import { User, onAuthStateChanged } from "firebase/auth";
import { collection, doc, onSnapshot, orderBy, query, where } from "firebase/firestore";
import { Gamepad2, Home, LifeBuoy, User as UserIcon, Wallet } from "lucide-react";
import { auth, db } from "./firebase";
import { InstallPrompt } from "./components/InstallPrompt";
import { AuthView } from "./components/AuthView";
import { HomeTab, PlayGameSection } from "./components/HomeTab";
import { PlayTab } from "./components/PlayTab";
import { WalletTab } from "./components/WalletTab";
import { SupportTab } from "./components/SupportTab";
import { ProfileTab } from "./components/ProfileTab";
import { ensureLiveLobbiesAndSettle } from "./services/playerFirestore";
import {
  Announcement,
  AppConfig,
  DepositRequest,
  GameEntry,
  GameRound,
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

type NavTab = "HOME" | "PLAY" | "WALLET" | "SUPPORT" | "PROFILE";

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [tab, setTab] = useState<NavTab>("HOME");
  const [playSection, setPlaySection] = useState<PlayGameSection>("FREE_FIRE");
  const [walletMode, setWalletMode] = useState<"DEPOSIT" | "WITHDRAW" | "PASSBOOK">("DEPOSIT");
  const [toast, setToast] = useState<{ msg: string; isError: boolean } | null>(null);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [appConfig, setAppConfig] = useState<AppConfig | null>(null);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [promoCodes, setPromoCodes] = useState<PromoCode[]>([]);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [registrations, setRegistrations] = useState<TournamentRegistration[]>([]);
  const [rounds, setRounds] = useState<GameRound[]>([]);
  const [myEntries, setMyEntries] = useState<GameEntry[]>([]);
  const [deposits, setDeposits] = useState<DepositRequest[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequest[]>([]);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [referrals, setReferrals] = useState<ReferralRecord[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);

  function notify(msg: string, isError = false) {
    setToast({ msg, isError });
    window.setTimeout(() => {
      setToast((prev) => (prev?.msg === msg ? null : prev));
    }, 3600);
  }

  useEffect(() => {
    const t = window.setTimeout(() => setShowSplash(false), 1100);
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
      return;
    }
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
      onSnapshot(query(collection(db, "transactions"), where("userId", "==", uid)), (s) =>
        setTransactions(
          s.docs
            .map((d) => ({ id: d.id, ...d.data() } as WalletTransaction))
            .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0))
        )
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

  if (showSplash || !authReady) {
    return (
      <div className="min-h-screen bg-obsidian flex flex-col items-center justify-center p-6 text-center space-y-4">
        <img
          src="/arenora-logo.png"
          alt="Arenora Bet"
          className="h-32 w-32 rounded-3xl border border-amber-500/40 bg-slatecard p-1.5 shadow-2xl"
        />
        <div>
          <h1 className="text-2xl font-black tracking-tight text-white">ARENORA BET</h1>
          <p className="text-xs font-semibold text-amber-400">Free Fire Custom Rooms &bull; Real INR</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        {toast && (
          <div className="fixed top-4 left-1/2 z-50 -translate-x-1/2 rounded-xl border border-amber-500/40 bg-slatecard px-4 py-2.5 text-xs font-bold text-white shadow-xl">
            {toast.msg}
          </div>
        )}
        <AuthView notify={notify} />
      </>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-obsidian flex items-center justify-center text-sm text-slate-300">
        Loading your Arenora wallet...
      </div>
    );
  }

  const totalCash = (profile.depositBalance || 0) + (profile.winningBalance || 0);
  const navItems: { id: NavTab; label: string; icon: React.ReactNode }[] = [
    { id: "HOME", label: "Home", icon: <Home className="h-5 w-5" /> },
    { id: "PLAY", label: "Play", icon: <Gamepad2 className="h-5 w-5" /> },
    { id: "WALLET", label: "Wallet", icon: <Wallet className="h-5 w-5" /> },
    { id: "SUPPORT", label: "Support", icon: <LifeBuoy className="h-5 w-5" /> },
    { id: "PROFILE", label: "Profile", icon: <UserIcon className="h-5 w-5" /> }
  ];

  return (
    <div className="min-h-screen bg-obsidian text-slate-100 pb-24 lg:pb-6 lg:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-60 lg:flex-col lg:justify-between border-r border-slate-800 bg-slatecard p-4 sticky top-0 h-screen">
        <div className="space-y-6">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-800">
            <img src="/arenora-logo.png" alt="Arenora" className="h-10 w-10 rounded-xl border border-amber-500/40" />
            <div>
              <div className="font-black text-white text-sm">ARENORA BET</div>
              <div className="text-[11px] text-amber-400">Real INR Arena</div>
            </div>
          </div>
          <nav className="space-y-1">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold transition ${
                  tab === item.id ? "bg-amber-500 text-slate-950" : "text-slate-300 hover:bg-slate-elevated"
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </nav>
        </div>
        <div className="rounded-xl border border-slate-800 bg-obsidian-deep p-3 text-xs">
          <div className="text-slate-400">Cash Balance</div>
          <div className="font-black text-emerald-300 text-base tabular-nums">{formatInr(totalCash)}</div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0">
        <header className="sticky top-0 z-30 border-b border-slate-800 bg-obsidian/95 backdrop-blur safe-top">
          <div className="mx-auto max-w-3xl px-4 py-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <img src="/arenora-logo.png" alt="Arenora Bet" className="h-9 w-9 rounded-xl border border-amber-500/40 lg:hidden" />
              <div>
                <div className="font-black text-white text-sm tracking-tight">ARENORA BET</div>
                <div className="text-[11px] text-slate-400">Hi, {profile.name}</div>
              </div>
            </div>
            <button
              onClick={() => {
                setWalletMode("DEPOSIT");
                setTab("WALLET");
              }}
              className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-1.5 text-xs font-extrabold tabular-nums text-emerald-300"
            >
              {formatInr(totalCash)} +
            </button>
          </div>
        </header>

        <main className="mx-auto max-w-3xl px-4 py-4">
          <InstallPrompt />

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

          {profile.accountStatus === "BANNED" && (
            <div className="mb-4 rounded-2xl border border-red-500/50 bg-red-950/60 p-4 text-sm text-red-200">
              Your account has been restricted by Admin. Contact Support for assistance.
            </div>
          )}

          {tab === "HOME" && (
            <HomeTab
              profile={profile}
              announcements={announcements}
              tournaments={tournaments}
              onOpenWallet={(m) => {
                setWalletMode(m);
                setTab("WALLET");
              }}
              onOpenGame={(g) => {
                setPlaySection(g);
                setTab("PLAY");
              }}
            />
          )}

          {tab === "PLAY" && (
            <PlayTab
              activeGame={playSection}
              onChangeGame={setPlaySection}
              appConfig={appConfig}
              tournaments={tournaments}
              registrations={registrations}
              rounds={rounds}
              myEntries={myEntries}
              notify={notify}
            />
          )}

          {tab === "WALLET" && (
            <WalletTab
              initialMode={walletMode}
              profile={profile}
              appConfig={appConfig}
              promoCodes={promoCodes}
              deposits={deposits}
              withdrawals={withdrawals}
              transactions={transactions}
              notify={notify}
            />
          )}

          {tab === "SUPPORT" && (
            <SupportTab profile={profile} tickets={tickets} notify={notify} />
          )}

          {tab === "PROFILE" && (
            <ProfileTab profile={profile} referrals={referrals} notify={notify} />
          )}
        </main>
      </div>

      {/* Mobile / iPhone Bottom Navigation */}
      <nav className="fixed bottom-0 inset-x-0 z-40 border-t border-slate-800 bg-slatecard/95 backdrop-blur safe-bottom lg:hidden">
        <div className="mx-auto max-w-md grid grid-cols-5">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`flex flex-col items-center justify-center py-2 text-[11px] font-bold ${
                tab === item.id ? "text-amber-400" : "text-slate-400"
              }`}
            >
              {item.icon}
              <span className="mt-0.5">{item.label}</span>
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}
