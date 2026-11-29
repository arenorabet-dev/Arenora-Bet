const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const dns = require("node:dns/promises");
const disposableDomains = require("disposable-email-domains");

initializeApp();
const db = getFirestore("ai-studio-android-arenora-891d625d-9f90-452c-a3fe-59115b766898");
const disposableSet = new Set(disposableDomains);

exports.validateEmailMx = onCall(async (request) => {
  const email = String(request.data?.email || "").trim().toLowerCase();
  const domain = email.split("@")[1];
  if (!domain || !domain.includes(".")) {
    throw new HttpsError("invalid-argument", "Invalid email format.");
  }
  if (disposableSet.has(domain)) {
    throw new HttpsError("failed-precondition", "Disposable or temporary email domains are blocked.");
  }
  try {
    const mx = await dns.resolveMx(domain);
    if (!mx || mx.length === 0) {
      throw new HttpsError("failed-precondition", "Email domain has no valid MX records.");
    }
    return { valid: true, domain, mxCount: mx.length };
  } catch (err) {
    if (err instanceof HttpsError) throw err;
    throw new HttpsError("failed-precondition", "Could not verify email domain MX records.");
  }
});

exports.adminCreditOrRevokeReferral = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Authentication required.");
  }
  const adminDoc = await db.collection("admins").doc(request.auth.uid).get();
  const isEmailAdmin =
    request.auth.token.email_verified === true &&
    request.auth.token.email === "arenorabet@gmail.com";
  if (!adminDoc.exists && !isEmailAdmin) {
    throw new HttpsError("permission-denied", "Admin privileges required.");
  }

  const { referralId, action, reason } = request.data || {};
  if (!referralId || !["CREDIT", "REVOKE", "REJECT"].includes(action)) {
    throw new HttpsError("invalid-argument", "Invalid referralId or action.");
  }

  await db.runTransaction(async (tx) => {
    const refDocRef = db.collection("referrals").doc(referralId);
    const refSnap = await tx.get(refDocRef);
    if (!refSnap.exists) throw new HttpsError("not-found", "Referral not found.");
    const refData = refSnap.data();

    const settingsSnap = await tx.get(db.collection("referralSettings").doc("config"));
    const settings = settingsSnap.exists ? settingsSnap.data() : {
      rewardWalletBucket: "BONUS",
      tier1Max: 9,
      tier1RewardInr: 50,
      tier2Max: 49,
      tier2RewardInr: 75,
      tier3RewardInr: 100,
    };

    const referrerRef = db.collection("users").doc(refData.referrerId);
    const referrerSnap = await tx.get(referrerRef);
    if (!referrerSnap.exists) throw new HttpsError("not-found", "Referrer missing.");
    const referrerData = referrerSnap.data();

    if (action === "CREDIT") {
      if (refData.status === "REWARDED") {
        throw new HttpsError("failed-precondition", "Already rewarded.");
      }
      const bucket = settings.rewardWalletBucket === "WINNING" ? "WINNING" : "BONUS";
      const balanceField = bucket === "WINNING" ? "winningBalance" : "bonusBalance";
      const amountInr = Number(settings.tier1RewardInr || 50);

      tx.update(referrerRef, {
        [balanceField]: (referrerData[balanceField] || 0) + amountInr,
        updatedAt: FieldValue.serverTimestamp(),
      });
      tx.update(refDocRef, {
        status: "REWARDED",
        rewardAmountInr: amountInr,
        walletBucket: bucket,
        rewardedAt: FieldValue.serverTimestamp(),
      });
      tx.set(db.collection("referralRewards").doc(), {
        referralId,
        referrerId: refData.referrerId,
        referredId: refData.referredId,
        amountInr,
        walletBucket: bucket,
        tier: refData.tierLabel || "Tier 1",
        status: "CREDITED",
        createdAt: FieldValue.serverTimestamp(),
      });
      tx.set(db.collection("transactions").doc(), {
        userId: refData.referrerId,
        type: "REFERRAL_BONUS",
        walletBucket: bucket,
        amount: amountInr,
        tdsAmount: 0,
        netAmount: amountInr,
        referenceId: referralId,
        description: `Referral reward credited (${refData.referredNameMasked})`,
        status: "COMPLETED",
        createdAt: FieldValue.serverTimestamp(),
      });
    } else if (action === "REVOKE") {
      const prevAmt = Number(refData.rewardAmountInr || 0);
      const bucket = refData.walletBucket === "WINNING" ? "WINNING" : "BONUS";
      const balanceField = bucket === "WINNING" ? "winningBalance" : "bonusBalance";
      if (prevAmt > 0) {
        tx.update(referrerRef, {
          [balanceField]: Math.max(0, (referrerData[balanceField] || 0) - prevAmt),
          updatedAt: FieldValue.serverTimestamp(),
        });
        tx.set(db.collection("transactions").doc(), {
          userId: refData.referrerId,
          type: "REFERRAL_REVERSAL",
          walletBucket: bucket,
          amount: prevAmt,
          tdsAmount: 0,
          netAmount: prevAmt,
          referenceId: referralId,
          description: `Referral payout revoked: ${reason || "Admin audit"}`,
          status: "REVOKED",
          createdAt: FieldValue.serverTimestamp(),
        });
      }
      tx.update(refDocRef, {
        status: "REVOKED",
        fraudFlags: reason || "Revoked by Admin",
      });
    } else {
      tx.update(refDocRef, {
        status: "REJECTED",
        fraudFlags: reason || "Rejected by Admin",
      });
    }

    tx.set(db.collection("audit_logs").doc(), {
      adminId: request.auth.uid,
      adminEmail: request.auth.token.email || "admin",
      action: `REFERRAL_${action}`,
      targetUserId: refData.referrerId,
      details: `${action} referral ${referralId}: ${reason || ""}`,
      createdAt: FieldValue.serverTimestamp(),
    });
  });

  return { success: true };
});

