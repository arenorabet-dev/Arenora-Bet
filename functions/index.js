const { onCall, onRequest, HttpsError } = require("firebase-functions/v2/https");
const { onSchedule } = require("firebase-functions/v2/scheduler");
const { initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const dns = require("node:dns/promises");
const disposableDomains = require("disposable-email-domains");

initializeApp();
const db = getFirestore("ai-studio-android-arenora-891d625d-9f90-452c-a3fe-59115b766898");
const adminAuth = getAuth();
const disposableSet = new Set(disposableDomains);

const ADMIN_EMAIL = "arenorabet@gmail.com";
const IST_OFFSET_MS = 19800000;
const ROUND_3M_MS = 180000;
const MONTHS_SHORT = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

async function verifyIsAdmin(auth) {
  if (!auth) return false;
  if (auth.token && auth.token.admin === true) return true;
  const email = typeof auth.token?.email === "string" ? auth.token.email.trim().toLowerCase() : "";
  if (email === ADMIN_EMAIL) return true;
  if (email) {
    try {
      const adminDoc = await db.collection("admins").doc("primary").get();
      if (adminDoc.exists && String(adminDoc.get("email") || "").trim().toLowerCase() === email) {
        return true;
      }
    } catch {
      // ignore
    }
  }
  if (auth.uid) {
    try {
      const uSnap = await db.collection("users").doc(auth.uid).get();
      if (uSnap.exists) {
        const role = String(uSnap.get("role") || "").toUpperCase();
        if (role === "ADMIN") return true;
      }
    } catch {
      // ignore
    }
  }
  return false;
}

function getTodayIstDateKey(nowMs = Date.now()) {
  const ist = new Date(nowMs + IST_OFFSET_MS);
  const y = ist.getUTCFullYear();
  const m = String(ist.getUTCMonth() + 1).padStart(2, "0");
  const d = String(ist.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getCurrentIst3MinSlot(nowMs = Date.now()) {
  const istNow = new Date(nowMs + IST_OFFSET_MS);
  const year = istNow.getUTCFullYear();
  const month = String(istNow.getUTCMonth() + 1).padStart(2, "0");
  const day = String(istNow.getUTCDate()).padStart(2, "0");
  const dayKey = `${year}${month}${day}`;
  const shortDay = `${day}${MONTHS_SHORT[istNow.getUTCMonth()]}`;

  const istMidnightUtcMs = Date.UTC(year, istNow.getUTCMonth(), istNow.getUTCDate()) - IST_OFFSET_MS;
  const elapsedMs = Math.max(0, nowMs - istMidnightUtcMs);
  const slotIndex = Math.floor(elapsedMs / ROUND_3M_MS) + 1;
  const endsAtMillis = istMidnightUtcMs + slotIndex * ROUND_3M_MS;

  return { dayKey, shortDay, slotIndex, endsAtMillis };
}

async function ensureActive3MinLobbies(nowMs = Date.now()) {
  const { dayKey, shortDay, slotIndex, endsAtMillis } = getCurrentIst3MinSlot(nowMs);
  const slotPadded = String(slotIndex).padStart(4, "0");

  const specs = [
    {
      docId: `BS_${dayKey}_${slotIndex}`,
      gameType: "BIG_SMALL",
      market: "BS_3M",
      title: "Big / Small 3-Min",
      periodCode: `${dayKey}03${slotPadded}`,
      payoutMultiplier: 1.95,
      singleNumberMultiplier: 9.0,
      endsAtMillis,
    },
    {
      docId: `CP_${dayKey}_${slotIndex}`,
      gameType: "COLOR_PREDICTION",
      market: "CP_3M",
      title: "Color Win 3-Min",
      periodCode: `${dayKey}04${slotPadded}`,
      payoutMultiplier: 2.0,
      singleNumberMultiplier: 9.0,
      endsAtMillis,
    },
    {
      docId: `GALI_${dayKey}`,
      gameType: "NUMBER_DRAW",
      market: "GALI",
      title: "Gali Super Jodi",
      periodCode: `GALI-${shortDay}`,
      payoutMultiplier: 90.0,
      singleNumberMultiplier: 9.0,
      endsAtMillis: 0,
    },
    {
      docId: `DISAWAR_${dayKey}`,
      gameType: "NUMBER_DRAW",
      market: "DISAWAR",
      title: "Disawar Royal Jodi",
      periodCode: `DSWR-${shortDay}`,
      payoutMultiplier: 90.0,
      singleNumberMultiplier: 9.0,
      endsAtMillis: 0,
    },
  ];

  for (const s of specs) {
    const ref = db.collection("game_rounds").doc(s.docId);
    const snap = await ref.get();
    if (!snap.exists) {
      const payload = {
        gameType: s.gameType,
        market: s.market,
        title: s.title,
        periodCode: s.periodCode,
        status: "OPEN",
        settlementMode: "AUTO",
        payoutMultiplier: s.payoutMultiplier,
        singleNumberMultiplier: s.singleNumberMultiplier,
        winningOutcome: "",
        minStake: 10,
        maxStake: 10000,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      };
      if (s.endsAtMillis > 0) payload.endsAtMillis = s.endsAtMillis;
      await ref.create(payload).catch(() => {});
    }
  }
}

function evaluateGameHit(gameType, selection, candOutcome, sizeMatch, colorMatches, cleanOutcome) {
  const sel = String(selection || "").trim().toUpperCase();
  if (gameType === "BIG_SMALL") {
    return sel === cleanOutcome || (sizeMatch && sel === sizeMatch);
  }
  if (gameType === "COLOR_PREDICTION") {
    return sel === cleanOutcome || colorMatches.includes(sel);
  }
  return sel.padStart(2, "0") === cleanOutcome;
}

async function settleRoundCore(roundId, { autoLeastPayout, winningOutcome, actorUid, actorEmail }) {
  const roundRef = db.collection("game_rounds").doc(roundId);
  const entriesSnap = await db.collection("game_entries").where("roundId", "==", roundId).get();

  let chosenOutcomeResult = "";
  await db.runTransaction(async (tx) => {
    const roundSnap = await tx.get(roundRef);
    if (!roundSnap.exists) throw new HttpsError("not-found", "Round not found.");
    const roundData = roundSnap.data();
    if (roundData.status === "SETTLED") {
      chosenOutcomeResult = roundData.winningOutcome || "";
      return;
    }

    const gameType = roundData.gameType || "BIG_SMALL";
    const openDocs = entriesSnap.docs.filter((d) => d.data().status === "OPEN");

    let rawOutcome = String(winningOutcome || "").trim().toUpperCase();
    if (autoLeastPayout || !rawOutcome) {
      const candidates =
        gameType === "BIG_SMALL" || gameType === "COLOR_PREDICTION"
          ? Array.from({ length: 10 }, (_, i) => String(i))
          : Array.from({ length: 100 }, (_, i) => String(i).padStart(2, "0"));

      let minLiability = Infinity;
      let tied = [];
      for (const cand of candidates) {
        const candNum = gameType === "NUMBER_DRAW" ? -1 : parseInt(cand, 10);
        const candSize = gameType === "BIG_SMALL" ? (candNum >= 5 ? "BIG" : "SMALL") : "";
        const candColors = [];
        if (gameType === "COLOR_PREDICTION") {
          candColors.push(candNum % 2 === 1 ? "GREEN" : "RED");
          if (candNum === 0 || candNum === 5) candColors.push("VIOLET");
        }
        let totalPay = 0;
        for (const doc of openDocs) {
          const hit = evaluateGameHit(gameType, doc.data().selection, cand, candSize, candColors, cand);
          if (hit) totalPay += Number(doc.data().potentialPayout || 0);
        }
        if (totalPay < minLiability - 0.001) {
          minLiability = totalPay;
          tied = [cand];
        } else if (Math.abs(totalPay - minLiability) <= 0.001) {
          tied.push(cand);
        }
      }
      rawOutcome = tied[Math.floor(Math.random() * tied.length)];
    }

    let cleanOutcome = rawOutcome;
    let sizeMatch = "";
    let colorMatches = [];

    if (gameType === "BIG_SMALL") {
      if (/^[0-9]$/.test(rawOutcome)) {
        const d = parseInt(rawOutcome, 10);
        sizeMatch = d >= 5 ? "BIG" : "SMALL";
      } else if (rawOutcome === "BIG" || rawOutcome === "SMALL") {
        sizeMatch = rawOutcome;
      } else {
        throw new HttpsError("invalid-argument", "Big/Small requires 0-9, BIG, or SMALL.");
      }
    } else if (gameType === "COLOR_PREDICTION") {
      if (/^[0-9]$/.test(rawOutcome)) {
        const d = parseInt(rawOutcome, 10);
        colorMatches = [d % 2 === 1 ? "GREEN" : "RED"];
        if (d === 0 || d === 5) colorMatches.push("VIOLET");
      } else if (rawOutcome === "GREEN" || rawOutcome === "RED" || rawOutcome === "VIOLET") {
        colorMatches = [rawOutcome];
      } else {
        throw new HttpsError("invalid-argument", "Color Prediction requires 0-9, GREEN, RED, or VIOLET.");
      }
    } else {
      const digits = rawOutcome.replace(/\D/g, "");
      if (digits.length < 1 || digits.length > 2) {
        throw new HttpsError("invalid-argument", "Gali/Disawar requires a 2-digit number (00-99).");
      }
      cleanOutcome = digits.padStart(2, "0");
    }
    chosenOutcomeResult = cleanOutcome;

    const winners = openDocs.filter((d) =>
      evaluateGameHit(gameType, d.data().selection, cleanOutcome, sizeMatch, colorMatches, cleanOutcome)
    );
    const losers = openDocs.filter((d) =>
      !evaluateGameHit(gameType, d.data().selection, cleanOutcome, sizeMatch, colorMatches, cleanOutcome)
    );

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
      settlementMode: autoLeastPayout ? "AUTO" : (roundData.settlementMode || "MANUAL"),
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
      adminId: actorUid || "AUTO_SYSTEM",
      adminEmail: actorEmail || "system-auto",
      action: autoLeastPayout ? "GAME_ROUND_AUTO_SETTLED" : "GAME_ROUND_SETTLED",
      targetUserId: "SYSTEM",
      details: `Settled ${roundId} (${autoLeastPayout ? "AUTO Least-Payout" : "MANUAL"}) -> ${cleanOutcome}`,
      createdAt: FieldValue.serverTimestamp(),
    });
  });

  return chosenOutcomeResult;
}

const STATIC_ALLOWED_ORIGINS = new Set(
  String(process.env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
);

function resolveCorsOrigin(originHeader) {
  const origin = String(originHeader || "").trim();
  if (!origin) return "*";
  if (STATIC_ALLOWED_ORIGINS.has(origin)) return origin;
  if (/^https:\/\/[a-z0-9.-]+\.netlify\.app$/i.test(origin)) return origin;
  if (/^https:\/\/[a-z0-9.-]+\.(web\.app|firebaseapp\.com|github\.io|run\.app)$/i.test(origin)) {
    return origin;
  }
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) return origin;
  if (/^(capacitor|ionic):\/\/localhost$/i.test(origin)) return origin;
  if (/^https:\/\/([a-z0-9-]+\.)+[a-z]{2,}(:\d+)?$/i.test(origin)) return origin;
  return "";
}

function applyCorsHeaders(req, res) {
  const allowedOrigin = resolveCorsOrigin(req.headers?.origin);
  if (allowedOrigin) {
    res.set("Access-Control-Allow-Origin", allowedOrigin);
    if (allowedOrigin !== "*") {
      res.set("Vary", "Origin");
    }
  }
  res.set("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
  res.set("Access-Control-Max-Age", "3600");
  return allowedOrigin;
}

class HttpApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function handleHttpCorsAndAuth(req, res) {
  const allowedOrigin = applyCorsHeaders(req, res);

  if (req.method === "OPTIONS") {
    res.status(204).send("");
    return null;
  }

  if (req.headers?.origin && !allowedOrigin) {
    res.status(403).json({
      error: "CORS_FORBIDDEN",
      message: "Origin not allowed.",
    });
    return null;
  }

  if (req.method !== "POST") {
    res.status(405).json({
      error: "METHOD_NOT_ALLOWED",
      message: "Method not allowed. Use POST.",
    });
    return null;
  }

  const authHeader = String(req.headers?.authorization || "").trim();
  const bearerMatch = authHeader.match(/^Bearer\s+(.+)$/i);
  const idToken = bearerMatch ? bearerMatch[1].trim() : "";
  if (!idToken) {
    throw new HttpApiError(401, "UNAUTHENTICATED", "Authentication required. Please sign in again.");
  }

  let decoded;
  try {
    decoded = await adminAuth.verifyIdToken(idToken, true);
  } catch {
    throw new HttpApiError(401, "UNAUTHENTICATED", "Session expired or invalid. Please sign in again.");
  }

  const uid = String(decoded.uid || "").trim();
  if (!uid) {
    throw new HttpApiError(401, "UNAUTHENTICATED", "Invalid user token.");
  }

  return { uid, decoded };
}

exports.validateEmailMx = onCall({ region: "us-central1", cors: true }, async (request) => {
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

exports.adminCreditOrRevokeReferral = onCall({ region: "us-central1", cors: true }, async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Authentication required.");
  }
  if (!(await verifyIsAdmin(request.auth))) {
    throw new HttpsError("permission-denied", "Only authorized admin can perform admin actions.");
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
      adminEmail: request.auth.token.email || ADMIN_EMAIL,
      action: `REFERRAL_${action}`,
      targetUserId: refData.referrerId,
      details: `${action} referral ${referralId}: ${reason || ""}`,
      createdAt: FieldValue.serverTimestamp(),
    });
  });

  return { success: true };
});

