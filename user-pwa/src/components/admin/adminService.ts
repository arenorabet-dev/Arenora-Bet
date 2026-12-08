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
import { auth, db, FUNCTIONS_BASE_URL } from "../../firebase";
import { AppConfig, ArenaConfig, GameEntry, GameFilterItem, PlatformConfig } from "../../types";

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
    throw new Error("Admin session required.");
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

export async function saveArenaConfig(params: {
  gameFilters: GameFilterItem[];
  dailyRewardCoins: number;
  spinEnabled?: boolean;
  quizEnabled?: boolean;
  miniGames: ArenaConfig["miniGames"];
}) {
  requireAdminAuth();
  const sanitizedMiniGames = {
    bigSmall: params.miniGames?.bigSmall || { enabled: true, minCoins: 10, maxCoins: 5000 },
    colorWin: params.miniGames?.colorWin || { enabled: true, minCoins: 10, maxCoins: 5000 },
    galiDisawar: params.miniGames?.galiDisawar || { enabled: true, minCoins: 10, maxCoins: 5000 }
  };

  await setDoc(
    doc(db, "arena_config", "arena"),
    {
      gameFilters: params.gameFilters,
      dailyRewardCoins: Math.min(250, Math.max(10, Math.round(params.dailyRewardCoins))),
      spinEnabled: false,
      quizEnabled: false,
      miniGames: sanitizedMiniGames,
      updatedAt: serverTimestamp()
    },
    { merge: true }
  );

  const payRef = doc(db, "app_config", "payments");
  const paySnap = await getDoc(payRef);
  if (paySnap.exists()) {
    await updateDoc(payRef, {
      bigSmallEnabled: sanitizedMiniGames.bigSmall.enabled,
      colorPredictionEnabled: sanitizedMiniGames.colorWin.enabled,
      numberDrawEnabled: sanitizedMiniGames.galiDisawar.enabled,
      updatedAt: serverTimestamp()
    });
  } else {
    await setDoc(payRef, {
      activeUpiId: "arenora@upi",
      merchantName: "Arenora Bet",
      upiQrImageBase64: "",
      cryptoEnabled: true,
      cryptoNetwork: "USDT (TRC20)",
      cryptoWalletAddress: "",
      cryptoInrRate: 88,
      minDeposit: 50,
      maxDeposit: 50000,
      minWithdraw: 100,
      maxWithdraw: 25000,
      bigSmallEnabled: sanitizedMiniGames.bigSmall.enabled,
      colorPredictionEnabled: sanitizedMiniGames.colorWin.enabled,
      numberDrawEnabled: sanitizedMiniGames.galiDisawar.enabled,
      dailyBetLimit: 25000,
      updatedAt: serverTimestamp()
    });
  }

  await writeAuditLog("ARENA_CONFIG_UPDATED", "SYSTEM", "Updated game filters & mini-game settings");
}

