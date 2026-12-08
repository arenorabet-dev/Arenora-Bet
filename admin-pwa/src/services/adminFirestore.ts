import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where
} from "firebase/firestore";
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  updateEmail,
  updatePassword
} from "firebase/auth";
import { auth, db, FUNCTIONS_BASE_URL } from "../firebase";
import { PlatformConfig, ReferralSettings } from "../types";

export const ADMIN_EMAIL = "arenorabet@gmail.com";
let activeAdminEmail = ADMIN_EMAIL;

export function setActiveAdminEmail(email?: string | null) {
  if (email && email.includes("@")) {
    activeAdminEmail = email.trim().toLowerCase();
  }
}

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const lower = email.trim().toLowerCase();
  return lower === ADMIN_EMAIL || lower === activeAdminEmail;
}

function requireAdminAuth() {
  const user = auth.currentUser;
  if (!user || !isAdminEmail(user.email)) {
    throw new Error("Admin authentication required.");
  }
  return { uid: user.uid, email: user.email! };
}

async function callAdminFunction<T = Record<string, unknown>>(
  endpointName: string,
  payload: Record<string, unknown> = {},
  fallbackMsg = "Admin server action failed."
): Promise<T> {
  requireAdminAuth();
  const idToken = (await auth.currentUser?.getIdToken()) || "";
  if (!idToken) throw new Error("Admin session expired. Sign in again.");

  let res: Response;
  try {
    res = await fetch(`${FUNCTIONS_BASE_URL}/${endpointName}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${idToken}`
      },
      body: JSON.stringify(payload)
    });
  } catch {
    throw new Error("Unable to reach Netlify Functions server right now.");
  }

  const data = (await res.json().catch(() => null)) as
    | ({ success?: boolean; error?: string; message?: string } & T)
    | null;
  if (!res.ok || !data?.success) {
    throw new Error(data?.message || fallbackMsg);
  }
  return data;
}

async function writeAuditLog(action: string, targetUserId: string, details: string) {
  const { uid, email } = requireAdminAuth();
  await setDoc(doc(collection(db, "audit_logs")), {
    adminId: uid,
    adminEmail: email.slice(0, 120),
    action: action.slice(0, 60),
    targetUserId: targetUserId.slice(0, 128),
    details: details.slice(0, 500),
    createdAt: serverTimestamp()
  });
}

export async function saveAppConfig(params: {
  activeUpiId: string;
  merchantName: string;
  upiQrImageBase64: string;
  cryptoEnabled: boolean;
  cryptoNetwork: string;
  cryptoWalletAddress: string;
  cryptoInrRate: number;
  minDeposit: number;
  maxDeposit: number;
  minWithdraw: number;
  maxWithdraw: number;
  bigSmallEnabled: boolean;
  colorPredictionEnabled: boolean;
  numberDrawEnabled: boolean;
  dailyBetLimit: number;
}) {
  requireAdminAuth();
  const upi = params.activeUpiId.trim();
  const merch = params.merchantName.trim();
  if (upi.length < 3) throw new Error("Active UPI ID must be at least 3 characters.");
  if (merch.length < 2) throw new Error("Merchant name must be at least 2 characters.");
  if (params.cryptoEnabled && params.cryptoWalletAddress.trim().length < 8) {
    throw new Error("Enter a valid Crypto Wallet Address when Crypto is enabled.");
  }

  await setDoc(doc(db, "app_config", "payments"), {
    activeUpiId: upi.slice(0, 100),
    merchantName: merch.slice(0, 80),
    upiQrImageBase64: (params.upiQrImageBase64 || "").slice(0, 290000),
    cryptoEnabled: params.cryptoEnabled,
    cryptoNetwork: (params.cryptoNetwork || "USDT (TRC20)").trim().slice(0, 50),
    cryptoWalletAddress: (params.cryptoWalletAddress || "").trim().slice(0, 140),
    cryptoInrRate: Math.max(1, params.cryptoInrRate || 85),
    minDeposit: Math.max(1, params.minDeposit),
    maxDeposit: Math.max(params.minDeposit, params.maxDeposit),
    minWithdraw: Math.max(1, params.minWithdraw),
    maxWithdraw: Math.max(params.minWithdraw, params.maxWithdraw),
    bigSmallEnabled: params.bigSmallEnabled,
    colorPredictionEnabled: params.colorPredictionEnabled,
    numberDrawEnabled: params.numberDrawEnabled,
    dailyBetLimit: Math.max(10, params.dailyBetLimit),
    updatedAt: serverTimestamp()
  });

  await writeAuditLog(
    "UPDATE_PAYMENT_CONFIG",
    "SYSTEM",
    `UPI=${upi}, Crypto=${params.cryptoEnabled ? params.cryptoNetwork : "OFF"}`
  );
}