exports.adminSettleGameRound = onCall({ region: "us-central1", cors: true }, async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Authentication required.");
  }
  if (!(await verifyIsAdmin(request.auth))) {
    throw new HttpsError("permission-denied", "Only authorized admin can settle rounds manually.");
  }

  const roundId = String(request.data?.roundId || "").trim();
  const autoLeastPayout = Boolean(request.data?.autoLeastPayout);
  const rawOutcomeInput = String(request.data?.winningOutcome || "").trim().toUpperCase();
  if (!roundId || (!autoLeastPayout && !rawOutcomeInput)) {
    throw new HttpsError("invalid-argument", "roundId and winningOutcome (or autoLeastPayout=true) are required.");
  }

  const winningOutcome = await settleRoundCore(roundId, {
    autoLeastPayout,
    winningOutcome: rawOutcomeInput,
    actorUid: request.auth.uid,
    actorEmail: request.auth.token.email || ADMIN_EMAIL,
  });

  return { success: true, winningOutcome };
});

// Called by authenticated clients/admin when the 3-minute countdown reaches 00:00
exports.settleExpiredGameRounds = onRequest({ region: "us-central1", invoker: "public" }, async (req, res) => {
  try {
    const authCtx = await handleHttpCorsAndAuth(req, res);
    if (!authCtx) return;

    const nowMs = Date.now();
    const openSnap = await db.collection("game_rounds").where("status", "==", "OPEN").get();
    const settledIds = [];
    for (const doc of openSnap.docs) {
      const endsAt = Number(doc.data().endsAtMillis || 0);
      if (endsAt > 0 && endsAt <= nowMs) {
        await settleRoundCore(doc.id, {
          autoLeastPayout: true,
          winningOutcome: "",
          actorUid: "AUTO_SYSTEM",
          actorEmail: "auto-least-payout@arenora",
        }).catch(() => {});
        settledIds.push(doc.id);
      }
    }
    await ensureActive3MinLobbies(nowMs);
    res.status(200).json({ success: true, settledIds });
  } catch (err) {
    if (err instanceof HttpApiError) {
      res.status(err.status).json({ error: err.code, message: err.message });
      return;
    }
    console.error("settleExpiredGameRounds failed:", err);
    res.status(500).json({
      error: "INTERNAL",
      message: "Could not settle expired rounds right now.",
    });
  }
});

