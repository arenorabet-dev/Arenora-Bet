import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  runTransaction,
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
import { httpsCallable } from "firebase/functions";
import { auth, db, functions } from "../../firebase";
import { AppConfig, ArenaConfig, GameEntry, GameFilterItem, PlatformConfig, getUserLevel } from "../../types";
import { getCurrentWeekKey } from "../../utils/avatars";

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

function maskArn(publicId?: string, uid = ""): string {
  const clean = (publicId || "").trim().toUpperCase();
  if (/^ARN[0-9]{6}$/.test(clean)) return `ARN***${clean.slice(-3)}`;
  const digits = uid.replace(/\D/g, "");
  return `ARN***${(digits + "850").slice(-3)}`;
}

function requireAdminAuth() {
  const user = auth.currentUser;
  if (!user || !isAdminEmail(user.email)) {
    throw new Error("Admin session required.");
  }
  return { uid: user.uid, email: user.email! };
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
  const { uid: adminUid, email: adminEmail } = requireAdminAuth();
  const cleanRemark = (remark.trim() || (approve ? "Verified by Admin" : "Rejected by Admin")).slice(
    0,
    200
  );
  const depRef = doc(db, "deposits", depositId);

  await runTransaction(db, async (tx) => {
    const dSnap = await tx.get(depRef);
    if (!dSnap.exists()) throw new Error("Deposit request not found.");
    if (dSnap.get("status") !== "PENDING") {
      throw new Error("Deposit request has already been processed.");
    }

    const userId = String(dSnap.get("userId") || "");
    const amount = Number(dSnap.get("amount") || 0);
    const promoBonus = Number(dSnap.get("promoBonusAmount") || 0);
    const promoCode = String(dSnap.get("promoCode") || "");
    const utrNumber = String(dSnap.get("utrNumber") || "");

    const userRef = doc(db, "users", userId);
    const uSnap = await tx.get(userRef);
    if (!uSnap.exists()) throw new Error("Player account missing.");

    // Check if referred player qualifies for ₹ referral reward on first approved deposit
    const referralRef = doc(db, "referrals", userId);
    const rSnap = approve ? await tx.get(referralRef) : null;
    let referrerSnap: Awaited<ReturnType<typeof tx.get>> | null = null;
    if (
      approve &&
      rSnap?.exists() &&
      String(rSnap.get("status") || "") !== "REWARDED" &&
      !Boolean(uSnap.get("referralRewarded"))
    ) {
      const referrerId = String(rSnap.get("referrerId") || "");
      if (referrerId && referrerId !== userId) {
        referrerSnap = await tx.get(doc(db, "users", referrerId));
      }
    }

    tx.update(depRef, {
      status: approve ? "APPROVED" : "REJECTED",
      adminRemark: cleanRemark,
      updatedAt: serverTimestamp()
    });

    if (approve) {
      const curDep = Number(uSnap.get("depositBalance") || 0);
      const curBon = Number(uSnap.get("bonusBalance") || 0);
      const userPatch: Record<string, unknown> = {
        depositBalance: Math.round((curDep + amount) * 100) / 100,
        bonusBalance: Math.round((curBon + promoBonus) * 100) / 100,
        updatedAt: serverTimestamp()
      };

      const refBonusInr = 25;
      if (referrerSnap?.exists() && rSnap?.exists()) {
        userPatch.referralRewarded = true;
        const referrerRef = doc(db, "users", referrerSnap.id);
        const refCurBon = Number(referrerSnap.get("bonusBalance") || 0);
        tx.update(referrerRef, {
          bonusBalance: Math.round((refCurBon + refBonusInr) * 100) / 100,
          updatedAt: serverTimestamp()
        });
        tx.update(referralRef, {
          status: "REWARDED",
          qualifyingAmount: amount,
          rewardAmountInr: refBonusInr,
          qualifiedAt: serverTimestamp(),
          rewardedAt: serverTimestamp()
        });
        tx.set(doc(collection(db, "transactions")), {
          userId: referrerSnap.id,
          type: "REFERRAL_BONUS",
          walletBucket: "BONUS",
          amount: refBonusInr,
          tdsAmount: 0,
          netAmount: refBonusInr,
          referenceId: userId.slice(0, 24),
          description: `Referral reward unlocked (+₹${refBonusInr} Bonus)`.slice(0, 250),
          status: "COMPLETED",
          createdAt: serverTimestamp()
        });
      }

      tx.update(userRef, userPatch);

      tx.set(doc(collection(db, "transactions")), {
        userId,
        type: "DEPOSIT",
        walletBucket: "DEPOSIT",
        amount,
        tdsAmount: 0,
        netAmount: amount,
        referenceId: utrNumber.slice(0, 60) || depositId.slice(0, 24),
        description: `Approved INR Deposit (Ref: ${utrNumber})`.slice(0, 250),
        status: "APPROVED",
        createdAt: serverTimestamp()
      });

      if (promoBonus > 0) {
        tx.set(doc(collection(db, "transactions")), {
          userId,
          type: "PROMO_BONUS",
          walletBucket: "BONUS",
          amount: promoBonus,
          tdsAmount: 0,
          netAmount: promoBonus,
          referenceId: promoCode || depositId.slice(0, 24),
          description: `Deposit Promo Bonus (${promoCode || "OFFER"})`.slice(0, 250),
          status: "COMPLETED",
          createdAt: serverTimestamp()
        });
      }
    }

    tx.set(doc(collection(db, "audit_logs")), {
      adminId: adminUid,
      adminEmail,
      action: approve ? "DEPOSIT_APPROVED" : "DEPOSIT_REJECTED",
      targetUserId: userId,
      details: `${approve ? "Approved" : "Rejected"} ₹${amount} (UTR: ${utrNumber}) | ${cleanRemark}`.slice(
        0,
        500
      ),
      createdAt: serverTimestamp()
    });
  });
}

