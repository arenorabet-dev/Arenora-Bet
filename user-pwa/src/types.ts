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

export interface GameFilterItem {
  id: string;
  name: string;
  badge?: string;
  active: boolean;
}

export interface MiniGameSetting {
  enabled: boolean;
  minCoins: number;
  maxCoins: number;
}

export interface ArenaConfig {
  id: string;
  gameFilters: GameFilterItem[];
  dailyRewardCoins: number;
  spinEnabled: boolean;
  quizEnabled: boolean;
  miniGames?: {
    bigSmall?: MiniGameSetting;
    colorWin?: MiniGameSetting;
    galiDisawar?: MiniGameSetting;
    luckySpin?: MiniGameSetting;
    booyahQuiz?: MiniGameSetting;
  };
  updatedAt?: Timestamp | null;
}

export const DEFAULT_GAME_FILTERS: GameFilterItem[] = [
  { id: "free_fire", name: "Free Fire", badge: "FF", active: true },
  { id: "bgmi", name: "BGMI", badge: "BG", active: true },
  { id: "cod_mobile", name: "COD Mobile", badge: "COD", active: true },
  { id: "ludo", name: "Ludo", badge: "LD", active: true },
  { id: "quiz", name: "Quiz", badge: "QZ", active: true }
];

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
  kycStatus: string;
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
  favoriteTournaments?: string[];
  referralCode: string;
  referredBy?: string;
  referralRewarded: boolean;
  ageAndStateDeclared: boolean;
  tcAccepted: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface RewardClaim {
  userId: string;
  lastClaimType: "DAILY" | "SPIN" | "QUIZ" | "PROMO";
  lastCoins: number;
  lastClaimedAt?: Timestamp | null;
  streak: number;
  lastDailyAt?: Timestamp | null;
  lastSpinAt?: Timestamp | null;
  lastQuizAt?: Timestamp | null;
  lastPromoCode?: string;
}

export interface LeaderboardEntry {
  id: string;
  userId: string;
  publicId?: string;
  name: string;
  avatarUrl?: string;
  ign?: string;
  ffUid?: string;
  xp: number;
  level: number;
  matchesPlayed: number;
  matchesWon: number;
  totalKills?: number;
  coinsWon: number;
  weeklyWinnings?: number;
  weeklyKills?: number;
  weekKey?: string;
  updatedAt?: Timestamp | null;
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
  gameName?: string;
  mode: "SOLO" | "DUO" | "SQUAD";
  mapName: string;
  bannerImageBase64?: string;
  rules?: string;
  prizeTable?: string;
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

export interface PublicActivityItem {
  id: string;
  maskedId: string;
  actionText: string;
  amountInr: number;
  category: "WIN" | "TOURNAMENT" | "GAME";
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

export interface ReferralRecord {
  id: string;
  referrerId: string;
  referredId: string;
  referredNameMasked: string;
  referralCodeUsed: string;
  status: string;
  rewardAmountInr: number;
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

export function formatInr(amount: number, showDecimals = false): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0
  }).format(safe);
}

/** Alias kept for any legacy callers while displaying Real INR (₹) */
export function formatCoins(amount: number): string {
  return formatInr(amount, false);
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

export function getUserLevel(xp = 0): { level: number; currentXp: number; nextLevelXp: number; progressPct: number } {
  const safeXp = Math.max(0, Math.floor(xp));
  const level = Math.floor(safeXp / 250) + 1;
  const currentXp = safeXp % 250;
  const nextLevelXp = 250;
  const progressPct = Math.min(100, Math.round((currentXp / nextLevelXp) * 100));
  return { level, currentXp, nextLevelXp, progressPct };
}