export async function savePaymentAppConfig(params: {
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
  existingConfig?: AppConfig | null;
}) {
  requireAdminAuth();
  const activeUpiId = params.activeUpiId.trim().slice(0, 100);
  const merchantName = params.merchantName.trim().slice(0, 80);
  if (activeUpiId.length < 3) throw new Error("Enter a valid UPI ID (min 3 characters).");
  if (merchantName.length < 2) throw new Error("Enter merchant name (min 2 characters).");

  const minDeposit = Math.max(10, Math.round(params.minDeposit));
  const maxDeposit = Math.max(minDeposit, Math.round(params.maxDeposit));
  const minWithdraw = Math.max(100, Math.round(params.minWithdraw));
  const maxWithdraw = Math.max(minWithdraw, Math.round(params.maxWithdraw));
  const cryptoInrRate = Math.max(1, Number(params.cryptoInrRate) || 88);

  await setDoc(doc(db, "app_config", "payments"), {
    activeUpiId,
    merchantName,
    upiQrImageBase64: (params.upiQrImageBase64 || "").slice(0, 290000),
    cryptoEnabled: Boolean(params.cryptoEnabled),
    cryptoNetwork: (params.cryptoNetwork.trim() || "USDT (TRC20)").slice(0, 50),
    cryptoWalletAddress: params.cryptoWalletAddress.trim().slice(0, 140),
    cryptoInrRate,
    minDeposit,
    maxDeposit,
    minWithdraw,
    maxWithdraw,
    bigSmallEnabled: params.existingConfig?.bigSmallEnabled ?? true,
    colorPredictionEnabled: params.existingConfig?.colorPredictionEnabled ?? true,
    numberDrawEnabled: params.existingConfig?.numberDrawEnabled ?? true,
    dailyBetLimit: params.existingConfig?.dailyBetLimit ?? 25000,
    updatedAt: serverTimestamp()
  });

  await writeAuditLog(
    "PAYMENT_CONFIG_UPDATED",
    "SYSTEM",
    `Updated UPI (${activeUpiId}) & Crypto (${params.cryptoEnabled ? params.cryptoNetwork : "OFF"})`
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
  const cleanUtr = payoutUtr.trim().slice(0, 100);
  if (approve && cleanUtr.length < 4) {
    throw new Error("Enter the manual Payout UTR / TxHash before approving.");
  }
  await callAdminFunction(
    "adminProcessWithdrawal",
    { withdrawalId, approve, payoutUtr: cleanUtr, remark },
    "Failed to process withdrawal."
  );
}

export async function adminResetUserAvatar(targetUserId: string) {
  requireAdminAuth();
  await updateDoc(doc(db, "users", targetUserId), {
    avatarUrl: "",
    updatedAt: serverTimestamp()
  });
  await updateDoc(doc(db, "leaderboard", targetUserId), {
    avatarUrl: "",
    updatedAt: serverTimestamp()
  }).catch(() => {});
  await writeAuditLog("AVATAR_RESET", targetUserId, "Reset player profile photo to default");
}

export async function createOrUpdateTournament(params: {
  id?: string;
  title: string;
  gameName: string;
  mode: "SOLO" | "DUO" | "SQUAD";
  mapName: string;
  rules: string;
  prizeTable: string;
  bannerImageBase64?: string;
  entryFee: number;
  prizePool: number;
  perKillReward: number;
  maxSlots: number;
  startTimeLabel: string;
}) {
  requireAdminAuth();
  const payload = {
    title: params.title.trim().slice(0, 100),
    gameName: params.gameName.trim().slice(0, 40) || "Free Fire",
    mode: params.mode,
    mapName: params.mapName.trim().slice(0, 40) || "Bermuda",
    rules: params.rules.trim().slice(0, 2000),
    prizeTable: params.prizeTable.trim().slice(0, 1000),
    bannerImageBase64: (params.bannerImageBase64 || "").slice(0, 290000),
    entryFee: Math.max(0, Math.round(params.entryFee)),
    prizePool: Math.max(0, Math.round(params.prizePool)),
    perKillReward: Math.max(0, Math.round(params.perKillReward)),
    maxSlots: Math.min(100, Math.max(2, Math.floor(params.maxSlots))),
    startTimeLabel: params.startTimeLabel.trim().slice(0, 60) || "Scheduled",
    updatedAt: serverTimestamp()
  };

  if (params.id) {
    await updateDoc(doc(db, "tournaments", params.id), payload);
    await writeAuditLog("TOURNAMENT_UPDATED", "SYSTEM", `Updated ${payload.title}`);
  } else {
    await setDoc(doc(collection(db, "tournaments")), {
      ...payload,
      filledSlots: 0,
      status: "UPCOMING",
      roomId: "",
      roomPassword: "",
      roomReleased: false,
      resultSummary: "",
      createdAt: serverTimestamp()
    });
    await writeAuditLog("TOURNAMENT_CREATED", "SYSTEM", `Created ${payload.title}`);
  }
}

export async function deleteTournament(tournamentId: string, title: string) {
  requireAdminAuth();
  await deleteDoc(doc(db, "tournaments", tournamentId));
  await writeAuditLog("TOURNAMENT_DELETED", "SYSTEM", `Deleted tournament ${title}`);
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
  await writeAuditLog(
    "TOURNAMENT_MATCH_ENDED",
    "SYSTEM",
    `Ended match ${tournamentId} (15-min result declaration started)`
  );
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
    "Failed to verify tournament claim."
  );
}

export async function distributeTournamentPrize(
  tournamentId: string,
  registrationId: string,
  position: number,
  kills: number,
  prizeInr: number,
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
      prizeAmount: prizeInr,
      resultSummary
    },
    "Failed to distribute tournament prize."
  );
}

export async function adminToggleBan(targetUserId: string, ban: boolean) {
  await callAdminFunction(
    "adminBanUser",
    {
      targetUserId,
      action: ban ? "BLOCK" : "UNBLOCK",
      ban,
      reason: ban ? "Blocked by Admin" : ""
    },
    "Failed to update user ban status."
  );
}

export async function adminAdjustUserCoins(
  targetUserId: string,
  deltaInr: number,
  reason: string
) {
  const cleanReason = reason.trim();
  if (cleanReason.length < 3) throw new Error("Enter a reason (min 3 characters).");
  const amt = Math.round(deltaInr);
  if (amt === 0) throw new Error("Enter a non-zero INR amount.");

  await callAdminFunction(
    "adminCreditWallet",
    {
      mode: "ADJUST_INR",
      targetUserId,
      deltaInr: amt,
      reason: cleanReason
    },
    "Failed to adjust user balance."
  );
}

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