export async function processWithdrawal(
  withdrawalId: string,
  approve: boolean,
  payoutUtr: string,
  remark: string
) {
  const { uid: adminUid, email: adminEmail } = requireAdminAuth();
  const cleanUtr = payoutUtr.trim().slice(0, 100);
  if (approve && cleanUtr.length < 4) {
    throw new Error("Enter the manual Payout UTR / TxHash before approving.");
  }
  const cleanRemark = (remark.trim() || (approve ? "Paid manually" : "Rejected & refunded")).slice(
    0,
    200
  );
  const wdRef = doc(db, "withdrawals", withdrawalId);

  await runTransaction(db, async (tx) => {
    const wSnap = await tx.get(wdRef);
    if (!wSnap.exists()) throw new Error("Withdrawal request not found.");
    if (wSnap.get("status") !== "PENDING") {
      throw new Error("Withdrawal request already processed.");
    }

    const userId = String(wSnap.get("userId") || "");
    const grossAmount = Number(wSnap.get("grossAmount") || 0);
    const netPayout = Number(wSnap.get("netPayoutAmount") || 0);
    const tdsAmount = Number(wSnap.get("tdsAmount") || 0);
    const userRef = doc(db, "users", userId);
    const uSnap = await tx.get(userRef);

    tx.update(wdRef, {
      status: approve ? "APPROVED" : "REJECTED",
      payoutUtr: approve ? cleanUtr : "",
      adminRemark: cleanRemark,
      updatedAt: serverTimestamp()
    });

    if (approve) {
      tx.set(doc(collection(db, "transactions")), {
        userId,
        type: "WITHDRAWAL",
        walletBucket: "WINNING",
        amount: grossAmount,
        tdsAmount,
        netAmount: netPayout,
        referenceId: cleanUtr.slice(0, 60),
        description: `Payout Sent ₹${netPayout} (UTR: ${cleanUtr})`.slice(0, 250),
        status: "APPROVED",
        createdAt: serverTimestamp()
      });
    } else if (uSnap.exists()) {
      const curWin = Number(uSnap.get("winningBalance") || 0);
      tx.update(userRef, {
        winningBalance: Math.round((curWin + grossAmount) * 100) / 100,
        updatedAt: serverTimestamp()
      });
      tx.set(doc(collection(db, "transactions")), {
        userId,
        type: "WITHDRAWAL_REFUND",
        walletBucket: "WINNING",
        amount: grossAmount,
        tdsAmount: 0,
        netAmount: grossAmount,
        referenceId: withdrawalId.slice(0, 24),
        description: `Withdrawal Rejected & Refunded: ${cleanRemark}`.slice(0, 250),
        status: "COMPLETED",
        createdAt: serverTimestamp()
      });
    }

    tx.set(doc(collection(db, "audit_logs")), {
      adminId: adminUid,
      adminEmail,
      action: approve ? "WITHDRAWAL_APPROVED" : "WITHDRAWAL_REJECTED",
      targetUserId: userId,
      details: `${approve ? `Paid ₹${netPayout} UTR:${cleanUtr}` : `Refunded ₹${grossAmount}`} | ${cleanRemark}`.slice(
        0,
        500
      ),
      createdAt: serverTimestamp()
    });
  });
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
  const { uid: adminUid, email: adminEmail } = requireAdminAuth();
  const regRef = doc(db, "tournament_registrations", params.registrationId);

  await runTransaction(db, async (tx) => {
    const regSnap = await tx.get(regRef);
    if (!regSnap.exists()) throw new Error("Player registration not found.");
    const playerUid = String(regSnap.get("userId") || "");
    const ign = String(regSnap.get("ign") || "Player");
    const prevVerdict = String(regSnap.get("verificationStatus") || "PENDING");
    const userRef = doc(db, "users", playerUid);
    const uSnap = await tx.get(userRef);

    tx.update(regRef, {
      verificationStatus: params.verdict
    });

    if (params.verdict === "FALSE_CLAIM" && prevVerdict !== "FALSE_CLAIM" && uSnap.exists()) {
      const nextWrong = Number(uSnap.get("wrongClaims") || 0) + 1;
      const shouldBan = nextWrong >= 3;
      const userPatch: Record<string, unknown> = {
        wrongClaims: nextWrong,
        updatedAt: serverTimestamp()
      };
      if (shouldBan) {
        userPatch.accountStatus = "BANNED";
        userPatch.banReason = "3 wrong tournament result declarations";
      }
      tx.update(userRef, userPatch);

      tx.set(doc(collection(db, "notifications")), {
        userId: playerUid,
        title: shouldBan ? "Account Banned" : `Wrong Result Strike (${nextWrong}/3)`,
        body: shouldBan
          ? "Your account was banned after 3 wrong tournament result declarations."
          : `Admin marked your tournament claim (${ign}) as false. Strike ${nextWrong}/3.`,
        type: "STRIKE",
        read: false,
        createdAt: serverTimestamp()
      });

      tx.set(doc(collection(db, "audit_logs")), {
        adminId: adminUid,
        adminEmail,
        action: shouldBan ? "AUTO_BANNED_3_STRIKES" : "FALSE_CLAIM_STRIKE",
        targetUserId: playerUid,
        details: `${ign} wrong claim #${nextWrong} on tournament ${params.tournamentId}`.slice(0, 500),
        createdAt: serverTimestamp()
      });
    } else {
      tx.set(doc(collection(db, "audit_logs")), {
        adminId: adminUid,
        adminEmail,
        action: "TOURNAMENT_CLAIM_VERIFIED",
        targetUserId: playerUid,
        details: `Marked ${ign} (${params.registrationId}) as ${params.verdict}`.slice(0, 500),
        createdAt: serverTimestamp()
      });
    }
  });
}

