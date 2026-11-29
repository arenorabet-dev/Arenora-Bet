import {
  collection,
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
import { auth, db } from "../firebase";
import { GameEntry, ReferralSettings, summarizeRoundPool } from "../types";

function requireAdminAuth() {
  const user = auth.currentUser;
  if (!user) throw new Error("Admin session expired. Please sign in again.");
  return { uid: user.uid, email: user.email || "admin" };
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

    const amount = Number(depSnap.get("amount") || 0);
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

    if (approve) {
      const curDep = Number(userSnap.get("depositBalance") || 0);
      const userUpdate: Record<string, unknown> = {
        depositBalance: curDep + amount,
        updatedAt: serverTimestamp()
      };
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
      details: `${approve ? "Approved" : "Rejected"} INR ${Math.round(amount)} (${payMethod}: ${utr.slice(0, 28)})`,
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
    if (gameType === "BIG_SMALL") {
      if (!(/^[0-9]$/.test(raw) || ["BIG", "SMALL", "JADE", "CYAN", "VIOLET"].includes(raw))) {
        throw new Error("For Big/Small, enter a digit (0-9), BIG, SMALL, JADE, CYAN, or VIOLET.");
      }
    } else {
      const digits = raw.replace(/\D/g, "");
      if (digits.length < 1 || digits.length > 2) {
        throw new Error("For Gali/Disawar, enter a 2-digit number (00-99).");
      }
      cleanOutcome = digits.padStart(2, "0");
    }
    resolvedOutcome = cleanOutcome;

    const digitVal = gameType === "BIG_SMALL" && /^[0-9]$/.test(cleanOutcome) ? parseInt(cleanOutcome, 10) : -1;
    const sizeKey =
      digitVal >= 0
        ? digitVal >= 5
          ? "BIG"
          : "SMALL"
        : cleanOutcome === "BIG" || cleanOutcome === "SMALL"
          ? cleanOutcome
          : "";
    const colorKey =
      digitVal >= 0
        ? digitVal % 2 === 1
          ? "JADE"
          : "CYAN"
        : ["JADE", "CYAN", "VIOLET"].includes(cleanOutcome)
          ? cleanOutcome
          : "";
    const isVioletHit = digitVal === 0 || digitVal === 5;

    const isWinner = (selRaw: string) => {
      const s = selRaw.trim().toUpperCase();
      if (gameType === "BIG_SMALL") {
        return (
          s === cleanOutcome ||
          (sizeKey !== "" && s === sizeKey) ||
          (colorKey !== "" && s === colorKey) ||
          (isVioletHit && s === "VIOLET")
        );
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
      settlementMode: isAutoMode ? "AUTO" : String(roundSnap.get("settlementMode") || "MANUAL"),
      winningOutcome: cleanOutcome,
      updatedAt: serverTimestamp()
    });

    for (const d of winDocs) {
      tx.update(d.ref, { status: "WON", payout: Number(d.get("potentialPayout") || 0) });
    }
    for (const d of loseDocs) {
      tx.update(d.ref, { status: "LOST", payout: 0 });
    }

    for (const [uid, winAmt] of payoutByUser.entries()) {
      const uSnap = userSnaps.get(uid);
      if (uSnap && uSnap.exists()) {
        const curWin = Number(uSnap.get("winningBalance") || 0);
        tx.update(uSnap.ref, {
          winningBalance: curWin + winAmt,
          updatedAt: serverTimestamp()
        });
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

export async function createGameRound(params: {
  gameType: "BIG_SMALL" | "NUMBER_DRAW";
  market: string;
  title: string;
  periodCode: string;
  multiplier: number;
  minStake: number;
  maxStake: number;
}) {
  requireAdminAuth();
  await setDoc(doc(collection(db, "game_rounds")), {
    gameType: params.gameType,
    market: params.market.trim().toUpperCase(),
    title: params.title.trim(),
    periodCode: params.periodCode.trim(),
    status: "OPEN",
    settlementMode: "MANUAL",
    payoutMultiplier: Math.max(1.1, params.multiplier),
    singleNumberMultiplier: 9.0,
    winningOutcome: "",
    minStake: Math.max(10, params.minStake),
    maxStake: Math.max(params.minStake, params.maxStake),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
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
  const variants = [
    { periodMs: 60000, prefix: "BS_1M", market: "BS_1M", title: "Arena Big/Small 1Min", codeTag: "01" },
    { periodMs: 180000, prefix: "BS", market: "BS_3M", title: "Arena Big/Small 3Min", codeTag: "03" },
    { periodMs: 300000, prefix: "BS_5M", market: "BS_5M", title: "Arena Big/Small 5Min", codeTag: "05" },
    { periodMs: 600000, prefix: "BS_10M", market: "BS_10M", title: "Arena Big/Small 10Min", codeTag: "10" }
  ];

  for (const v of variants) {
    const slotIndex = Math.floor(elapsed / v.periodMs) + 1;
    const slotEndMs = Math.floor(midnightIstUtcMs + slotIndex * v.periodMs);
    const bsDocId = `${v.prefix}_${dayKey}_${slotIndex}`;
    if (!(await getDoc(doc(db, "game_rounds", bsDocId))).exists()) {
      await setDoc(doc(db, "game_rounds", bsDocId), {
        gameType: "BIG_SMALL",
        market: v.market,
        title: v.title,
        periodCode: `${dayKey}${v.codeTag}${String(slotIndex).padStart(4, "0")}`,
        status: "OPEN",
        settlementMode: "MANUAL",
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
  }

  const galiDocId = `GALI_${dayKey}`;
  if (!(await getDoc(doc(db, "game_rounds", galiDocId))).exists()) {
    await setDoc(doc(db, "game_rounds", galiDocId), {
      gameType: "NUMBER_DRAW",
      market: "GALI",
      title: "Gali Super Jodi",
      periodCode: `GALI-${shortDay}`,
      status: "OPEN",
      settlementMode: "MANUAL",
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
      settlementMode: "MANUAL",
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
  await updateDoc(doc(db, "tournaments", tournamentId), {
    roomId: roomId.trim().slice(0, 40),
    roomPassword: roomPassword.trim().slice(0, 40),
    roomReleased,
    status,
    updatedAt: serverTimestamp()
  });
  await writeAuditLog("TOURNAMENT_ROOM_UPDATED", "SYSTEM", `Tournament ${tournamentId} -> ${status}`);
}

export async function distributeTournamentPrize(
  tournamentId: string,
  registrationId: string,
  kills: number,
  prizeAmount: number,
  resultSummary: string
) {
  const { uid: adminUid, email: adminEmail } = requireAdminAuth();
  const regRef = doc(db, "tournament_registrations", registrationId);
  const tourneyRef = doc(db, "tournaments", tournamentId);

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
    const prevPrize = Number(regSnap.get("prizeWon") || 0);

    tx.update(userRef, { winningBalance: curWin + prizeAmount, updatedAt: serverTimestamp() });
    tx.update(regRef, { kills: Math.floor(kills), prizeWon: prevPrize + prizeAmount });
    tx.update(tourneyRef, {
      status: "COMPLETED",
      resultSummary: (resultSummary.trim() || `Winner: ${ign} (${kills} kills)`).slice(0, 500),
      updatedAt: serverTimestamp()
    });
    if (prizeAmount > 0) {
      tx.set(doc(collection(db, "transactions")), {
        userId: winnerUid,
        type: "TOURNAMENT_WIN",
        walletBucket: "WINNING",
        amount: prizeAmount,
        tdsAmount: 0,
        netAmount: prizeAmount,
        referenceId: tournamentId.slice(0, 24),
        description: `Prize won in ${tourneySnap.get("title") || "Match"} (${ign})`,
        status: "COMPLETED",
        createdAt: serverTimestamp()
      });
    }
    tx.set(doc(collection(db, "audit_logs")), {
      adminId: adminUid,
      adminEmail,
      action: "PRIZE_DISTRIBUTED",
      targetUserId: winnerUid,
      details: `Credited INR ${Math.round(prizeAmount)} to ${ign} (${kills} kills)`,
      createdAt: serverTimestamp()
    });
  });
}

export async function reviewKyc(targetUserId: string, approve: boolean) {
  requireAdminAuth();
  const nextStatus = approve ? "VERIFIED" : "REJECTED";
  await updateDoc(doc(db, "users", targetUserId), {
    kycStatus: nextStatus,
    updatedAt: serverTimestamp()
  });
  await writeAuditLog(approve ? "KYC_APPROVED" : "KYC_REJECTED", targetUserId, `KYC -> ${nextStatus}`);
}

export async function toggleBanUser(targetUserId: string, ban: boolean) {
  requireAdminAuth();
  const nextStatus = ban ? "BANNED" : "ACTIVE";
  await updateDoc(doc(db, "users", targetUserId), {
    accountStatus: nextStatus,
    updatedAt: serverTimestamp()
  });
  await writeAuditLog(ban ? "USER_BANNED" : "USER_UNBANNED", targetUserId, `Account -> ${nextStatus}`);
}

export async function adjustUserWallet(
  targetUserId: string,
  bucket: "DEPOSIT" | "WINNING" | "BONUS",
  deltaAmount: number,
  reason: string
) {
  const { uid: adminUid, email: adminEmail } = requireAdminAuth();
  if (reason.trim().length < 3) throw new Error("Reason required (min 3 chars).");
  if (!deltaAmount) throw new Error("Delta cannot be zero.");

  const userRef = doc(db, "users", targetUserId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(userRef);
    if (!snap.exists()) throw new Error("User not found.");
    const field = bucket === "WINNING" ? "winningBalance" : bucket === "BONUS" ? "bonusBalance" : "depositBalance";
    const cur = Number(snap.get(field) || 0);
    const updated = Math.max(0, cur + deltaAmount);
    tx.update(userRef, { [field]: updated, updatedAt: serverTimestamp() });
    tx.set(doc(collection(db, "transactions")), {
      userId: targetUserId,
      type: "ADMIN_ADJUSTMENT",
      walletBucket: bucket,
      amount: Math.abs(deltaAmount),
      tdsAmount: 0,
      netAmount: Math.abs(deltaAmount),
      referenceId: `ADM-${Date.now().toString(36).toUpperCase().slice(-6)}`,
      description: `${deltaAmount >= 0 ? "+" : "-"}INR ${Math.round(Math.abs(deltaAmount))}: ${reason.trim()}`.slice(0, 250),
      status: "COMPLETED",
      createdAt: serverTimestamp()
    });
    tx.set(doc(collection(db, "audit_logs")), {
      adminId: adminUid,
      adminEmail,
      action: "MANUAL_WALLET_ADJUST",
      targetUserId,
      details: `${bucket} ${deltaAmount >= 0 ? "+" : ""}${deltaAmount} | ${reason.trim()}`.slice(0, 500),
      createdAt: serverTimestamp()
    });
  });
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

export async function createAnnouncement(title: string, message: string) {
  requireAdminAuth();
  await setDoc(doc(collection(db, "announcements")), {
    title: title.trim().slice(0, 120),
    message: message.trim().slice(0, 1000),
    active: true,
    createdAt: serverTimestamp()
  });
  await writeAuditLog("ANNOUNCEMENT_CREATED", "SYSTEM", title.trim().slice(0, 120));
}

export async function toggleAnnouncement(id: string, active: boolean) {
  requireAdminAuth();
  await updateDoc(doc(db, "announcements", id), { active });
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
    } else if (action === "REJECT") {
      tx.update(refDoc, {
        status: "REJECTED",
        fraudFlags: (reason.trim() || "Rejected by Admin").slice(0, 200)
      });
    } else if (action === "REVOKE") {
      if (curStatus !== "REWARDED") throw new Error("Only rewarded referrals can be revoked.");
      const amt = Number(snap.get("rewardAmountInr") || 0);
      const bucket = snap.get("walletBucket") === "WINNING" ? "WINNING" : "BONUS";
      const field = bucket === "WINNING" ? "winningBalance" : "bonusBalance";
      const curBal = Number(referrerSnap.get(field) || 0);
      tx.update(referrerRef, { [field]: Math.max(0, curBal - amt), updatedAt: serverTimestamp() });
      tx.update(refDoc, {
        status: "REVOKED",
        fraudFlags: (reason.trim() || "Revoked by Admin").slice(0, 200)
      });
      for (const rRef of activeRewardRefs) tx.update(rRef, { status: "REVOKED" });
      if (amt > 0) {
        tx.set(doc(collection(db, "transactions")), {
          userId: referrerId,
          type: "REFERRAL_REVERSAL",
          walletBucket: bucket,
          amount: amt,
          tdsAmount: 0,
          netAmount: amt,
          referenceId: `REV-${referredId.slice(0, 8)}`,
          description: `Referral reversed: ${reason.trim() || "Admin action"}`.slice(0, 250),
          status: "REVOKED",
          createdAt: serverTimestamp()
        });
      }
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