exports.adminSettleGameRound = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Authentication required.");
  }
  const adminDoc = await db.collection("admins").doc(request.auth.uid).get();
  const isEmailAdmin =
    request.auth.token.email_verified === true &&
    request.auth.token.email === "arenorabet@gmail.com";
  if (!adminDoc.exists && !isEmailAdmin) {
    throw new HttpsError("permission-denied", "Admin privileges required.");
  }

  const roundId = String(request.data?.roundId || "").trim();
  const rawOutcome = String(request.data?.winningOutcome || "").trim().toUpperCase();
  if (!roundId || !rawOutcome) {
    throw new HttpsError("invalid-argument", "roundId and winningOutcome are required.");
  }

  const roundRef = db.collection("game_rounds").doc(roundId);
  const entriesSnap = await db.collection("game_entries").where("roundId", "==", roundId).get();

  await db.runTransaction(async (tx) => {
    const roundSnap = await tx.get(roundRef);
    if (!roundSnap.exists) throw new HttpsError("not-found", "Round not found.");
    const roundData = roundSnap.data();
    if (roundData.status === "SETTLED") {
      throw new HttpsError("failed-precondition", "Round already settled.");
    }

    const gameType = roundData.gameType || "BIG_SMALL";
    let cleanOutcome = rawOutcome;
    let sizeMatch = "";

    if (gameType === "BIG_SMALL") {
      if (/^[0-9]$/.test(rawOutcome)) {
        sizeMatch = parseInt(rawOutcome, 10) >= 5 ? "BIG" : "SMALL";
      } else if (rawOutcome === "BIG" || rawOutcome === "SMALL") {
        sizeMatch = rawOutcome;
      } else {
        throw new HttpsError("invalid-argument", "Big/Small requires 0-9, BIG, or SMALL.");
      }
    } else {
      const digits = rawOutcome.replace(/\D/g, "");
      if (digits.length < 1 || digits.length > 2) {
        throw new HttpsError("invalid-argument", "Gali/Disawar requires a 2-digit number (00-99).");
      }
      cleanOutcome = digits.padStart(2, "0");
    }

    const isWin = (sel) => {
      const s = String(sel || "").trim().toUpperCase();
      if (gameType === "BIG_SMALL") {
        return s === cleanOutcome || (sizeMatch && s === sizeMatch);
      }
      return s.padStart(2, "0") === cleanOutcome;
    };

    const openDocs = entriesSnap.docs.filter((d) => d.data().status === "OPEN");
    const winners = openDocs.filter((d) => isWin(d.data().selection));
    const losers = openDocs.filter((d) => !isWin(d.data().selection));

    const payoutByUser = new Map();
    for (const d of winners) {
      const uid = d.data().userId;
      const pot = Number(d.data().potentialPayout || 0);
      if (uid && pot > 0) {
        payoutByUser.set(uid, (payoutByUser.get(uid) || 0) + pot);
      }
    }

    const userSnaps = new Map();
    for (const uid of payoutByUser.keys()) {
      userSnaps.set(uid, await tx.get(db.collection("users").doc(uid)));
    }

    tx.update(roundRef, {
      status: "SETTLED",
      winningOutcome: cleanOutcome,
      updatedAt: FieldValue.serverTimestamp(),
    });
    for (const d of winners) {
      tx.update(d.ref, { status: "WON", payout: Number(d.data().potentialPayout || 0) });
    }
    for (const d of losers) {
      tx.update(d.ref, { status: "LOST", payout: 0 });
    }
    for (const [uid, winAmt] of payoutByUser.entries()) {
      const uSnap = userSnaps.get(uid);
      if (uSnap && uSnap.exists) {
        const curWin = Number(uSnap.data().winningBalance || 0);
        tx.update(uSnap.ref, {
          winningBalance: curWin + winAmt,
          updatedAt: FieldValue.serverTimestamp(),
        });
        tx.set(db.collection("transactions").doc(), {
          userId: uid,
          type: "GAME_WIN",
          walletBucket: "WINNING",
          amount: winAmt,
          tdsAmount: 0,
          netAmount: winAmt,
          referenceId: roundId.slice(0, 24),
          description: `Won ${gameType} (${cleanOutcome})`,
          status: "COMPLETED",
          createdAt: FieldValue.serverTimestamp(),
        });
      }
    }
    tx.set(db.collection("audit_logs").doc(), {
      adminId: request.auth.uid,
      adminEmail: request.auth.token.email || "admin",
      action: "GAME_ROUND_SETTLED",
      targetUserId: "SYSTEM",
      details: `Settled round ${roundId} with ${cleanOutcome}`,
      createdAt: FieldValue.serverTimestamp(),
    });
  });

  return { success: true };
});
