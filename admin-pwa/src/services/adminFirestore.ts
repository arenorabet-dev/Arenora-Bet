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
import { auth, db, functions } from "../firebase";
import {
  GameEntry,
  PlatformConfig,
  ReferralSettings,
  getCurrentWeekKey,
  getUserLevel,
  summarizeRoundPool
} from "../types";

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
    throw new Error("Admin authentication required.");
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
  const { uid: adminUid, email: adminEmail } = requireAdminAuth();
  const depRef = doc(db, "deposits", depositId);
  const preSnap = await getDoc(depRef);
  if (!preSnap.exists()) throw new Error("Deposit request not found.");
  const targetUserId = String(preSnap.get("userId") || "");
  const promoCode = String(preSnap.get("promoCode") || "").trim().toUpperCase();

  const settingsSnap = await getDoc(doc(db, "referralSettings", "config")).catch(() => null);
  const settings: ReferralSettings = settingsSnap?.exists()
    ? (settingsSnap.data() as ReferralSettings)
    : {
        enabled: true,
        qualifyingAction: "FIRST_APPROVED_DEPOSIT",
        minQualifyingAmount: 50,
        rewardWalletBucket: "BONUS",
        tier1Max: 5,
        tier1RewardInr: 50,
        tier2Max: 15,
        tier2RewardInr: 75,
        tier3RewardInr: 100,
        commissionPercent: 0,
        maxRewardsPerUser: 50,
        wageringRuleNote: ""
      };

  const preUserSnap = await getDoc(doc(db, "users", targetUserId));
  const preReferralSnap = await getDoc(doc(db, "referrals", targetUserId));
  const referrerId = preReferralSnap.exists() ? String(preReferralSnap.get("referrerId") || "") : "";
  const existingCreditedCount =
    referrerId && preUserSnap.exists() && preUserSnap.get("referralRewarded") !== true
      ? (
          await getDocs(
            query(collection(db, "referralRewards"), where("referrerId", "==", referrerId))
          )
        ).docs.filter((d) => d.get("status") === "CREDITED").length
      : 0;

  await runTransaction(db, async (tx) => {
    const depSnap = await tx.get(depRef);
    if (!depSnap.exists()) throw new Error("Deposit missing.");
    if (depSnap.get("status") !== "PENDING") throw new Error("Deposit already processed.");

    const userRef = doc(db, "users", targetUserId);
    const userSnap = await tx.get(userRef);
    if (!userSnap.exists()) throw new Error("User profile missing.");

    const referralRef = doc(db, "referrals", targetUserId);
    const txReferralSnap = referrerId ? await tx.get(referralRef) : null;
    const txReferrerRef = referrerId ? doc(db, "users", referrerId) : null;
    const txReferrerSnap = txReferrerRef ? await tx.get(txReferrerRef) : null;

    const promoRef = promoCode ? doc(db, "promo_codes", promoCode) : null;
    const promoSnap = promoRef ? await tx.get(promoRef) : null;

    const amount = Number(depSnap.get("amount") || 0);
    const promoBonus = Number(depSnap.get("promoBonusAmount") || 0);
    const utr = String(depSnap.get("utrNumber") || "");
    const payMethod = String(depSnap.get("paymentMethod") || "UPI");
    const finalRemark =
      remark.trim() ||
      (approve ? `Verified (${utr.slice(0, 24)})` : "Rejected by Admin");

    tx.update(depRef, {
      status: approve ? "APPROVED" : "REJECTED",
      adminRemark: finalRemark.slice(0, 200),
      updatedAt: serverTimestamp()
    });

    let shouldReward = false;
    let tierLabel = "";
    let totalRewardInr = 0;

    if (
      approve &&
      settings.enabled &&
      settings.qualifyingAction === "FIRST_APPROVED_DEPOSIT" &&
      amount >= settings.minQualifyingAmount &&
      txReferralSnap?.exists() &&
      ["PENDING", "VERIFIED", "QUALIFIED"].includes(String(txReferralSnap.get("status"))) &&
      userSnap.get("referralRewarded") !== true &&
      txReferrerSnap?.exists() &&
      txReferrerSnap.get("accountStatus") === "ACTIVE" &&
      existingCreditedCount < settings.maxRewardsPerUser
    ) {
      const nextCount = existingCreditedCount + 1;
      let base = settings.tier3RewardInr;
      tierLabel = "Tier 3";
      if (nextCount <= settings.tier1Max) {
        tierLabel = "Tier 1";
        base = settings.tier1RewardInr;
      } else if (nextCount <= settings.tier2Max) {
        tierLabel = "Tier 2";
        base = settings.tier2RewardInr;
      }
      const comm =
        settings.commissionPercent > 0
          ? Math.round(amount * settings.commissionPercent) / 100
          : 0;
      totalRewardInr = base + comm;
      shouldReward = totalRewardInr > 0;
    }

    const promoValid =
      approve &&
      promoBonus > 0 &&
      promoSnap?.exists() &&
      promoSnap.get("active") === true &&
      Number(promoSnap.get("usedCount") || 0) < Number(promoSnap.get("maxUses") || 0);

    if (approve) {
      const curDep = Number(userSnap.get("depositBalance") || 0);
      const curBon = Number(userSnap.get("bonusBalance") || 0);
      const userUpdate: Record<string, unknown> = {
        depositBalance: curDep + amount,
        updatedAt: serverTimestamp()
      };
      if (promoValid) {
        userUpdate.bonusBalance = curBon + promoBonus;
      }
      if (shouldReward) userUpdate.referralRewarded = true;
      tx.update(userRef, userUpdate);

      tx.set(doc(collection(db, "transactions")), {
        userId: targetUserId,
        type: "DEPOSIT",
        walletBucket: "DEPOSIT",
        amount,
        tdsAmount: 0,
        netAmount: amount,
        referenceId: utr.slice(0, 90),
        description: `Manual ${payMethod} Deposit Approved (Ref: ${utr.slice(0, 24)})`,
        status: "APPROVED",
        createdAt: serverTimestamp()
      });

      if (promoValid && promoRef && promoSnap) {
        const curUsed = Number(promoSnap.get("usedCount") || 0);
        tx.update(promoRef, { usedCount: curUsed + 1 });
        tx.set(doc(collection(db, "transactions")), {
          userId: targetUserId,
          type: "PROMO_BONUS",
          walletBucket: "BONUS",
          amount: promoBonus,
          tdsAmount: 0,
          netAmount: promoBonus,
          referenceId: promoCode.slice(0, 32),
          description: `Promo Code ${promoCode} Deposit Bonus`,
          status: "COMPLETED",
          createdAt: serverTimestamp()
        });
      }
    }

    if (shouldReward && txReferrerRef && txReferrerSnap && txReferralSnap) {
      const bucket = settings.rewardWalletBucket === "WINNING" ? "WINNING" : "BONUS";
      const field = bucket === "WINNING" ? "winningBalance" : "bonusBalance";
      const curBal = Number(txReferrerSnap.get(field) || 0);

      tx.update(txReferrerRef, {
        [field]: curBal + totalRewardInr,
        updatedAt: serverTimestamp()
      });
      tx.update(referralRef, {
        status: "REWARDED",
        qualifyingAmount: amount,
        rewardAmountInr: totalRewardInr,
        walletBucket: bucket,
        tierLabel,
        rewardedAt: serverTimestamp()
      });
      tx.set(doc(collection(db, "referralRewards")), {
        referralId: targetUserId,
        referrerId,
        referredId: targetUserId,
        amountInr: totalRewardInr,
        walletBucket: bucket,
        tier: tierLabel,
        status: "CREDITED",
        createdAt: serverTimestamp()
      });
      tx.set(doc(collection(db, "transactions")), {
        userId: referrerId,
        type: "REFERRAL_BONUS",
        walletBucket: bucket,
        amount: totalRewardInr,
        tdsAmount: 0,
        netAmount: totalRewardInr,
        referenceId: `REF-${targetUserId.slice(0, 8)}`,
        description: `${tierLabel} referral reward (${txReferralSnap.get("referredNameMasked") || "friend"})`,
        status: "COMPLETED",
        createdAt: serverTimestamp()
      });
    }

    tx.set(doc(collection(db, "audit_logs")), {
      adminId: adminUid,
      adminEmail,
      action: approve ? "DEPOSIT_APPROVED" : "DEPOSIT_REJECTED",
      targetUserId,
      details: `${approve ? "Approved" : "Rejected"} INR ${Math.round(amount)} (${payMethod}: ${utr.slice(0, 28)})${promoValid ? ` + Promo ${promoCode} INR ${promoBonus}` : ""}`,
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
  if (approve && payoutUtr.trim().length < 6) {
    throw new Error("Enter Bank/UPI UTR or Crypto TxHash (min 6 chars).");
  }
  const wdRef = doc(db, "withdrawals", withdrawalId);

  await runTransaction(db, async (tx) => {
    const wdSnap = await tx.get(wdRef);
    if (!wdSnap.exists()) throw new Error("Withdrawal request not found.");
    if (wdSnap.get("status") !== "PENDING") throw new Error("Withdrawal already processed.");

    const targetUserId = String(wdSnap.get("userId") || "");
    const gross = Number(wdSnap.get("grossAmount") || 0);
    const net = Number(wdSnap.get("netPayoutAmount") || 0);
    const userRef = doc(db, "users", targetUserId);
    const userSnap = await tx.get(userRef);

    const finalRemark =
      remark.trim() ||
      (approve ? `Paid manually (Ref: ${payoutUtr.trim()})` : "Withdrawal rejected & refunded");

    tx.update(wdRef, {
      status: approve ? "APPROVED" : "REJECTED",
      payoutUtr: approve ? payoutUtr.trim().slice(0, 100) : "",
      adminRemark: finalRemark.slice(0, 200),
      updatedAt: serverTimestamp()
    });

    if (!approve && userSnap.exists()) {
      const curWin = Number(userSnap.get("winningBalance") || 0);
      tx.update(userRef, {
        winningBalance: curWin + gross,
        updatedAt: serverTimestamp()
      });
      tx.set(doc(collection(db, "transactions")), {
        userId: targetUserId,
        type: "WITHDRAWAL_REFUND",
        walletBucket: "WINNING",
        amount: gross,
        tdsAmount: 0,
        netAmount: gross,
        referenceId: withdrawalId.slice(0, 24),
        description: `Refund: ${finalRemark}`.slice(0, 250),
        status: "COMPLETED",
        createdAt: serverTimestamp()
      });
    }

    tx.set(doc(collection(db, "audit_logs")), {
      adminId: adminUid,
      adminEmail,
      action: approve ? "WITHDRAWAL_PAID" : "WITHDRAWAL_REJECTED",
      targetUserId,
      details: approve
        ? `Paid INR ${Math.round(net)} (Ref ${payoutUtr.trim().slice(0, 32)})`
        : `Rejected & refunded INR ${Math.round(gross)}`,
      createdAt: serverTimestamp()
    });
  });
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
  requireAdminAuth();
  const raw = winningOutcome.trim().toUpperCase();
  if (!raw) throw new Error("Enter the winning outcome.");

  const roundRef = doc(db, "game_rounds", roundId);
  const entriesSnap = await getDocs(
    query(collection(db, "game_entries"), where("roundId", "==", roundId))
  );

  let resolvedOutcome = raw;

  await runTransaction(db, async (tx) => {
    const roundSnap = await tx.get(roundRef);
    if (!roundSnap.exists()) throw new Error("Round not found.");
    if (roundSnap.get("status") === "SETTLED") throw new Error("Round already settled.");

    const gameType = String(roundSnap.get("gameType") || "BIG_SMALL");
    let cleanOutcome = raw;
    let sizeKey = "";
    let colorMatches: string[] = [];

    if (gameType === "BIG_SMALL") {
      if (/^[0-9]$/.test(raw)) {
        sizeKey = parseInt(raw, 10) >= 5 ? "BIG" : "SMALL";
      } else if (raw === "BIG" || raw === "SMALL") {
        sizeKey = raw;
      } else {
        throw new Error("For Big/Small, enter a digit (0-9), BIG, or SMALL.");
      }
    } else if (gameType === "COLOR_PREDICTION") {
      if (/^[0-9]$/.test(raw)) {
        const d = parseInt(raw, 10);
        colorMatches = [d % 2 === 1 ? "GREEN" : "RED"];
        if (d === 0 || d === 5) colorMatches.push("VIOLET");
      } else if (raw === "GREEN" || raw === "RED" || raw === "VIOLET") {
        colorMatches = [raw];
      } else {
        throw new Error("For Color Prediction, enter a digit (0-9), GREEN, RED, or VIOLET.");
      }
    } else {
      const digits = raw.replace(/\D/g, "");
      if (digits.length < 1 || digits.length > 2) {
        throw new Error("For Gali/Disawar, enter a 2-digit number (00-99).");
      }
      cleanOutcome = digits.padStart(2, "0");
    }
    resolvedOutcome = cleanOutcome;

    const isWinner = (selRaw: string) => {
      const s = selRaw.trim().toUpperCase();
      if (gameType === "BIG_SMALL") {
        return s === cleanOutcome || (sizeKey !== "" && s === sizeKey);
      }
      if (gameType === "COLOR_PREDICTION") {
        return s === cleanOutcome || colorMatches.includes(s);
      }
      return s.padStart(2, "0") === cleanOutcome;
    };

    const openDocs = entriesSnap.docs.filter((d) => d.get("status") === "OPEN");
    const winDocs = openDocs.filter((d) => isWinner(String(d.get("selection") || "")));
    const loseDocs = openDocs.filter((d) => !isWinner(String(d.get("selection") || "")));

    const payoutByUser = new Map<string, number>();
    for (const d of winDocs) {
      const uid = String(d.get("userId") || "");
      const pot = Number(d.get("potentialPayout") || 0);
      if (uid && pot > 0) payoutByUser.set(uid, (payoutByUser.get(uid) || 0) + pot);
    }

    const userSnaps = new Map<string, Awaited<ReturnType<typeof tx.get>>>();
    for (const uid of payoutByUser.keys()) {
      userSnaps.set(uid, await tx.get(doc(db, "users", uid)));
    }

    tx.update(roundRef, {
      status: "SETTLED",
      settlementMode: isAutoMode ? "AUTO" : String(roundSnap.get("settlementMode") || "AUTO"),
      winningOutcome: cleanOutcome,
      updatedAt: serverTimestamp()
    });

    for (const d of winDocs) {
      tx.update(d.ref, { status: "WON", payout: Number(d.get("potentialPayout") || 0) });
    }
    for (const d of loseDocs) {
      tx.update(d.ref, { status: "LOST", payout: 0 });
    }

    const currentWeek = getCurrentWeekKey();
    for (const [uid, winAmt] of payoutByUser.entries()) {
      const uSnap = userSnaps.get(uid);
      if (uSnap && uSnap.exists()) {
        const curWin = Number(uSnap.get("winningBalance") || 0);
        const nextTotalWon = Math.round((Number(uSnap.get("coinsWon") || 0) + winAmt) * 100) / 100;
        const nextMatchesWon = Number(uSnap.get("matchesWon") || 0) + 1;
        const prevWk = String(uSnap.get("weekKey") || "");
        const prevWkWin = prevWk === currentWeek ? Number(uSnap.get("weeklyWinnings") || 0) : 0;
        const nextWkWin = Math.round((prevWkWin + winAmt) * 100) / 100;
        const nextXp = Number(uSnap.get("xp") || 0) + 20;

        tx.update(uSnap.ref, {
          winningBalance: Math.round((curWin + winAmt) * 100) / 100,
          coinsWon: nextTotalWon,
          matchesWon: nextMatchesWon,
          weeklyWinnings: nextWkWin,
          weekKey: currentWeek,
          xp: nextXp,
          updatedAt: serverTimestamp()
        });

        const lbPatch: Record<string, unknown> = {
          userId: uid,
          name: String(uSnap.get("name") || "Player"),
          avatarUrl: String(uSnap.get("avatarUrl") || ""),
          ign: String(uSnap.get("ffIgn") || ""),
          ffUid: String(uSnap.get("ffUid") || ""),
          xp: nextXp,
          level: getUserLevel(nextXp),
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
        if (/^ARN[0-9]{6}$/.test(pid)) lbPatch.publicId = pid;
        tx.set(doc(db, "leaderboard", uid), lbPatch, { merge: true });

        tx.set(doc(collection(db, "transactions")), {
          userId: uid,
          type: "GAME_WIN",
          walletBucket: "WINNING",
          amount: winAmt,
          tdsAmount: 0,
          netAmount: winAmt,
          referenceId: roundId.slice(0, 24),
          description: `Won ${gameType} (${cleanOutcome})`,
          status: "COMPLETED",
          createdAt: serverTimestamp()
        });

        tx.set(doc(collection(db, "notifications")), {
          userId: uid,
          title: `You Won ${gameType.replace(/_/g, " ")}!`,
          body: `Outcome #${cleanOutcome} hit! ₹${Math.round(winAmt)} added to your Winning Balance.`,
          type: "GAME_WIN",
          read: false,
          createdAt: serverTimestamp()
        });

        tx.set(doc(collection(db, "public_activity")), {
          maskedId: maskArn(pid, uid),
          actionText: `won ₹${Math.round(winAmt)} in ${gameType.replace(/_/g, " ")} (#${cleanOutcome})`.slice(0, 120),
          amountInr: winAmt,
          category: "WIN",
          createdAt: serverTimestamp()
        });
      }
    }
  });

  await writeAuditLog(
    isAutoMode ? "GAME_ROUND_AUTO_SETTLED" : "GAME_ROUND_SETTLED",
    "SYSTEM",
    `Settled ${roundId} (${isAutoMode ? "AUTO Least-Payout" : "MANUAL"}) -> ${resolvedOutcome}`
  );
  return resolvedOutcome;
}

export async function autoSettleLeastPayoutRound(roundId: string): Promise<string> {
  requireAdminAuth();
  const roundSnap = await getDoc(doc(db, "game_rounds", roundId));
  if (!roundSnap.exists()) throw new Error("Round not found.");
  if (roundSnap.get("status") === "SETTLED") throw new Error("Round already settled.");
  const gameType = String(roundSnap.get("gameType") || "BIG_SMALL");
  const entriesSnap = await getDocs(
    query(collection(db, "game_entries"), where("roundId", "==", roundId))
  );
  const entries = entriesSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<GameEntry, "id">) }));
  const summary = summarizeRoundPool(gameType, entries);
  return await settleGameRound(roundId, summary.leastPayoutOutcome, true);
}