export async function distributeTournamentPrize(
  tournamentId: string,
  registrationId: string,
  position: number,
  kills: number,
  prizeInr: number,
  resultSummary: string
) {
  const { uid: adminUid, email: adminEmail } = requireAdminAuth();
  const regRef = doc(db, "tournament_registrations", registrationId);
  const tourneyRef = doc(db, "tournaments", tournamentId);
  const currentWeek = getCurrentWeekKey();
  const cleanPos = Math.min(200, Math.max(0, Math.floor(position)));
  const cleanKills = Math.max(0, Math.floor(kills));
  const cleanPrize = Math.max(0, Math.round(prizeInr * 100) / 100);

  await runTransaction(db, async (tx) => {
    const regSnap = await tx.get(regRef);
    const tourneySnap = await tx.get(tourneyRef);
    if (!regSnap.exists() || !tourneySnap.exists()) {
      throw new Error("Registration or tournament missing.");
    }

    const winnerUid = String(regSnap.get("userId") || "");
    const ign = String(regSnap.get("ign") || "");
    const userRef = doc(db, "users", winnerUid);
    const userSnap = await tx.get(userRef);
    if (!userSnap.exists()) throw new Error("Winner account missing.");

    const curWin = Number(userSnap.get("winningBalance") || 0);
    const curWonTotal = Number(userSnap.get("coinsWon") || 0);
    const curMatchesWon = Number(userSnap.get("matchesWon") || 0);
    const curTotalKills = Number(userSnap.get("totalKills") || 0);
    const curXp = Number(userSnap.get("xp") || 0);
    const curPlayed = Number(userSnap.get("matchesPlayed") || 0);
    const prevWeekKey = String(userSnap.get("weekKey") || "");
    const prevWeeklyWin = prevWeekKey === currentWeek ? Number(userSnap.get("weeklyWinnings") || 0) : 0;
    const prevWeeklyKills = prevWeekKey === currentWeek ? Number(userSnap.get("weeklyKills") || 0) : 0;
    const prevPrize = Number(regSnap.get("prizeWon") || 0);

    const nextTotalWon = Math.round((curWonTotal + cleanPrize) * 100) / 100;
    const nextMatchesWon = curMatchesWon + (cleanPos === 1 || cleanPrize > 0 ? 1 : 0);
    const nextTotalKills = curTotalKills + cleanKills;
    const nextWeeklyWin = Math.round((prevWeeklyWin + cleanPrize) * 100) / 100;
    const nextWeeklyKills = prevWeeklyKills + cleanKills;
    const nextXp = curXp + (cleanPos === 1 ? 100 : 40) + cleanKills * 5;

    tx.update(userRef, {
      winningBalance: Math.round((curWin + cleanPrize) * 100) / 100,
      coinsWon: nextTotalWon,
      matchesWon: nextMatchesWon,
      totalKills: nextTotalKills,
      weeklyWinnings: nextWeeklyWin,
      weeklyKills: nextWeeklyKills,
      weekKey: currentWeek,
      xp: nextXp,
      updatedAt: serverTimestamp()
    });

    const boardData: Record<string, unknown> = {
      userId: winnerUid,
      name: String(userSnap.get("name") || "Player"),
      avatarUrl: String(userSnap.get("avatarUrl") || ""),
      ign: String(userSnap.get("ffIgn") || ign),
      ffUid: String(userSnap.get("ffUid") || regSnap.get("uid") || ""),
      xp: nextXp,
      level: getUserLevel(nextXp).level,
      matchesPlayed: curPlayed,
      matchesWon: nextMatchesWon,
      totalKills: nextTotalKills,
      coinsWon: nextTotalWon,
      weeklyWinnings: nextWeeklyWin,
      weeklyKills: nextWeeklyKills,
      weekKey: currentWeek,
      updatedAt: serverTimestamp()
    };
    const pid = String(userSnap.get("publicId") || "");
    if (pid) boardData.publicId = pid;
    tx.set(doc(db, "leaderboard", winnerUid), boardData, { merge: true });

    tx.update(regRef, {
      position: cleanPos,
      kills: cleanKills,
      prizeWon: Math.round((prevPrize + cleanPrize) * 100) / 100,
      verificationStatus: "VERIFIED_WIN"
    });

    const posTag = cleanPos > 0 ? `#${cleanPos} ` : "";
    const tTitle = String(tourneySnap.get("title") || "Free Fire Match");
    tx.update(tourneyRef, {
      status: "COMPLETED",
      winnerDeclaredAtMillis: Date.now(),
      resultSummary: (
        resultSummary.trim() || `${posTag}${ign} • ${cleanKills} kills • ₹${cleanPrize}`
      ).slice(0, 500),
      updatedAt: serverTimestamp()
    });

    if (cleanPrize > 0) {
      tx.set(doc(collection(db, "transactions")), {
        userId: winnerUid,
        type: "TOURNAMENT_WIN",
        walletBucket: "WINNING",
        amount: cleanPrize,
        tdsAmount: 0,
        netAmount: cleanPrize,
        referenceId: tournamentId.slice(0, 24),
        description: `${posTag}Prize in ${tTitle} (${ign}, ${cleanKills} kills)`.slice(
          0,
          250
        ),
        status: "COMPLETED",
        createdAt: serverTimestamp()
      });
    }

    tx.set(doc(collection(db, "notifications")), {
      userId: winnerUid,
      title: `Winner Declared: ${tTitle}`,
      body: `Congratulations ${ign}! You placed ${posTag || "Winner"} with ${cleanKills} kills and won ₹${cleanPrize} in your Winning Balance.`,
      type: "TOURNAMENT_WIN",
      read: false,
      createdAt: serverTimestamp()
    });

    tx.set(doc(collection(db, "public_activity")), {
      maskedId: maskArn(String(userSnap.get("publicId") || ""), winnerUid),
      actionText: `won ₹${Math.round(cleanPrize)} in ${tTitle}`.slice(0, 120),
      amountInr: cleanPrize,
      category: "TOURNAMENT",
      createdAt: serverTimestamp()
    });

    tx.set(doc(collection(db, "audit_logs")), {
      adminId: adminUid,
      adminEmail,
      action: "PRIZE_DISTRIBUTED",
      targetUserId: winnerUid,
      details: `${posTag}Credited ₹${cleanPrize} to ${ign} (${cleanKills} kills)`.slice(0, 500),
      createdAt: serverTimestamp()
    });
  });
}