// 1-minute scheduled fallback ensuring rounds settle even when no admin or player is online
exports.autoSettleScheduledCron = onSchedule("every 1 minutes", async () => {
  const nowMs = Date.now();
  const openSnap = await db.collection("game_rounds").where("status", "==", "OPEN").get();
  for (const doc of openSnap.docs) {
    const endsAt = Number(doc.data().endsAtMillis || 0);
    if (endsAt > 0 && endsAt <= nowMs) {
      await settleRoundCore(doc.id, {
        autoLeastPayout: true,
        winningOutcome: "",
        actorUid: "AUTO_CRON",
        actorEmail: "auto-cron@arenora",
      }).catch(() => {});
    }
  }
  await ensureActive3MinLobbies(nowMs);
});

exports.ensureActiveGameLobbies = onRequest({ region: "us-central1", invoker: "public" }, async (req, res) => {
  try {
    const authCtx = await handleHttpCorsAndAuth(req, res);
    if (!authCtx) return;

    await ensureActive3MinLobbies(Date.now());
    res.status(200).json({ success: true });
  } catch (err) {
    if (err instanceof HttpApiError) {
      res.status(err.status).json({ error: err.code, message: err.message });
      return;
    }
    console.error("ensureActiveGameLobbies failed:", err);
    res.status(500).json({
      error: "INTERNAL",
      message: "Could not sync active game lobbies right now.",
    });
  }
});