export async function triggerAutoSettleExpired() {
  requireAdminAuth();
  try {
    const fn = httpsCallable(functions, "settleExpiredGameRounds");
    await fn({});
    return;
  } catch {
    // Fallback to direct Admin Firestore settlement when Cloud Functions are not deployed
  }

  const openSnap = await getDocs(
    query(collection(db, "game_rounds"), where("status", "==", "OPEN"))
  );
  const nowMs = Date.now();
  for (const d of openSnap.docs) {
    const endsAt = Number(d.get("endsAtMillis") || 0);
    if (endsAt > 0 && endsAt <= nowMs) {
      await autoSettleLeastPayoutRound(d.id).catch(() => {});
    }
  }
  await syncLiveGameRounds();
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
  requireAdminAuth();
  const now = new Date();
  const istOffsetMs = 5.5 * 60 * 60 * 1000;
  const istNow = new Date(now.getTime() + istOffsetMs);
  const yyyy = istNow.getUTCFullYear();
  const mm = String(istNow.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(istNow.getUTCDate()).padStart(2, "0");
  const dayKey = `${yyyy}${mm}${dd}`;
  const months = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
  const shortDay = `${dd}${months[istNow.getUTCMonth()]}`;

  const midnightIstUtcMs = Date.UTC(yyyy, istNow.getUTCMonth(), istNow.getUTCDate()) - istOffsetMs;
  const elapsed = Math.max(0, Date.now() - midnightIstUtcMs);
  const periodMs = 180000;
  const slotIndex = Math.floor(elapsed / periodMs) + 1;
  const slotEndMs = Math.floor(midnightIstUtcMs + slotIndex * periodMs);

  const bsDocId = `BS_${dayKey}_${slotIndex}`;
  if (!(await getDoc(doc(db, "game_rounds", bsDocId))).exists()) {
    await setDoc(doc(db, "game_rounds", bsDocId), {
      gameType: "BIG_SMALL",
      market: "BS_3M",
      title: "Big / Small 3-Min",
      periodCode: `${dayKey}03${String(slotIndex).padStart(4, "0")}`,
      status: "OPEN",
      settlementMode: "AUTO",
      payoutMultiplier: 1.95,
      singleNumberMultiplier: 9.0,
      winningOutcome: "",
      minStake: 10,
      maxStake: 10000,
      endsAtMillis: slotEndMs,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  }

  const cpDocId = `CP_${dayKey}_${slotIndex}`;
  if (!(await getDoc(doc(db, "game_rounds", cpDocId))).exists()) {
    await setDoc(doc(db, "game_rounds", cpDocId), {
      gameType: "COLOR_PREDICTION",
      market: "CP_3M",
      title: "Color Prediction 3-Min",
      periodCode: `${dayKey}04${String(slotIndex).padStart(4, "0")}`,
      status: "OPEN",
      settlementMode: "AUTO",
      payoutMultiplier: 2.0,
      singleNumberMultiplier: 9.0,
      winningOutcome: "",
      minStake: 10,
      maxStake: 10000,
      endsAtMillis: slotEndMs,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  }

  const galiDocId = `GALI_${dayKey}`;
  if (!(await getDoc(doc(db, "game_rounds", galiDocId))).exists()) {
    await setDoc(doc(db, "game_rounds", galiDocId), {
      gameType: "NUMBER_DRAW",
      market: "GALI",
      title: "Gali Super Jodi",
      periodCode: `GALI-${shortDay}`,
      status: "OPEN",
      settlementMode: "AUTO",
      payoutMultiplier: 90.0,
      singleNumberMultiplier: 9.0,
      winningOutcome: "",
      minStake: 10,
      maxStake: 10000,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  }

  const disawarDocId = `DISAWAR_${dayKey}`;
  if (!(await getDoc(doc(db, "game_rounds", disawarDocId))).exists()) {
    await setDoc(doc(db, "game_rounds", disawarDocId), {
      gameType: "NUMBER_DRAW",
      market: "DISAWAR",
      title: "Disawar Royal Jodi",
      periodCode: `DSWR-${shortDay}`,
      status: "OPEN",
      settlementMode: "AUTO",
      payoutMultiplier: 90.0,
      singleNumberMultiplier: 9.0,
      winningOutcome: "",
      minStake: 10,
      maxStake: 10000,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  }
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
  const { uid: adminUid, email: adminEmail } = requireAdminAuth();
  const regRef = doc(db, "tournament_registrations", params.registrationId);

  await runTransaction(db, async (tx) => {
    const regSnap = await tx.get(regRef);
    if (!regSnap.exists()) throw new Error("Player registration missing.");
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
          : `Admin flagged your claim (${ign}) as false. Strike ${nextWrong}/3.`,
        type: "STRIKE",
        read: false,
        createdAt: serverTimestamp()
      });

      tx.set(doc(collection(db, "audit_logs")), {
        adminId: adminUid,
        adminEmail,
        action: shouldBan ? "AUTO_BANNED_3_STRIKES" : "FALSE_CLAIM_STRIKE",
        targetUserId: playerUid,
        details: `${ign} wrong claim #${nextWrong} on ${params.tournamentId}`.slice(0, 500),
        createdAt: serverTimestamp()
      });
    } else {
      tx.set(doc(collection(db, "audit_logs")), {
        adminId: adminUid,
        adminEmail,
        action: "TOURNAMENT_CLAIM_VERIFIED",
        targetUserId: playerUid,
        details: `Verified ${ign} -> ${params.verdict}`.slice(0, 500),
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
  prizeAmount: number,
  resultSummary: string
) {
  const { uid: adminUid, email: adminEmail } = requireAdminAuth();
  const regRef = doc(db, "tournament_registrations", registrationId);
  const tourneyRef = doc(db, "tournaments", tournamentId);
  const cleanPos = Math.max(0, Math.min(200, Math.floor(position || 0)));
  const cleanKills = Math.max(0, Math.floor(kills || 0));
  const cleanPrize = Math.max(0, Math.round((Number(prizeAmount) || 0) * 100) / 100);
  const currentWeek = getCurrentWeekKey();

  await runTransaction(db, async (tx) => {
    const regSnap = await tx.get(regRef);
    const tourneySnap = await tx.get(tourneyRef);
    if (!regSnap.exists() || !tourneySnap.exists()) throw new Error("Registration or tournament missing.");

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
      level: getUserLevel(nextXp),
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
    if (/^ARN[0-9]{6}$/.test(pid)) boardData.publicId = pid;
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
      resultSummary: (resultSummary.trim() || `${posTag}${ign} (${cleanKills} kills • ₹${cleanPrize})`).slice(0, 500),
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
        description: `${posTag}Prize won in ${tTitle} (${ign}, ${cleanKills} kills)`.slice(0, 250),
        status: "COMPLETED",
        createdAt: serverTimestamp()
      });
    }
    tx.set(doc(collection(db, "notifications")), {
      userId: winnerUid,
      title: `Winner Declared: ${tTitle}`,
      body: `Congratulations ${ign}! You placed ${posTag || "Winner"} with ${cleanKills} kills and won ₹${cleanPrize} in Winning Balance.`,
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
      details: `${posTag}Credited INR ${Math.round(cleanPrize)} to ${ign} (${cleanKills} kills)`.slice(0, 500),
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

// --- User Management via Admin Cloud Function (Block/Unblock, Password, Balances, Bonus, Delete) ---

export async function adminBlockUser(targetUserId: string, ban: boolean) {
  requireAdminAuth();
  try {
    const fn = httpsCallable(functions, "adminManageUser");
    await fn({ action: ban ? "BLOCK" : "UNBLOCK", targetUserId });
    return;
  } catch {
    // Fallback to direct Admin Firestore update
  }
  const next = ban ? "BANNED" : "ACTIVE";
  await updateDoc(doc(db, "users", targetUserId), {
    accountStatus: next,
    updatedAt: serverTimestamp()
  });
  await writeAuditLog(ban ? "USER_BANNED" : "USER_UNBANNED", targetUserId, `Set accountStatus -> ${next}`);
}

export async function adminChangeUserPassword(targetUserId: string, newPassword: string) {
  requireAdminAuth();
  if (newPassword.length < 8) throw new Error("New password must be at least 8 characters.");
  try {
    const fn = httpsCallable(functions, "adminManageUser");
    await fn({ action: "UPDATE_PASSWORD", targetUserId, newPassword });
  } catch {
    throw new Error("Deploy Cloud Functions (firebase deploy --only functions) to change user passwords.");
  }
}

export async function adminSetUserBalances(
  targetUserId: string,
  depositBalance: number,
  winningBalance: number,
  bonusBalance: number,
  reason: string
) {
  const { uid: adminUid, email: adminEmail } = requireAdminAuth();
  const dep = Math.max(0, depositBalance);
  const win = Math.max(0, winningBalance);
  const bon = Math.max(0, bonusBalance);
  const cleanReason = reason.trim() || "Admin balance update";
  try {
    const fn = httpsCallable(functions, "adminManageUser");
    await fn({
      action: "SET_BALANCES",
      targetUserId,
      depositBalance: dep,
      winningBalance: win,
      bonusBalance: bon,
      reason: cleanReason
    });
    return;
  } catch {
    // Fallback to direct Admin Firestore transaction
  }
  const userRef = doc(db, "users", targetUserId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(userRef);
    if (!snap.exists()) throw new Error("User not found.");
    tx.update(userRef, {
      depositBalance: dep,
      winningBalance: win,
      bonusBalance: bon,
      updatedAt: serverTimestamp()
    });
    tx.set(doc(collection(db, "transactions")), {
      userId: targetUserId,
      type: "ADMIN_ADJUSTMENT",
      walletBucket: "DEPOSIT",
      amount: dep + win + bon,
      tdsAmount: 0,
      netAmount: dep + win + bon,
      referenceId: `BAL-${Date.now().toString().slice(-6)}`,
      description: `${cleanReason} (Dep INR ${Math.round(dep)}, Win INR ${Math.round(win)}, Bon INR ${Math.round(bon)})`.slice(0, 250),
      status: "COMPLETED",
      createdAt: serverTimestamp()
    });
    tx.set(doc(collection(db, "audit_logs")), {
      adminId: adminUid,
      adminEmail,
      action: "USER_BALANCES_SET",
      targetUserId,
      details: `Set Dep=${Math.round(dep)}, Win=${Math.round(win)}, Bon=${Math.round(bon)} | ${cleanReason}`.slice(0, 500),
      createdAt: serverTimestamp()
    });
  });
}

export async function adminGrantBonus(targetUserId: string, bonusAmount: number, reason: string) {
  const { uid: adminUid, email: adminEmail } = requireAdminAuth();
  if (bonusAmount <= 0) throw new Error("Bonus amount must be greater than 0.");
  const cleanReason = reason.trim() || "Special Admin Bonus Cash";
  try {
    const fn = httpsCallable(functions, "adminManageUser");
    await fn({
      action: "CREDIT_BONUS",
      targetUserId,
      bonusAmount,
      reason: cleanReason
    });
    return;
  } catch {
    // Fallback to direct Admin Firestore transaction
  }
  const userRef = doc(db, "users", targetUserId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(userRef);
    if (!snap.exists()) throw new Error("User not found.");
    const curBonus = Number(snap.get("bonusBalance") || 0);
    tx.update(userRef, {
      bonusBalance: curBonus + bonusAmount,
      updatedAt: serverTimestamp()
    });
    tx.set(doc(collection(db, "transactions")), {
      userId: targetUserId,
      type: "ADMIN_BONUS",
      walletBucket: "BONUS",
      amount: bonusAmount,
      tdsAmount: 0,
      netAmount: bonusAmount,
      referenceId: `BON-${Date.now().toString().slice(-6)}`,
      description: cleanReason.slice(0, 250),
      status: "COMPLETED",
      createdAt: serverTimestamp()
    });
    tx.set(doc(collection(db, "audit_logs")), {
      adminId: adminUid,
      adminEmail,
      action: "ADMIN_BONUS_CREDITED",
      targetUserId,
      details: `Credited INR ${Math.round(bonusAmount)} bonus | ${cleanReason}`.slice(0, 500),
      createdAt: serverTimestamp()
    });
  });
}

export async function adminDeleteUser(targetUserId: string) {
  requireAdminAuth();
  try {
    const fn = httpsCallable(functions, "adminManageUser");
    await fn({ action: "DELETE_USER", targetUserId });
    return;
  } catch {
    // Fallback to direct Admin Firestore deletion
  }
  const userRef = doc(db, "users", targetUserId);
  const snap = await getDoc(userRef);
  const refCode = snap.exists() ? String(snap.get("referralCode") || "") : "";
  await deleteDoc(userRef);
  if (refCode) {
    await deleteDoc(doc(db, "referral_codes", refCode)).catch(() => {});
  }
  await writeAuditLog("USER_DELETED", targetUserId, `Deleted Firestore profile for ${targetUserId}`);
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
  const { uid: adminUid, email: adminEmail } = requireAdminAuth();
  const refDoc = doc(db, "referrals", referralId);
  const preSnap = await getDoc(refDoc);
  if (!preSnap.exists()) throw new Error("Referral not found.");
  const referrerId = String(preSnap.get("referrerId") || "");
  const referredId = String(preSnap.get("referredId") || "");
  if (referrerId === referredId) throw new Error("Self-referrals cannot be rewarded.");

  const settingsSnap = await getDoc(doc(db, "referralSettings", "config")).catch(() => null);
  const settings: ReferralSettings = settingsSnap?.exists()
    ? (settingsSnap.data() as ReferralSettings)
    : {
        enabled: true,
        qualifyingAction: "FIRST_APPROVED_DEPOSIT",
        minQualifyingAmount: 50,
        rewardWalletBucket: "BONUS",
        tier1Max: 5,
        tier1RewardInr: 50,
        tier2Max: 15,
        tier2RewardInr: 75,
        tier3RewardInr: 100,
        commissionPercent: 0,
        maxRewardsPerUser: 50,
        wageringRuleNote: ""
      };

  const rewSnap = await getDocs(
    query(collection(db, "referralRewards"), where("referrerId", "==", referrerId))
  );
  const creditedCount = rewSnap.docs.filter((d) => d.get("status") === "CREDITED").length;
  const activeRewardRefs = rewSnap.docs
    .filter((d) => d.get("referralId") === referralId && d.get("status") === "CREDITED")
    .map((d) => d.ref);

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(refDoc);
    if (!snap.exists()) throw new Error("Referral missing.");
    const curStatus = String(snap.get("status") || "");
    const maskedName = String(snap.get("referredNameMasked") || "friend");
    const referrerRef = doc(db, "users", referrerId);
    const referredRef = doc(db, "users", referredId);
    const referrerSnap = await tx.get(referrerRef);
    const referredSnap = await tx.get(referredRef);
    if (!referrerSnap.exists()) throw new Error("Referrer missing.");

    if (action === "CREDIT") {
      if (curStatus === "REWARDED") throw new Error("Already rewarded.");
      const nextCount = creditedCount + 1;
      const tierLabel =
        nextCount <= settings.tier1Max
          ? "Tier 1"
          : nextCount <= settings.tier2Max
            ? "Tier 2"
            : "Tier 3";
      const base =
        nextCount <= settings.tier1Max
          ? settings.tier1RewardInr
          : nextCount <= settings.tier2Max
            ? settings.tier2RewardInr
            : settings.tier3RewardInr;
      const qual = Number(snap.get("qualifyingAmount") || 0);
      const comm = settings.commissionPercent > 0 && qual > 0 ? Math.round(qual * settings.commissionPercent) / 100 : 0;
      const total = base + comm;
      const bucket = settings.rewardWalletBucket === "WINNING" ? "WINNING" : "BONUS";
      const field = bucket === "WINNING" ? "winningBalance" : "bonusBalance";
      const curBal = Number(referrerSnap.get(field) || 0);

      tx.update(referrerRef, { [field]: curBal + total, updatedAt: serverTimestamp() });
      if (referredSnap.exists()) tx.update(referredRef, { referralRewarded: true, updatedAt: serverTimestamp() });
      tx.update(refDoc, {
        status: "REWARDED",
        rewardAmountInr: total,
        walletBucket: bucket,
        tierLabel,
        rewardedAt: serverTimestamp()
      });
      tx.set(doc(collection(db, "referralRewards")), {
        referralId,
        referrerId,
        referredId,
        amountInr: total,
        walletBucket: bucket,
        tier: tierLabel,
        status: "CREDITED",
        createdAt: serverTimestamp()
      });
      tx.set(doc(collection(db, "transactions")), {
        userId: referrerId,
        type: "REFERRAL_BONUS",
        walletBucket: bucket,
        amount: total,
        tdsAmount: 0,
        netAmount: total,
        referenceId: `REF-${referredId.slice(0, 8)}`,
        description: `Admin approved ${tierLabel} referral (${maskedName})`,
        status: "COMPLETED",
        createdAt: serverTimestamp()
      });
    } else if (action === "REVOKE") {
      const prevAmt = Number(snap.get("rewardAmountInr") || 0);
      const bucket = snap.get("walletBucket") === "WINNING" ? "WINNING" : "BONUS";
      const field = bucket === "WINNING" ? "winningBalance" : "bonusBalance";
      const curBal = Number(referrerSnap.get(field) || 0);
      tx.update(referrerRef, { [field]: Math.max(0, curBal - prevAmt), updatedAt: serverTimestamp() });
      tx.update(refDoc, {
        status: "REVOKED",
        fraudFlags: (reason.trim() || "Revoked by Admin").slice(0, 200)
      });
      for (const rRef of activeRewardRefs) tx.update(rRef, { status: "REVOKED" });
      if (amtPositive(prevAmt)) {
        tx.set(doc(collection(db, "transactions")), {
          userId: referrerId,
          type: "REFERRAL_REVERSAL",
          walletBucket: bucket,
          amount: prevAmt,
          tdsAmount: 0,
          netAmount: prevAmt,
          referenceId: `REV-${referredId.slice(0, 8)}`,
          description: `Referral reversed: ${reason.trim() || "Admin action"}`.slice(0, 250),
          status: "REVOKED",
          createdAt: serverTimestamp()
        });
      }
    } else {
      tx.update(refDoc, {
        status: "REJECTED",
        fraudFlags: (reason.trim() || "Rejected by Admin").slice(0, 200)
      });
    }

    tx.set(doc(collection(db, "audit_logs")), {
      adminId: adminUid,
      adminEmail,
      action: `REFERRAL_${action}`,
      targetUserId: referrerId,
      details: `${action} referral ${referralId}: ${reason.trim() || "Admin"}`.slice(0, 500),
      createdAt: serverTimestamp()
    });
  });
}

function amtPositive(n: number) {
  return Number.isFinite(n) && n > 0;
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