export async function adminToggleBan(targetUserId: string, ban: boolean) {
  requireAdminAuth();
  const next = ban ? "BANNED" : "ACTIVE";
  await updateDoc(doc(db, "users", targetUserId), {
    accountStatus: next,
    updatedAt: serverTimestamp()
  });
  await writeAuditLog(ban ? "USER_BANNED" : "USER_UNBANNED", targetUserId, `Set accountStatus -> ${next}`);
}

export async function adminAdjustUserCoins(
  targetUserId: string,
  deltaInr: number,
  reason: string
) {
  const { uid: adminUid, email: adminEmail } = requireAdminAuth();
  const cleanReason = reason.trim();
  if (cleanReason.length < 3) throw new Error("Enter a reason (min 3 characters).");
  const amt = Math.round(deltaInr);
  if (amt === 0) throw new Error("Enter a non-zero INR amount.");

  await runTransaction(db, async (tx) => {
    const userRef = doc(db, "users", targetUserId);
    const snap = await tx.get(userRef);
    if (!snap.exists()) throw new Error("Player not found.");

    if (amt > 0) {
      const curBon = Number(snap.get("bonusBalance") || 0);
      tx.update(userRef, {
        bonusBalance: curBon + amt,
        updatedAt: serverTimestamp()
      });
      tx.set(doc(collection(db, "transactions")), {
        userId: targetUserId,
        type: "ADMIN_BONUS",
        walletBucket: "BONUS",
        amount: amt,
        tdsAmount: 0,
        netAmount: amt,
        referenceId: `ADM-${Date.now().toString().slice(-6)}`,
        description: `Admin Grant: ${cleanReason}`.slice(0, 250),
        status: "COMPLETED",
        createdAt: serverTimestamp()
      });
    } else {
      const deduct = Math.abs(amt);
      let bon = Number(snap.get("bonusBalance") || 0);
      let dep = Number(snap.get("depositBalance") || 0);
      let win = Number(snap.get("winningBalance") || 0);
      let rem = deduct;
      const dBon = Math.min(bon, rem);
      bon -= dBon;
      rem -= dBon;
      const dDep = Math.min(dep, rem);
      dep -= dDep;
      rem -= dDep;
      const dWin = Math.min(win, rem);
      win -= dWin;

      tx.update(userRef, {
        bonusBalance: bon,
        depositBalance: dep,
        winningBalance: win,
        updatedAt: serverTimestamp()
      });
      tx.set(doc(collection(db, "transactions")), {
        userId: targetUserId,
        type: "ADMIN_ADJUSTMENT",
        walletBucket: "BONUS",
        amount: deduct,
        tdsAmount: 0,
        netAmount: deduct,
        referenceId: `ADM-${Date.now().toString().slice(-6)}`,
        description: `Admin Deduction: ${cleanReason}`.slice(0, 250),
        status: "COMPLETED",
        createdAt: serverTimestamp()
      });
    }

    tx.set(doc(collection(db, "audit_logs")), {
      adminId: adminUid,
      adminEmail,
      action: amt > 0 ? "INR_ADDED" : "INR_DEDUCTED",
      targetUserId,
      details: `${amt > 0 ? "+" : ""}₹${amt} | ${cleanReason}`.slice(0, 500),
      createdAt: serverTimestamp()
    });
  });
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
  requireAdminAuth();
  const raw = winningOutcome.trim().toUpperCase();
  if (!raw) throw new Error("Enter winning outcome.");

  const roundRef = doc(db, "game_rounds", roundId);
  const entriesSnap = await getDocs(
    query(collection(db, "game_entries"), where("roundId", "==", roundId))
  );

  let resolved = raw;
  await runTransaction(db, async (tx) => {
    const rSnap = await tx.get(roundRef);
    if (!rSnap.exists()) throw new Error("Round missing.");
    if (rSnap.get("status") === "SETTLED") throw new Error("Round already settled.");
    const gameType = String(rSnap.get("gameType") || "BIG_SMALL");
    let clean = raw;
    let sizeKey = "";
    let colorMatches: string[] = [];

    if (gameType === "BIG_SMALL") {
      if (/^[0-9]$/.test(raw)) sizeKey = parseInt(raw, 10) >= 5 ? "BIG" : "SMALL";
      else if (raw === "BIG" || raw === "SMALL") sizeKey = raw;
      else throw new Error("Enter 0–9, BIG, or SMALL.");
    } else if (gameType === "COLOR_PREDICTION") {
      if (/^[0-9]$/.test(raw)) {
        const d = parseInt(raw, 10);
        colorMatches = [d % 2 === 1 ? "GREEN" : "RED"];
        if (d === 0 || d === 5) colorMatches.push("VIOLET");
      } else if (["GREEN", "RED", "VIOLET"].includes(raw)) colorMatches = [raw];
      else throw new Error("Enter 0–9, GREEN, RED, or VIOLET.");
    } else {
      const d = raw.replace(/\D/g, "");
      if (d.length < 1 || d.length > 2) throw new Error("Enter 2-digit number 00–99.");
      clean = d.padStart(2, "0");
    }
    resolved = clean;

    const isWinner = (selRaw: string) => {
      const s = selRaw.trim().toUpperCase();
      if (gameType === "BIG_SMALL") return s === clean || (sizeKey !== "" && s === sizeKey);
      if (gameType === "COLOR_PREDICTION") return s === clean || colorMatches.includes(s);
      return s.padStart(2, "0") === clean;
    };

    const open = entriesSnap.docs.filter((d) => d.get("status") === "OPEN");
    const wins = open.filter((d) => isWinner(String(d.get("selection") || "")));
    const loses = open.filter((d) => !isWinner(String(d.get("selection") || "")));

    const payoutByUser = new Map<string, number>();
    for (const w of wins) {
      const uid = String(w.get("userId") || "");
      const pot = Number(w.get("potentialPayout") || 0);
      if (uid && pot > 0) payoutByUser.set(uid, (payoutByUser.get(uid) || 0) + pot);
    }

    const userSnaps = new Map<string, Awaited<ReturnType<typeof tx.get>>>();
    for (const uid of payoutByUser.keys()) {
      userSnaps.set(uid, await tx.get(doc(db, "users", uid)));
    }

    tx.update(roundRef, {
      status: "SETTLED",
      settlementMode: isAuto ? "AUTO" : String(rSnap.get("settlementMode") || "AUTO"),
      winningOutcome: clean,
      updatedAt: serverTimestamp()
    });
    for (const w of wins) tx.update(w.ref, { status: "WON", payout: Number(w.get("potentialPayout") || 0) });
    for (const l of loses) tx.update(l.ref, { status: "LOST", payout: 0 });

    const currentWeek = getCurrentWeekKey();
    for (const [uid, amt] of payoutByUser.entries()) {
      const uSnap = userSnaps.get(uid);
      if (uSnap?.exists()) {
        const nextTotalWon = Math.round((Number(uSnap.get("coinsWon") || 0) + amt) * 100) / 100;
        const nextMatchesWon = Number(uSnap.get("matchesWon") || 0) + 1;
        const prevWk = String(uSnap.get("weekKey") || "");
        const prevWkWin = prevWk === currentWeek ? Number(uSnap.get("weeklyWinnings") || 0) : 0;
        const nextWkWin = Math.round((prevWkWin + amt) * 100) / 100;
        const curXp = Number(uSnap.get("xp") || 0) + 20;

        tx.update(uSnap.ref, {
          winningBalance: Math.round((Number(uSnap.get("winningBalance") || 0) + amt) * 100) / 100,
          coinsWon: nextTotalWon,
          matchesWon: nextMatchesWon,
          weeklyWinnings: nextWkWin,
          weekKey: currentWeek,
          xp: curXp,
          updatedAt: serverTimestamp()
        });

        const lbPatch: Record<string, unknown> = {
          userId: uid,
          name: String(uSnap.get("name") || "Player"),
          avatarUrl: String(uSnap.get("avatarUrl") || ""),
          ign: String(uSnap.get("ffIgn") || ""),
          ffUid: String(uSnap.get("ffUid") || ""),
          xp: curXp,
          level: getUserLevel(curXp).level,
          matchesPlayed: Number(uSnap.get("matchesPlayed") || 0),
          matchesWon: nextMatchesWon,
          totalKills: Number(uSnap.get("totalKills") || 0),
          coinsWon: nextTotalWon,
          weeklyWinnings: nextWkWin,
          weeklyKills: prevWk === currentWeek ? Number(uSnap.get("weeklyKills") || 0) : 0,
          weekKey: currentWeek,
          updatedAt: serverTimestamp()
        };
        const pid = String(uSnap.get("publicId") || "");
        if (pid) lbPatch.publicId = pid;
        tx.set(doc(db, "leaderboard", uid), lbPatch, { merge: true });

        tx.set(doc(collection(db, "transactions")), {
          userId: uid,
          type: "GAME_WIN",
          walletBucket: "WINNING",
          amount: amt,
          tdsAmount: 0,
          netAmount: amt,
          referenceId: roundId.slice(0, 24),
          description: `Won ${gameType} (#${clean})`,
          status: "COMPLETED",
          createdAt: serverTimestamp()
        });

        tx.set(doc(collection(db, "notifications")), {
          userId: uid,
          title: `You Won ${gameType.replace(/_/g, " ")}!`,
          body: `Outcome #${clean} hit! ₹${Math.round(amt)} added to your Winning Balance.`,
          type: "GAME_WIN",
          read: false,
          createdAt: serverTimestamp()
        });

        tx.set(doc(collection(db, "public_activity")), {
          maskedId: maskArn(pid, uid),
          actionText: `won ₹${Math.round(amt)} in ${gameType.replace(/_/g, " ")} (#${clean})`.slice(0, 120),
          amountInr: amt,
          category: "WIN",
          createdAt: serverTimestamp()
        });
      }
    }
  });

  await writeAuditLog("GAME_ROUND_SETTLED", "SYSTEM", `Settled ${roundId} -> ${resolved}`);
  return resolved;
}

export async function triggerAutoSettleExpired() {
  requireAdminAuth();
  try {
    const fn = httpsCallable(functions, "settleExpiredGameRounds");
    await fn({});
    return;
  } catch {
    // Fallback
  }
  const openSnap = await getDocs(query(collection(db, "game_rounds"), where("status", "==", "OPEN")));
  const now = Date.now();
  for (const d of openSnap.docs) {
    const endsAt = Number(d.get("endsAtMillis") || 0);
    if (endsAt > 0 && endsAt <= now) {
      const eSnap = await getDocs(query(collection(db, "game_entries"), where("roundId", "==", d.id)));
      const list = eSnap.docs.map((x) => ({ id: x.id, ...(x.data() as Omit<GameEntry, "id">) }));
      const sum = summarizePool(String(d.get("gameType") || "BIG_SMALL"), list);
      await settleGameRound(d.id, sum.leastOutcome, true).catch(() => {});
    }
  }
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