function maskArnIdForFeed(publicId, uid) {
  const clean = String(publicId || "").trim().toUpperCase();
  if (/^ARN[0-9]{6}$/.test(clean)) return `ARN***${clean.slice(-3)}`;
  const digits = String(uid || "").replace(/\D/g, "");
  return `ARN***${(digits + "850").slice(-3)}`;
}

exports.placeGameBet = onRequest({ region: "us-central1", invoker: "public" }, async (req, res) => {
  try {
    const authCtx = await handleHttpCorsAndAuth(req, res);
    if (!authCtx) return;
    const { uid } = authCtx;

    let body = req.body;
    if (typeof body === "string") {
      try {
        body = JSON.parse(body);
      } catch {
        throw new HttpApiError(400, "INVALID_ARGUMENT", "Invalid JSON payload.");
      }
    }
    if (!body || typeof body !== "object") {
      body = {};
    }

    const roundId = String(body.roundId || "").trim();
    let selection = String(body.selection || "").trim().toUpperCase();
    const stake = Number(body.stake);

    if (!roundId) {
      throw new HttpApiError(400, "INVALID_ARGUMENT", "Round ID is required.");
    }
    if (!selection) {
      throw new HttpApiError(400, "INVALID_ARGUMENT", "Select an option before placing your play.");
    }
    if (!Number.isFinite(stake) || stake <= 0) {
      throw new HttpApiError(400, "INVALID_ARGUMENT", "Enter a valid INR bet amount.");
    }

    let resultEntryId = "";
    let resultPayout = 0;
    let nextBalances = { depositBalance: 0, winningBalance: 0, bonusBalance: 0 };

    await db.runTransaction(async (tx) => {
      const userRef = db.collection("users").doc(uid);
      const roundRef = db.collection("game_rounds").doc(roundId);
      const payCfgRef = db.collection("app_config").doc("payments");
      const arenaCfgRef = db.collection("arena_config").doc("arena");

      const [uSnap, rSnap, payCfgSnap, arenaCfgSnap] = await Promise.all([
        tx.get(userRef),
        tx.get(roundRef),
        tx.get(payCfgRef),
        tx.get(arenaCfgRef),
      ]);

      if (!uSnap.exists) {
        throw new HttpApiError(404, "USER_NOT_FOUND", "User profile missing.");
      }
      const uData = uSnap.data() || {};
      if (uData.accountStatus === "BANNED" || uData.status === "banned" || uData.isBanned === true) {
        throw new HttpApiError(403, "ACCOUNT_SUSPENDED", "Account suspended. Contact Arenora Support.");
      }
      if (!rSnap.exists) {
        throw new HttpApiError(404, "ROUND_NOT_FOUND", "Round not found.");
      }
      const rData = rSnap.data() || {};
      if (rData.status !== "OPEN") {
        throw new HttpApiError(400, "ROUND_CLOSED", "Round closed. This round is no longer open.");
      }
      const endsAtMillis = Number(rData.endsAtMillis || 0);
      if (endsAtMillis > 0 && endsAtMillis - Date.now() <= 30000) {
        throw new HttpApiError(400, "ROUND_CLOSED", "Round closed for the final 30 seconds!");
      }

      const gameType = String(rData.gameType || "BIG_SMALL");
      const payCfg = payCfgSnap.exists ? payCfgSnap.data() || {} : {};
      const arenaCfg = arenaCfgSnap.exists ? arenaCfgSnap.data() || {} : {};
      const miniGames = arenaCfg.miniGames || {};

      if (gameType === "BIG_SMALL") {
        if (payCfg.bigSmallEnabled === false || miniGames.bigSmall?.enabled === false) {
          throw new HttpApiError(400, "GAME_PAUSED", "Big / Small 3-Min is currently paused by admin.");
        }
        if (!["BIG", "SMALL"].includes(selection) && !/^[0-9]$/.test(selection)) {
          throw new HttpApiError(400, "INVALID_SELECTION", "Invalid Big/Small selection.");
        }
      } else if (gameType === "COLOR_PREDICTION") {
        if (payCfg.colorPredictionEnabled === false || miniGames.colorWin?.enabled === false) {
          throw new HttpApiError(400, "GAME_PAUSED", "Color Win 3-Min is currently paused by admin.");
        }
        if (!["GREEN", "RED", "VIOLET"].includes(selection) && !/^[0-9]$/.test(selection)) {
          throw new HttpApiError(400, "INVALID_SELECTION", "Invalid Color Win selection.");
        }
      } else if (gameType === "NUMBER_DRAW") {
        if (payCfg.numberDrawEnabled === false || miniGames.galiDisawar?.enabled === false) {
          throw new HttpApiError(400, "GAME_PAUSED", "Gali / Disawar is currently paused by admin.");
        }
        const digits = selection.replace(/\D/g, "");
        if (digits.length < 1 || digits.length > 2) {
          throw new HttpApiError(400, "INVALID_SELECTION", "Enter a 2-digit jodi (00–99).");
        }
        selection = digits.padStart(2, "0");
      } else {
        throw new HttpApiError(400, "UNSUPPORTED_GAME", "Unsupported game type.");
      }

      const minStake = Number(rData.minStake || 10);
      const maxStake = Number(rData.maxStake || 10000);
      if (stake < minStake || stake > maxStake) {
        throw new HttpApiError(400, "INVALID_STAKE", `Amount must be between ₹${minStake} and ₹${maxStake}.`);
      }

      const dailyLimit = Number(payCfg.dailyBetLimit || 25000);
      const todayKey = getTodayIstDateKey();
      const prevDate = String(uData.dailyBetDate || "");
      const prevTotal = prevDate === todayKey ? Number(uData.dailyBetTotal || 0) : 0;
      if (prevTotal + stake > dailyLimit) {
        const remaining = Math.max(0, Math.floor(dailyLimit - prevTotal));
        throw new HttpApiError(
          400,
          "BET_LIMIT_EXCEEDED",
          `Bet limit exceeded: daily limit is ₹${dailyLimit}. Remaining today: ₹${remaining}.`
        );
      }

      let mult = Number(rData.payoutMultiplier || 1.95);
      if (gameType === "BIG_SMALL") {
        mult = /^[0-9]$/.test(selection) ? Number(rData.singleNumberMultiplier || 9.0) : 1.95;
      } else if (gameType === "COLOR_PREDICTION") {
        if (/^[0-9]$/.test(selection)) mult = Number(rData.singleNumberMultiplier || 9.0);
        else if (selection === "VIOLET") mult = 4.5;
        else mult = 2.0;
      }
      const potentialPayout = Math.round(stake * mult * 100) / 100;

      const dep = Number(uData.depositBalance || 0);
      const win = Number(uData.winningBalance || 0);
      const bon = Number(uData.bonusBalance || 0);

      const maxBonusUse = Math.min(bon, Math.floor(stake * 0.25));
      let rem = stake - maxBonusUse;
      const useDep = Math.min(dep, rem);
      rem -= useDep;
      const useWin = Math.min(win, rem);
      rem -= useWin;

      if (rem > 0.001) {
        throw new HttpApiError(
          400,
          "INSUFFICIENT_BALANCE",
          "Insufficient balance. Deposit INR via UPI/Crypto in Wallet."
        );
      }

      const nextDep = Math.max(0, Math.min(dep, Math.round((dep - useDep) * 100) / 100));
      const nextWin = Math.max(0, Math.min(win, Math.round((win - useWin) * 100) / 100));
      const nextBon = Math.max(0, Math.min(bon, Math.round((bon - maxBonusUse) * 100) / 100));
      nextBalances = { depositBalance: nextDep, winningBalance: nextWin, bonusBalance: nextBon };

      tx.update(userRef, {
        depositBalance: nextDep,
        winningBalance: nextWin,
        bonusBalance: nextBon,
        xp: Number(uData.xp || 0) + 10,
        matchesPlayed: Number(uData.matchesPlayed || 0) + 1,
        dailyBetDate: todayKey,
        dailyBetTotal: Math.round((prevTotal + stake) * 100) / 100,
        updatedAt: FieldValue.serverTimestamp(),
      });

      const entryRef = db.collection("game_entries").doc();
      resultEntryId = entryRef.id;
      resultPayout = potentialPayout;

      tx.set(entryRef, {
        userId: uid,
        roundId,
        gameType,
        market: String(rData.market || gameType),
        selection,
        stake,
        potentialPayout,
        status: "OPEN",
        payout: 0,
        createdAt: FieldValue.serverTimestamp(),
      });

      tx.set(db.collection("transactions").doc(), {
        userId: uid,
        type: "GAME_ENTRY",
        walletBucket: useDep > 0 ? "DEPOSIT" : useWin > 0 ? "WINNING" : "BONUS",
        amount: stake,
        tdsAmount: 0,
        netAmount: stake,
        referenceId: String(rData.periodCode || roundId).slice(0, 32),
        description: `${String(rData.title || gameType)}: Pick #${selection} (Potential ₹${Math.round(potentialPayout)})`.slice(0, 250),
        status: "COMPLETED",
        createdAt: FieldValue.serverTimestamp(),
      });

      tx.set(db.collection("public_activity").doc(), {
        maskedId: maskArnIdForFeed(uData.publicId, uid),
        actionText: `placed ₹${stake} on ${String(rData.title || gameType).replace(/@/g, "")} (${selection})`.slice(0, 120),
        amountInr: stake,
        category: "GAME",
        createdAt: FieldValue.serverTimestamp(),
      });
    });

    res.status(200).json({
      success: true,
      entryId: resultEntryId,
      roundId,
      selection,
      stake,
      potentialPayout: resultPayout,
      balances: nextBalances,
    });
  } catch (err) {
    if (err instanceof HttpApiError) {
      res.status(err.status).json({ error: err.code, message: err.message });
      return;
    }
    console.error("placeGameBet failed:", err);
    res.status(500).json({
      error: "INTERNAL",
      message: "Could not process bet right now. Please try again.",
    });
  }
});

