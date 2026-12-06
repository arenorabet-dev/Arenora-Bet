import { Timestamp } from "firebase/firestore";

export interface AppConfig {
  id: string;
  activeUpiId: string;
  merchantName: string;
  upiQrImageBase64?: string;
  cryptoEnabled?: boolean;
  cryptoNetwork?: string;
  cryptoWalletAddress?: string;
  cryptoInrRate?: number;
  minDeposit: number;
  maxDeposit: number;
  minWithdraw: number;
  maxWithdraw: number;
  bigSmallEnabled: boolean;
  colorPredictionEnabled?: boolean;
  numberDrawEnabled: boolean;
  dailyBetLimit: number;
  updatedAt?: Timestamp | null;
}

export interface PlatformConfig {
  id: string;
  apkUrl?: string;
  apkVersion?: string;
  apkReleaseNotes?: string;
  festivalTheme?: string;
  festivalStartAt?: string;
  festivalEndAt?: string;
  festivalBannerText?: string;
  updatedAt?: Timestamp | null;
}

export interface Announcement {
  id: string;
  title: string;
  message: string;
  imageBase64?: string;
  bannerType?: string;
  active: boolean;
  createdAt?: Timestamp | null;
}

export interface PromoCode {
  id: string;
  code: string;
  description: string;
  bonusType: "PERCENT" | "FLAT";
  bonusValue: number;
  minDeposit: number;
  maxBonus: number;
  maxUses: number;
  usedCount: number;
  active: boolean;
  createdAt?: Timestamp | null;
}

export interface UserProfile {
  id: string;
  userId: string;
  publicId?: string;
  name: string;
  email: string;
  phone: string;
  avatarUrl?: string;
  role: string;
  accountStatus: string;
  banReason?: string;
  wrongClaims?: number;
  profileLocked?: boolean;
  deviceId?: string;
  dailyBetDate?: string;
  dailyBetTotal?: number;
  kycStatus?: string;
  depositBalance: number;
  winningBalance: number;
  bonusBalance: number;
  savedUpiId?: string;
  savedBankAccount?: string;
  savedBankIfsc?: string;
  ffIgn?: string;
  ffUid?: string;
  xp?: number;
  matchesPlayed?: number;
  matchesWon?: number;
  totalKills?: number;
  coinsWon?: number;
  weeklyWinnings?: number;
  weeklyKills?: number;
  weekKey?: string;
  referralCode: string;
  referredBy?: string;
  referralRewarded: boolean;
  createdAt?: Timestamp | null;
}

export interface DepositRequest {
  id: string;
  userId: string;
  userName: string;
  amount: number;
  paymentMethod?: string;
  cryptoNetwork?: string;
  cryptoAmount?: string;
  utrNumber: string;
  upiIdUsed: string;
  screenshotBase64?: string;
  promoCode?: string;
  promoBonusAmount?: number;
  status: string;
  adminRemark: string;
  createdAt?: Timestamp | null;
}

export interface WithdrawalRequest {
  id: string;
  userId: string;
  userName: string;
  grossAmount: number;
  tdsAmount: number;
  netPayoutAmount: number;
  payoutMethod: string;
  upiId: string;
  bankAccount: string;
  bankIfsc: string;
  cryptoNetwork?: string;
  cryptoAddress?: string;
  status: string;
  payoutUtr: string;
  adminRemark: string;
  createdAt?: Timestamp | null;
}

export interface WalletTransaction {
  id: string;
  userId: string;
  type: string;
  walletBucket: string;
  amount: number;
  tdsAmount: number;
  netAmount: number;
  referenceId: string;
  description: string;
  status: string;
  createdAt?: Timestamp | null;
}