export async function createPromoCode(params: {
  code: string;
  description: string;
  bonusValue: number;
  maxUses: number;
}) {
  requireAdminAuth();
  const cleanCode = params.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
  if (cleanCode.length < 2 || cleanCode.length > 32) {
    throw new Error("Promo code must be 2–32 alphanumeric characters.");
  }
  const val = Math.min(1000, Math.max(10, Math.round(params.bonusValue)));
  await setDoc(doc(db, "promo_codes", cleanCode), {
    code: cleanCode,
    description: params.description.trim().slice(0, 200) || `Bonus INR (₹${val})`,
    bonusType: "FLAT",
    bonusValue: val,
    minDeposit: 0,
    maxBonus: val,
    maxUses: Math.max(1, Math.floor(params.maxUses)),
    usedCount: 0,
    active: true,
    createdAt: serverTimestamp()
  });
  await writeAuditLog("PROMO_CREATED", "SYSTEM", `Created promo ${cleanCode} (+₹${val})`);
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

export async function replySupportTicket(ticketId: string, reply: string, closeTicket: boolean) {
  requireAdminAuth();
  const nextStatus = closeTicket ? "CLOSED" : "IN_PROGRESS";
  await updateDoc(doc(db, "support_tickets", ticketId), {
    adminReply: reply.trim().slice(0, 1500),
    status: nextStatus,
    updatedAt: serverTimestamp()
  });
  await writeAuditLog("TICKET_UPDATED", "SYSTEM", `Ticket ${ticketId} -> ${nextStatus}`);
}

export async function setRoundSettlementMode(roundId: string, mode: "MANUAL" | "AUTO") {
  requireAdminAuth();
  await updateDoc(doc(db, "game_rounds", roundId), {
    settlementMode: mode,
    updatedAt: serverTimestamp()
  });
  await writeAuditLog("GAME_ROUND_MODE", "SYSTEM", `Round ${roundId} -> ${mode}`);
}

export function summarizePool(gameType: string, entries: GameEntry[]) {
  const open = entries.filter((e) => e.status === "OPEN");
  const totalStake = open.reduce((s, e) => s + (e.stake || 0), 0);
  const candidates =
    gameType === "BIG_SMALL" || gameType === "COLOR_PREDICTION"
      ? Array.from({ length: 10 }, (_, i) => String(i))
      : Array.from({ length: 100 }, (_, i) => String(i).padStart(2, "0"));

  const liabilities = candidates.map((out) => {
    const matching = open.filter((e) => {
      const s = e.selection.trim().toUpperCase();
      if (gameType === "BIG_SMALL") {
        const size = parseInt(out, 10) >= 5 ? "BIG" : "SMALL";
        return s === out || s === size;
      }
      if (gameType === "COLOR_PREDICTION") {
        const d = parseInt(out, 10);
        const colors = [d % 2 === 1 ? "GREEN" : "RED"];
        if (d === 0 || d === 5) colors.push("VIOLET");
        return s === out || colors.includes(s);
      }
      return s.padStart(2, "0") === out;
    });
    return {
      outcome: out,
      liability: matching.reduce((sum, m) => sum + (m.potentialPayout || 0), 0),
      tickets: matching.length
    };
  });

  const minL = Math.min(...liabilities.map((l) => l.liability));
  const best = liabilities.filter((l) => Math.abs(l.liability - minL) < 0.01);
  const picked = best[Math.floor(Math.random() * best.length)] || liabilities[0];
  return { totalStake, totalTickets: open.length, liabilities, leastOutcome: picked.outcome };
}

export async function settleGameRound(roundId: string, winningOutcome: string, isAuto = false) {
  const raw = winningOutcome.trim().toUpperCase();
  if (!raw && !isAuto) throw new Error("Enter winning outcome.");

  const res = await callAdminFunction<{ winningOutcome?: string }>(
    "settleExpiredGameRounds",
    {
      roundId,
      autoLeastPayout: Boolean(isAuto),
      winningOutcome: raw
    },
    "Failed to settle round."
  );
  return String(res.winningOutcome || raw);
}

export async function triggerAutoSettleExpired() {
  await callAdminFunction(
    "settleExpiredGameRounds",
    {},
    "Failed to settle expired rounds."
  );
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
  await writeAuditLog("ADMIN_CREDENTIALS_UPDATED", user.uid, "Updated admin login credentials");
}