export async function processDeposit(depositId: string, approve: boolean, remark: string) {
  await callAdminFunction(
    "adminVerifyDeposit",
    { depositId, approve, remark },
    "Failed to process deposit."
  );
}

export async function processWithdrawal(
  withdrawalId: string,
  approve: boolean,
  payoutUtr: string,
  remark: string
) {
  if (approve && payoutUtr.trim().length < 4) {
    throw new Error("Enter Bank/UPI UTR or Crypto TxHash (min 4 chars).");
  }
  await callAdminFunction(
    "adminProcessWithdrawal",
    { withdrawalId, approve, payoutUtr: payoutUtr.trim(), remark },
    "Failed to process withdrawal."
  );
}

export async function setRoundSettlementMode(roundId: string, mode: "MANUAL" | "AUTO") {
  requireAdminAuth();
  await updateDoc(doc(db, "game_rounds", roundId), {
    settlementMode: mode,
    updatedAt: serverTimestamp()
  });
  await writeAuditLog("GAME_ROUND_MODE", "SYSTEM", `Round ${roundId} settlementMode -> ${mode}`);
}

export async function settleGameRound(
  roundId: string,
  winningOutcome: string,
  isAutoMode = false
): Promise<string> {
  const raw = winningOutcome.trim().toUpperCase();
  if (!raw && !isAutoMode) throw new Error("Enter the winning outcome.");

  const res = await callAdminFunction<{ winningOutcome?: string }>(
    "settleExpiredGameRounds",
    {
      roundId,
      autoLeastPayout: Boolean(isAutoMode),
      winningOutcome: raw
    },
    "Failed to settle round."
  );
  return String(res.winningOutcome || raw);
}

export async function autoSettleLeastPayoutRound(roundId: string): Promise<string> {
  const res = await callAdminFunction<{ winningOutcome?: string }>(
    "settleExpiredGameRounds",
    {
      roundId,
      autoLeastPayout: true
    },
    "Failed to auto-settle round."
  );
  return String(res.winningOutcome || "");
}

export async function triggerAutoSettleExpired() {
  await callAdminFunction(
    "settleExpiredGameRounds",
    {},
    "Failed to sync expired rounds."
  );
}

export async function createGameRound(params: {
  gameType: "BIG_SMALL" | "COLOR_PREDICTION" | "NUMBER_DRAW";
  market: string;
  title: string;
  periodCode: string;
  multiplier: number;
  minStake: number;
  maxStake: number;
}) {
  requireAdminAuth();
  const payload: Record<string, unknown> = {
    gameType: params.gameType,
    market: params.market.trim().toUpperCase(),
    title: params.title.trim(),
    periodCode: params.periodCode.trim(),
    status: "OPEN",
    settlementMode: "AUTO",
    payoutMultiplier: Math.max(1.1, params.multiplier),
    singleNumberMultiplier: 9.0,
    winningOutcome: "",
    minStake: Math.max(10, params.minStake),
    maxStake: Math.max(params.minStake, params.maxStake),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };
  if (params.gameType === "BIG_SMALL" || params.gameType === "COLOR_PREDICTION") {
    payload.endsAtMillis = Math.floor(Date.now() + 180000);
  }
  await setDoc(doc(collection(db, "game_rounds")), payload);
  await writeAuditLog("GAME_ROUND_CREATED", "SYSTEM", `Opened ${params.market} ${params.periodCode}`);
}

