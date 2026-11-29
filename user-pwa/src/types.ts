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
  name: string;
  email: string;
  phone: string;
  role: string;
  accountStatus: string;
  kycStatus: string;
  depositBalance: number;
  winningBalance: number;
  bonusBalance: number;
  savedUpiId?: string;
  savedBankAccount?: string;
  savedBankIfsc?: string;
  referralCode: string;
  referredBy?: string;
  referralRewarded: boolean;
  ageAndStateDeclared: boolean;
  tcAccepted: boolean;
  createdAt?: Timestamp | null;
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
  status: "UPCOMING" | "LIVE" | "COMPLETED" | "CANCELLED";
  roomId: string;
  roomPassword: string;
  roomReleased: boolean;
  resultSummary: string;
}

export interface TournamentRegistration {
  id: string;
  tournamentId: string;
  userId: string;
  userName: string;
  ign: string;
  uid: string;
  entryFeePaid: number;
  kills: number;
  prizeWon: number;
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