// Admin-only user management (Block/Unblock, Password Reset, Balance Edit, Bonus Grant, Full User Delete)
exports.adminManageUser = onCall({ region: "us-central1", cors: true }, async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Authentication required.");
  }
  if (!(await verifyIsAdmin(request.auth))) {
    throw new HttpsError("permission-denied", "Only authorized admin can manage users.");
  }

  const { action, targetUserId, newPassword, depositBalance, winningBalance, bonusBalance, bonusAmount, reason } = request.data || {};
  const uid = String(targetUserId || "").trim();
  if (!uid) {
    throw new HttpsError("invalid-argument", "targetUserId is required.");
  }

  const userRef = db.collection("users").doc(uid);

  if (action === "BLOCK" || action === "UNBLOCK") {
    const ban = action === "BLOCK";
    await adminAuth.updateUser(uid, { disabled: ban }).catch(() => {});
    await userRef.update({
      accountStatus: ban ? "BANNED" : "ACTIVE",
      updatedAt: FieldValue.serverTimestamp(),
    });
    await db.collection("audit_logs").add({
      adminId: request.auth.uid,
      adminEmail: ADMIN_EMAIL,
      action: ban ? "USER_BLOCKED" : "USER_UNBLOCKED",
      targetUserId: uid,
      details: `${ban ? "Blocked" : "Unblocked"} user ${uid}`,
      createdAt: FieldValue.serverTimestamp(),
    });
    return { success: true };
  }

  if (action === "UPDATE_PASSWORD") {
    const pass = String(newPassword || "");
    if (pass.length < 8) {
      throw new HttpsError("invalid-argument", "New password must be at least 8 characters.");
    }
    await adminAuth.updateUser(uid, { password: pass });
    await db.collection("audit_logs").add({
      adminId: request.auth.uid,
      adminEmail: ADMIN_EMAIL,
      action: "USER_PASSWORD_CHANGED",
      targetUserId: uid,
      details: `Admin updated password for ${uid}`,
      createdAt: FieldValue.serverTimestamp(),
    });
    return { success: true };
  }

  if (action === "SET_BALANCES") {
    const dep = Math.max(0, Number(depositBalance || 0));
    const win = Math.max(0, Number(winningBalance || 0));
    const bon = Math.max(0, Number(bonusBalance || 0));
    await userRef.update({
      depositBalance: dep,
      winningBalance: win,
      bonusBalance: bon,
      updatedAt: FieldValue.serverTimestamp(),
    });
    await db.collection("transactions").add({
      userId: uid,
      type: "ADMIN_ADJUSTMENT",
      walletBucket: "DEPOSIT",
      amount: dep + win + bon,
      tdsAmount: 0,
      netAmount: dep + win + bon,
      referenceId: `BAL-${Date.now().toString().slice(-6)}`,
      description: reason || `Admin set balances (Dep ₹${dep}, Win ₹${win}, Bon ₹${bon})`,
      status: "COMPLETED",
      createdAt: FieldValue.serverTimestamp(),
    });
    await db.collection("audit_logs").add({
      adminId: request.auth.uid,
      adminEmail: ADMIN_EMAIL,
      action: "USER_BALANCES_SET",
      targetUserId: uid,
      details: `Set Dep=₹${dep}, Win=₹${win}, Bon=₹${bon} | ${reason || ""}`,
      createdAt: FieldValue.serverTimestamp(),
    });
    return { success: true };
  }

  if (action === "CREDIT_BONUS") {
    const amt = Number(bonusAmount || 0);
    if (!Number.isFinite(amt) || amt <= 0) {
      throw new HttpsError("invalid-argument", "Bonus amount must be positive.");
    }
    await db.runTransaction(async (tx) => {
      const snap = await tx.get(userRef);
      if (!snap.exists) throw new HttpsError("not-found", "User not found.");
      const curBonus = Number(snap.data().bonusBalance || 0);
      tx.update(userRef, {
        bonusBalance: curBonus + amt,
        updatedAt: FieldValue.serverTimestamp(),
      });
      tx.set(db.collection("transactions").doc(), {
        userId: uid,
        type: "ADMIN_BONUS",
        walletBucket: "BONUS",
        amount: amt,
        tdsAmount: 0,
        netAmount: amt,
        referenceId: `BON-${Date.now().toString().slice(-6)}`,
        description: reason || "Special Admin Bonus Cash",
        status: "COMPLETED",
        createdAt: FieldValue.serverTimestamp(),
      });
      tx.set(db.collection("audit_logs").doc(), {
        adminId: request.auth.uid,
        adminEmail: ADMIN_EMAIL,
        action: "ADMIN_BONUS_CREDITED",
        targetUserId: uid,
        details: `Credited ₹${amt} bonus | ${reason || "Admin bonus"}`,
        createdAt: FieldValue.serverTimestamp(),
      });
    });
    return { success: true };
  }

  if (action === "DELETE_USER") {
    const snap = await userRef.get();
    const uData = snap.exists ? snap.data() : {};
    if (uData.email && uData.email.toLowerCase() === ADMIN_EMAIL) {
      throw new HttpsError("failed-precondition", "Cannot delete primary admin account.");
    }
    if (uData.phone) {
      const cleanPhone = String(uData.phone).replace(/\D/g, "").slice(-10);
      if (/^[6-9][0-9]{9}$/.test(cleanPhone)) {
        await db.collection("phone_index").doc(cleanPhone).delete().catch(() => {});
      }
    }
    if (uData.referralCode) {
      await db.collection("referral_codes").doc(uData.referralCode).delete().catch(() => {});
    }
    await userRef.delete().catch(() => {});
    await adminAuth.deleteUser(uid).catch(() => {});
    await db.collection("audit_logs").add({
      adminId: request.auth.uid,
      adminEmail: ADMIN_EMAIL,
      action: "USER_DELETED",
      targetUserId: uid,
      details: `Deleted user ${uData.email || uid}`,
      createdAt: FieldValue.serverTimestamp(),
    });
    return { success: true };
  }

  throw new HttpsError("invalid-argument", "Unsupported action.");
});