export interface Tournament {
  id: string;
  title: string;
  mode: "SOLO" | "DUO" | "SQUAD";
  mapName: string;
  bannerImageBase64?: string;
  entryFee: number;
  prizePool: number;
  perKillReward: number;
  maxSlots: number;
  filledSlots: number;
  startTimeLabel: string;
  status: "UPCOMING" | "LIVE" | "ENDED" | "COMPLETED" | "CANCELLED";
  endedAtMillis?: number;
  resultDeadlineMillis?: number;
  winnerDeclaredAtMillis?: number;
  roomId: string;
  roomPassword: string;
  roomReleased: boolean;
  resultSummary: string;
  createdAt?: Timestamp | null;
}

export interface TournamentRegistration {
  id: string;
  tournamentId: string;
  userId: string;
  userName: string;
  userAvatar?: string;
  userPublicId?: string;
  ign: string;
  uid: string;
  entryFeePaid: number;
  position?: number;
  kills: number;
  prizeWon: number;
  declaredResult?: "NONE" | "WIN" | "LOSS";
  resultScreenshotBase64?: string;
  declaredAtMillis?: number;
  verificationStatus?: "PENDING" | "VERIFIED_WIN" | "VERIFIED_LOSS" | "FALSE_CLAIM";
  createdAt?: Timestamp | null;
}

export interface AppNotification {
  id: string;
  userId: string;
  title: string;
  body: string;
  type: string;
  read: boolean;
  createdAt?: Timestamp | null;
}

export interface GameRound {
  id: string;
  gameType: "BIG_SMALL" | "COLOR_PREDICTION" | "NUMBER_DRAW";
  market?: string;
  title: string;
  periodCode: string;
  status: "OPEN" | "CLOSED" | "SETTLED";
  settlementMode?: "MANUAL" | "AUTO";
  payoutMultiplier: number;
  singleNumberMultiplier?: number;
  winningOutcome: string;
  minStake: number;
  maxStake: number;
  endsAtMillis?: number;
  createdAt?: Timestamp | null;
}

export interface GameEntry {
  id: string;
  userId: string;
  roundId: string;
  gameType: "BIG_SMALL" | "COLOR_PREDICTION" | "NUMBER_DRAW";
  market?: string;
  selection: string;
  stake: number;
  potentialPayout: number;
  status: "OPEN" | "WON" | "LOST";
  payout: number;
  createdAt?: Timestamp | null;
}

export interface ReferralSettings {
  enabled: boolean;
  qualifyingAction: "FIRST_APPROVED_DEPOSIT" | "FIRST_PAID_TOURNAMENT";
  minQualifyingAmount: number;
  rewardWalletBucket: "BONUS" | "WINNING";
  tier1Max: number;
  tier1RewardInr: number;
  tier2Max: number;
  tier2RewardInr: number;
  tier3RewardInr: number;
  commissionPercent: number;
  maxRewardsPerUser: number;
  wageringRuleNote: string;
}

export interface ReferralRecord {
  id: string;
  referrerId: string;
  referredId: string;
  referredNameMasked: string;
  referralCodeUsed: string;
  status: string;
  qualifyingAmount: number;
  rewardAmountInr: number;
  walletBucket: string;
  tierLabel: string;
  fraudFlags: string;
  createdAt?: Timestamp | null;
}

export interface SupportTicket {
  id: string;
  userId: string;
  userName: string;
  category: string;
  referenceId: string;
  subject: string;
  message: string;
  status: string;
  adminReply: string;
  createdAt?: Timestamp | null;
}

export interface AuditLog {
  id: string;
  adminId: string;
  adminEmail: string;
  action: string;
  targetUserId: string;
  details: string;
  createdAt?: Timestamp | null;
}

export interface OutcomeLiability {
  outcome: string;
  directStake: number;
  totalPayoutLiability: number;
  ticketCount: number;
}

export interface RoundPoolSummary {
  totalStake: number;
  totalTickets: number;
  stakeBySelection: Record<string, number>;
  ticketsBySelection: Record<string, number>;
  outcomeLiabilities: OutcomeLiability[];
  leastPayoutOutcome: string;
  leastPayoutAmount: number;
}