export async function syncLiveGameRounds() {
  await callAdminFunction(
    "ensureActiveGameLobbies",
    {},
    "Failed to sync live game lobbies."
  );
}

export async function createTournament(params: {
  title: string;
  mode: "SOLO" | "DUO" | "SQUAD";
  mapName: string;
  bannerImageBase64?: string;
  entryFee: number;
  prizePool: number;
  perKillReward: number;
  maxSlots: number;
  startTimeLabel: string;
}) {
  requireAdminAuth();
  await setDoc(doc(collection(db, "tournaments")), {
    title: params.title.trim(),
    mode: params.mode,
    mapName: params.mapName.trim() || "Bermuda",
    bannerImageBase64: (params.bannerImageBase64 || "").slice(0, 290000),
    entryFee: Math.max(0, params.entryFee),
    prizePool: Math.max(0, params.prizePool),
    perKillReward: Math.max(0, params.perKillReward),
    maxSlots: Math.min(100, Math.max(2, Math.floor(params.maxSlots))),
    filledSlots: 0,
    startTimeLabel: params.startTimeLabel.trim() || "Scheduled",
    status: "UPCOMING",
    roomId: "",
    roomPassword: "",
    roomReleased: false,
    resultSummary: "",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
  await writeAuditLog("TOURNAMENT_CREATED", "SYSTEM", `Created ${params.title}`);
}

export async function updateTournamentRoom(
  tournamentId: string,
  roomId: string,
  roomPassword: string,
  roomReleased: boolean,
  status: string
) {
  requireAdminAuth();
  const patch: Record<string, unknown> = {
    roomId: roomId.trim().slice(0, 40),
    roomPassword: roomPassword.trim().slice(0, 40),
    roomReleased,
    status,
    updatedAt: serverTimestamp()
  };
  if (status === "ENDED") {
    const nowMs = Date.now();
    patch.endedAtMillis = nowMs;
    patch.resultDeadlineMillis = nowMs + 15 * 60 * 1000;
  }
  await updateDoc(doc(db, "tournaments", tournamentId), patch);
  await writeAuditLog("TOURNAMENT_ROOM_UPDATED", "SYSTEM", `Tournament ${tournamentId} -> ${status}`);
}

export async function endTournamentMatch(tournamentId: string) {
  requireAdminAuth();
  const nowMs = Date.now();
  await updateDoc(doc(db, "tournaments", tournamentId), {
    status: "ENDED",
    endedAtMillis: nowMs,
    resultDeadlineMillis: nowMs + 15 * 60 * 1000,
    updatedAt: serverTimestamp()
  });
  await writeAuditLog("TOURNAMENT_MATCH_ENDED", "SYSTEM", `Ended match ${tournamentId} (15m result window)`);
}

export async function verifyTournamentPlayerClaim(params: {
  tournamentId: string;
  registrationId: string;
  verdict: "VERIFIED_WIN" | "VERIFIED_LOSS" | "FALSE_CLAIM";
}) {
  await callAdminFunction(
    "adminSetTournamentResult",
    {
      mode: "VERIFY_CLAIM",
      tournamentId: params.tournamentId,
      registrationId: params.registrationId,
      verdict: params.verdict
    },
    "Failed to verify player claim."
  );
}

export async function distributeTournamentPrize(
  tournamentId: string,
  registrationId: string,
  position: number,
  kills: number,
  prizeAmount: number,
  resultSummary: string
) {
  await callAdminFunction(
    "adminSetTournamentResult",
    {
      mode: "DISTRIBUTE_PRIZE",
      tournamentId,
      registrationId,
      position,
      kills,
      prizeAmount,
      resultSummary
    },
    "Failed to distribute tournament prize."
  );
}

export async function adminResetUserAvatar(targetUserId: string) {
  requireAdminAuth();
  await updateDoc(doc(db, "users", targetUserId), {
    avatarUrl: "",
    updatedAt: serverTimestamp()
  });
  const lbRef = doc(db, "leaderboard", targetUserId);
  const lbSnap = await getDoc(lbRef);
  if (lbSnap.exists()) {
    await updateDoc(lbRef, {
      avatarUrl: "",
      updatedAt: serverTimestamp()
    });
  }
  await writeAuditLog("USER_AVATAR_RESET", targetUserId, `Reset avatar for ${targetUserId}`);
}

// --- User Management via Netlify Functions (Block/Unblock, Password, Balances, Bonus, Delete) ---

export async function adminBlockUser(targetUserId: string, ban: boolean) {
  await callAdminFunction(
    "adminBanUser",
    { action: ban ? "BLOCK" : "UNBLOCK", targetUserId },
    "Failed to update user status."
  );
}

export async function adminChangeUserPassword(targetUserId: string, newPassword: string) {
  if (newPassword.length < 8) throw new Error("New password must be at least 8 characters.");
  await callAdminFunction(
    "adminBanUser",
    { action: "UPDATE_PASSWORD", targetUserId, newPassword },
    "Failed to update user password."
  );
}

export async function adminSetUserBalances(
  targetUserId: string,
  depositBalance: number,
  winningBalance: number,
  bonusBalance: number,
  reason: string
) {
  await callAdminFunction(
    "adminCreditWallet",
    {
      mode: "SET_BALANCES",
      targetUserId,
      depositBalance: Math.max(0, depositBalance),
      winningBalance: Math.max(0, winningBalance),
      bonusBalance: Math.max(0, bonusBalance),
      reason: reason.trim() || "Admin balance update"
    },
    "Failed to update user balances."
  );
}

export async function adminGrantBonus(targetUserId: string, bonusAmount: number, reason: string) {
  if (bonusAmount <= 0) throw new Error("Bonus amount must be greater than 0.");
  await callAdminFunction(
    "adminCreditWallet",
    {
      mode: "CREDIT_BONUS",
      targetUserId,
      bonusAmount,
      reason: reason.trim() || "Special Admin Bonus Cash"
    },
    "Failed to grant bonus."
  );
}

export async function adminDeleteUser(targetUserId: string) {
  await callAdminFunction(
    "adminBanUser",
    { action: "DELETE_USER", targetUserId },
    "Failed to delete user account."
  );
}

// --- Banners & Announcements ---

export async function createAnnouncement(
  title: string,
  message: string,
  bannerType = "OFFER",
  imageBase64 = ""
) {
  requireAdminAuth();
  await setDoc(doc(collection(db, "announcements")), {
    title: title.trim().slice(0, 120),
    message: message.trim().slice(0, 1000),
    bannerType: bannerType.trim().slice(0, 30) || "OFFER",
    imageBase64: (imageBase64 || "").slice(0, 290000),
    active: true,
    createdAt: serverTimestamp()
  });
  await writeAuditLog("BANNER_CREATED", "SYSTEM", `${bannerType}: ${title.trim().slice(0, 100)}`);
}

export async function toggleAnnouncement(id: string, active: boolean) {
  requireAdminAuth();
  await updateDoc(doc(db, "announcements", id), { active });
}

export async function deleteAnnouncement(id: string) {
  requireAdminAuth();
  await deleteDoc(doc(db, "announcements", id));
  await writeAuditLog("BANNER_DELETED", "SYSTEM", `Deleted banner ${id}`);
}

// --- Promo Codes ---

export async function createPromoCode(params: {
  code: string;
  description: string;
  bonusType: "PERCENT" | "FLAT";
  bonusValue: number;
  minDeposit: number;
  maxBonus: number;
  maxUses: number;
}) {
  requireAdminAuth();
  const cleanCode = params.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
  if (cleanCode.length < 2 || cleanCode.length > 32) {
    throw new Error("Promo code must be 2–32 alphanumeric characters.");
  }
  await setDoc(doc(db, "promo_codes", cleanCode), {
    code: cleanCode,
    description: params.description.trim().slice(0, 200) || `Extra deposit bonus (${cleanCode})`,
    bonusType: params.bonusType,
    bonusValue: Math.max(1, params.bonusValue),
    minDeposit: Math.max(0, params.minDeposit),
    maxBonus: Math.max(0, params.maxBonus),
    maxUses: Math.max(1, Math.floor(params.maxUses)),
    usedCount: 0,
    active: true,
    createdAt: serverTimestamp()
  });
  await writeAuditLog("PROMO_CREATED", "SYSTEM", `Created promo ${cleanCode}`);
}

export async function togglePromoCode(code: string, active: boolean) {
  requireAdminAuth();
  await updateDoc(doc(db, "promo_codes", code), { active });
}

export async function deletePromoCode(code: string) {
  requireAdminAuth();
  await deleteDoc(doc(db, "promo_codes", code));
  await writeAuditLog("PROMO_DELETED", "SYSTEM", `Deleted promo ${code}`);
}

export async function replyTicket(ticketId: string, reply: string, closeTicket: boolean) {
  requireAdminAuth();
  const nextStatus = closeTicket ? "CLOSED" : "IN_PROGRESS";
  await updateDoc(doc(db, "support_tickets", ticketId), {
    adminReply: reply.trim().slice(0, 1500),
    status: nextStatus,
    updatedAt: serverTimestamp()
  });
  await writeAuditLog("TICKET_UPDATED", "SYSTEM", `Ticket ${ticketId} -> ${nextStatus}`);
}

export async function saveReferralSettings(settings: ReferralSettings) {
  requireAdminAuth();
  await setDoc(doc(db, "referralSettings", "config"), {
    enabled: settings.enabled,
    qualifyingAction: settings.qualifyingAction,
    minQualifyingAmount: Math.max(0, settings.minQualifyingAmount),
    rewardWalletBucket: settings.rewardWalletBucket,
    tier1Max: Math.max(1, Math.floor(settings.tier1Max)),
    tier1RewardInr: Math.max(0, settings.tier1RewardInr),
    tier2Max: Math.max(Math.floor(settings.tier1Max) + 1, Math.floor(settings.tier2Max)),
    tier2RewardInr: Math.max(0, settings.tier2RewardInr),
    tier3RewardInr: Math.max(0, settings.tier3RewardInr),
    commissionPercent: Math.min(50, Math.max(0, settings.commissionPercent)),
    maxRewardsPerUser: Math.max(1, Math.floor(settings.maxRewardsPerUser)),
    wageringRuleNote: settings.wageringRuleNote.trim().slice(0, 300),
    updatedAt: serverTimestamp()
  });
  await writeAuditLog("UPDATE_REFERRAL_SETTINGS", "SYSTEM", `Referral enabled=${settings.enabled}`);
}

export async function processReferralPayout(
  referralId: string,
  action: "CREDIT" | "REJECT" | "REVOKE",
  reason: string
) {
  await callAdminFunction(
    "adminCreditWallet",
    {
      mode: "REFERRAL_PAYOUT",
      referralId,
      action,
      reason: reason.trim()
    },
    "Failed to process referral payout."
  );
}

export async function adminUnlockAndEditProfile(params: {
  targetUserId: string;
  profileLocked: boolean;
  name?: string;
  ffIgn?: string;
  ffUid?: string;
}) {
  requireAdminAuth();
  const patch: Record<string, unknown> = {
    profileLocked: params.profileLocked,
    updatedAt: serverTimestamp()
  };
  if (params.name && params.name.trim().length >= 2) {
    patch.name = params.name.trim().slice(0, 80);
  }
  if (params.ffIgn !== undefined) patch.ffIgn = params.ffIgn.trim().slice(0, 40);
  if (params.ffUid !== undefined) patch.ffUid = params.ffUid.trim().slice(0, 24);
  await updateDoc(doc(db, "users", params.targetUserId), patch);
  await writeAuditLog(
    params.profileLocked ? "PROFILE_LOCKED" : "PROFILE_UNLOCKED",
    params.targetUserId,
    `Profile lock=${params.profileLocked}`
  );
}

export async function savePlatformConfig(params: Omit<PlatformConfig, "id" | "updatedAt">) {
  requireAdminAuth();
  await setDoc(doc(db, "app_config", "platform"), {
    apkUrl: (params.apkUrl || "").trim().slice(0, 500),
    apkVersion: (params.apkVersion || "").trim().slice(0, 40),
    apkReleaseNotes: (params.apkReleaseNotes || "").trim().slice(0, 1000),
    festivalTheme: (params.festivalTheme || "DEFAULT").trim().slice(0, 40),
    festivalStartAt: (params.festivalStartAt || "").trim().slice(0, 40),
    festivalEndAt: (params.festivalEndAt || "").trim().slice(0, 40),
    festivalBannerText: (params.festivalBannerText || "").trim().slice(0, 200),
    updatedAt: serverTimestamp()
  });
  await writeAuditLog(
    "PLATFORM_CONFIG_UPDATED",
    "SYSTEM",
    `Theme=${params.festivalTheme || "DEFAULT"}, APK=${params.apkVersion || "—"}`
  );
}

export async function sendAdminNotification(params: {
  userId: string;
  title: string;
  body: string;
  type?: string;
}) {
  requireAdminAuth();
  const cleanTitle = params.title.trim().slice(0, 120);
  const cleanBody = params.body.trim().slice(0, 500);
  if (cleanTitle.length < 2) throw new Error("Notification title must be at least 2 characters.");
  if (cleanBody.length < 2) throw new Error("Notification message must be at least 2 characters.");

  await setDoc(doc(collection(db, "notifications")), {
    userId: (params.userId || "ALL").trim() || "ALL",
    title: cleanTitle,
    body: cleanBody,
    type: (params.type || "ANNOUNCEMENT").trim().slice(0, 40),
    read: false,
    createdAt: serverTimestamp()
  });
  await writeAuditLog("NOTIFICATION_SENT", params.userId || "ALL", cleanTitle);
}

export async function updateAdminCredentials(params: {
  currentPassword: string;
  newEmail?: string;
  newPassword?: string;
}) {
  requireAdminAuth();
  const user = auth.currentUser;
  if (!user || !user.email) throw new Error("Admin not signed in.");
  const cred = EmailAuthProvider.credential(user.email, params.currentPassword);
  await reauthenticateWithCredential(user, cred);

  const nextEmail = (params.newEmail || "").trim().toLowerCase();
  if (nextEmail && nextEmail !== user.email.toLowerCase()) {
    await setDoc(doc(db, "admins", "primary"), {
      email: nextEmail.slice(0, 120),
      updatedAt: serverTimestamp()
    });
    setActiveAdminEmail(nextEmail);
    await updateEmail(user, nextEmail);
    await user.getIdToken(true);
  }
  if (params.newPassword && params.newPassword.trim().length >= 8) {
    await updatePassword(user, params.newPassword.trim());
  }
  await writeAuditLog("ADMIN_CREDENTIALS_UPDATED", user.uid, "Updated admin credentials");
}

export async function loadUserTransactionsAdmin(userId: string) {
  requireAdminAuth();
  const snap = await getDocs(query(collection(db, "transactions"), where("userId", "==", userId)));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function adminUpdateTransactionStatus(
  txId: string,
  userId: string,
  status: "COMPLETED" | "REJECTED" | "REVOKED",
  reason: string
) {
  requireAdminAuth();
  await updateDoc(doc(db, "transactions", txId), { status });
  await writeAuditLog(
    "TX_STATUS_UPDATED",
    userId,
    `Updated transaction ${txId} -> ${status}: ${(reason || "Admin review").slice(0, 120)}`
  );
}