export function formatInr(amount: number, showDecimals = false): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0
  }).format(safe);
}

export function formatTs(ts?: Timestamp | null): string {
  if (!ts) return "Just now";
  try {
    return ts.toDate().toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit"
    });
  } catch {
    return "—";
  }
}

export function getCurrentWeekKey(date = new Date()): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

export function getUserLevel(xp = 0): number {
  return Math.floor(Math.max(0, Math.floor(xp)) / 250) + 1;
}

function normalizeSel(gameType: string, raw: string): string {
  const clean = (raw || "").trim().toUpperCase();
  if (gameType === "BIG_SMALL" || gameType === "COLOR_PREDICTION") return clean;
  const digits = clean.replace(/\D/g, "");
  return digits ? digits.padStart(2, "0") : clean;
}

export function summarizeRoundPool(gameType: string, entries: GameEntry[]): RoundPoolSummary {
  const openEntries = entries.filter((e) => e.status === "OPEN");
  const stakeBySelection: Record<string, number> = {};
  const ticketsBySelection: Record<string, number> = {};
  let totalStake = 0;

  for (const e of openEntries) {
    const key = normalizeSel(gameType, e.selection);
    totalStake += e.stake || 0;
    stakeBySelection[key] = (stakeBySelection[key] || 0) + (e.stake || 0);
    ticketsBySelection[key] = (ticketsBySelection[key] || 0) + 1;
  }

  const candidates =
    gameType === "BIG_SMALL" || gameType === "COLOR_PREDICTION"
      ? Array.from({ length: 10 }, (_, i) => String(i))
      : Array.from({ length: 100 }, (_, i) => String(i).padStart(2, "0"));

  const outcomeLiabilities: OutcomeLiability[] = candidates.map((outcome) => {
    if (gameType === "BIG_SMALL") {
      const digit = parseInt(outcome, 10);
      const sizeKey = digit >= 5 ? "BIG" : "SMALL";
      const matching = openEntries.filter((e) => {
        const s = e.selection.trim().toUpperCase();
        return s === outcome || s === sizeKey;
      });
      return {
        outcome,
        directStake: stakeBySelection[outcome] || 0,
        totalPayoutLiability: matching.reduce((acc, m) => acc + (m.potentialPayout || 0), 0),
        ticketCount: matching.length
      };
    }
    if (gameType === "COLOR_PREDICTION") {
      const digit = parseInt(outcome, 10);
      const colorMatches = [digit % 2 === 1 ? "GREEN" : "RED"];
      if (digit === 0 || digit === 5) colorMatches.push("VIOLET");
      const matching = openEntries.filter((e) => {
        const s = e.selection.trim().toUpperCase();
        return s === outcome || colorMatches.includes(s);
      });
      return {
        outcome,
        directStake: stakeBySelection[outcome] || 0,
        totalPayoutLiability: matching.reduce((acc, m) => acc + (m.potentialPayout || 0), 0),
        ticketCount: matching.length
      };
    }
    const matching = openEntries.filter((e) => normalizeSel("NUMBER_DRAW", e.selection) === outcome);
    return {
      outcome,
      directStake: stakeBySelection[outcome] || 0,
      totalPayoutLiability: matching.reduce((acc, m) => acc + (m.potentialPayout || 0), 0),
      ticketCount: matching.length
    };
  });

  const minLiability = Math.min(...outcomeLiabilities.map((o) => o.totalPayoutLiability));
  const tied = outcomeLiabilities.filter((o) => Math.abs(o.totalPayoutLiability - minLiability) < 0.01);
  const picked = tied[Math.floor(Math.random() * tied.length)] || outcomeLiabilities[0];

  return {
    totalStake,
    totalTickets: openEntries.length,
    stakeBySelection,
    ticketsBySelection,
    outcomeLiabilities,
    leastPayoutOutcome: picked.outcome,
    leastPayoutAmount: picked.totalPayoutLiability
  };
}
