const crypto = require("node:crypto");
const { FieldValue, HttpApiError } = require("./_firebase");

const IST_OFFSET_MS = 19800000;
const ROUND_3M_MS = 180000;
const MONTHS_SHORT = [
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MAY",
  "JUN",
  "JUL",
  "AUG",
  "SEP",
  "OCT",
  "NOV",
  "DEC",
];

function roundInr(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function isUserBanned(userData) {
  if (!userData) return false;
  return (
    userData.accountStatus === "BANNED" ||
    userData.status === "banned" ||
    userData.isBanned === true
  );
}

function maskArnId(publicId, uid) {
  const clean = String(publicId || "")
    .trim()
    .toUpperCase();
  if (/^ARN[0-9]{6}$/.test(clean)) return `ARN***${clean.slice(-3)}`;
  const digits = String(uid || "").replace(/\D/g, "");
  return `ARN***${(digits + "850").slice(-3)}`;
}

function getTodayIstDateKey(nowMs = Date.now()) {
  const ist = new Date(nowMs + IST_OFFSET_MS);
  const y = ist.getUTCFullYear();
  const m = String(ist.getUTCMonth() + 1).padStart(2, "0");
  const d = String(ist.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getCurrentWeekKey(nowMs = Date.now()) {
  const src = new Date(nowMs);
  const d = new Date(
    Date.UTC(src.getUTCFullYear(), src.getUTCMonth(), src.getUTCDate())
  );
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

function getUserLevel(xp = 0) {
  const safeXp = Math.max(0, Math.floor(Number(xp) || 0));
  return Math.floor(safeXp / 250) + 1;
}

function getCurrentIst3MinSlot(nowMs = Date.now()) {
  const istNow = new Date(nowMs + IST_OFFSET_MS);
  const year = istNow.getUTCFullYear();
  const month = String(istNow.getUTCMonth() + 1).padStart(2, "0");
  const day = String(istNow.getUTCDate()).padStart(2, "0");
  const dayKey = `${year}${month}${day}`;
  const shortDay = `${day}${MONTHS_SHORT[istNow.getUTCMonth()]}`;

  const istMidnightUtcMs =
    Date.UTC(year, istNow.getUTCMonth(), istNow.getUTCDate()) - IST_OFFSET_MS;
  const elapsedMs = Math.max(0, nowMs - istMidnightUtcMs);
  const slotIndex = Math.floor(elapsedMs / ROUND_3M_MS) + 1;
  const endsAtMillis = istMidnightUtcMs + slotIndex * ROUND_3M_MS;

  return { dayKey, shortDay, slotIndex, endsAtMillis };
}

function buildLobbySpecs(nowMs = Date.now()) {
  const { dayKey, shortDay, slotIndex, endsAtMillis } = getCurrentIst3MinSlot(nowMs);
  const slotPadded = String(slotIndex).padStart(4, "0");
  return {
    slotKey: `${dayKey}_${slotIndex}`,
    specs: [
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
    ],
  };
}

async function ensureActive3MinLobbiesCore(db, nowMs = Date.now()) {
  const { slotKey, specs } = buildLobbySpecs(nowMs);
  const lockRef = db.collection("locks").doc("lobby_sync");

  const acquired = await db.runTransaction(async (tx) => {
    const lockSnap = await tx.get(lockRef);
    if (lockSnap.exists) {
      const lastSlotKey = String(lockSnap.get("lastSlotKey") || "");
      const updatedAtMs = Number(lockSnap.get("updatedAtMs") || 0);
      if (lastSlotKey === slotKey && nowMs - updatedAtMs < 60000) {
        return false;
      }
      if (nowMs - updatedAtMs < 6000) {
        return false;
      }
    }
    tx.set(lockRef, { lastSlotKey: slotKey, updatedAtMs: nowMs }, { merge: true });
    return true;
  });

  if (!acquired) {
    return { slotKey, createdIds: [], cached: true };
  }

  const createdIds = [];
  await Promise.all(
    specs.map(async (s) => {
      const ref = db.collection("game_rounds").doc(s.docId);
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
        totalStake: 0,
        entryCount: 0,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      };
      if (s.endsAtMillis > 0) payload.endsAtMillis = s.endsAtMillis;
      try {
        await ref.create(payload);
        createdIds.push(s.docId);
      } catch {
        // Already exists
      }
    })
  );

  return { slotKey, createdIds, cached: false };
}

function evaluateGameHit(gameType, selection, cleanOutcome, sizeMatch, colorMatches) {
  const sel = String(selection || "")
    .trim()
    .toUpperCase();
  if (gameType === "BIG_SMALL") {
    return sel === cleanOutcome || (sizeMatch !== "" && sel === sizeMatch);
  }
  if (gameType === "COLOR_PREDICTION") {
    return sel === cleanOutcome || colorMatches.includes(sel);
  }
  return sel.padStart(2, "0") === cleanOutcome;
}

function pickRandomOutcome(gameType) {
  if (gameType === "NUMBER_DRAW") {
    return String(crypto.randomInt(0, 100)).padStart(2, "0");
  }
  return String(crypto.randomInt(0, 10));
}

async function settleRoundCore(
  db,
  roundId,
  { autoLeastPayout = false, winningOutcome = "", randomFair = false, actorUid = "AUTO_SYSTEM", actorEmail = "system@arenora" }
) {
  const roundRef = db.collection("game_rounds").doc(roundId);
  const entriesSnap = await db
    .collection("game_entries")
    .where("roundId", "==", roundId)
    .get();

  let chosenOutcomeResult = "";
  let alreadySettled = false;

  await db.runTransaction(async (tx) => {
    const roundSnap = await tx.get(roundRef);
    if (!roundSnap.exists) {
      throw new HttpApiError(404, "ROUND_NOT_FOUND", "Round not found.");
    }
    const roundData = roundSnap.data() || {};
    if (roundData.status === "SETTLED") {
      chosenOutcomeResult = String(roundData.winningOutcome || "");
      alreadySettled = true;
      return;
    }

    const gameType = String(roundData.gameType || "BIG_SMALL");
    const openDocs = entriesSnap.docs.filter((d) => d.get("status") === "OPEN");

    let rawOutcome = String(winningOutcome || "")
      .trim()
      .toUpperCase();

    if (!rawOutcome && roundData.settlementMode === "MANUAL" && roundData.winningOutcome) {
      rawOutcome = String(roundData.winningOutcome).trim().toUpperCase();
    }

    if (!rawOutcome && (randomFair || roundData.settlementMode === "RANDOM")) {
      rawOutcome = pickRandomOutcome(gameType);
    } else if (autoLeastPayout || !rawOutcome) {
      const candidates =
        gameType === "BIG_SMALL" || gameType === "COLOR_PREDICTION"
          ? Array.from({ length: 10 }, (_, i) => String(i))
          : Array.from({ length: 100 }, (_, i) => String(i).padStart(2, "0"));

      let minLiability = Infinity;
      let tied = [];
      for (const cand of candidates) {
        const candNum = gameType === "NUMBER_DRAW" ? -1 : parseInt(cand, 10);
        const candSize =
          gameType === "BIG_SMALL" ? (candNum >= 5 ? "BIG" : "SMALL") : "";
        const candColors = [];
        if (gameType === "COLOR_PREDICTION") {
          candColors.push(candNum % 2 === 1 ? "GREEN" : "RED");
          if (candNum === 0 || candNum === 5) candColors.push("VIOLET");
        }
        let totalPay = 0;
        for (const docSnap of openDocs) {
          const hit = evaluateGameHit(
            gameType,
            docSnap.get("selection"),
            cand,
            candSize,
            candColors
          );
          if (hit) totalPay += Number(docSnap.get("potentialPayout") || 0);
        }
        if (totalPay < minLiability - 0.001) {
          minLiability = totalPay;
          tied = [cand];
        } else if (Math.abs(totalPay - minLiability) <= 0.001) {
          tied.push(cand);
        }
      }
      rawOutcome = tied[crypto.randomInt(0, tied.length)];
    }

    let cleanOutcome = rawOutcome;
    let sizeMatch = "";
    let colorMatches = [];

    if (gameType === "BIG_SMALL") {
      if (/^[0-9]$/.test(rawOutcome)) {
        sizeMatch = parseInt(rawOutcome, 10) >= 5 ? "BIG" : "SMALL";
      } else if (rawOutcome === "BIG" || rawOutcome === "SMALL") {
        sizeMatch = rawOutcome;
      } else {
        throw new HttpApiError(
          400,
          "INVALID_ARGUMENT",
          "For Big/Small, enter a digit (0-9), BIG, or SMALL."
        );
      }
    } else if (gameType === "COLOR_PREDICTION") {
      if (/^[0-9]$/.test(rawOutcome)) {
        const d = parseInt(rawOutcome, 10);
        colorMatches = [d % 2 === 1 ? "GREEN" : "RED"];
        if (d === 0 || d === 5) colorMatches.push("VIOLET");
      } else if (["GREEN", "RED", "VIOLET"].includes(rawOutcome)) {
        colorMatches = [rawOutcome];
      } else {
        throw new HttpApiError(
          400,
          "INVALID_ARGUMENT",
          "For Color Prediction, enter a digit (0-9), GREEN, RED, or VIOLET."
        );
      }
    } else {
      const digits = rawOutcome.replace(/\D/g, "");
      if (digits.length < 1 || digits.length > 2) {
        throw new HttpApiError(
          400,
          "INVALID_ARGUMENT",
          "For Gali/Disawar, enter a 2-digit number (00-99)."
        );
      }
      cleanOutcome = digits.padStart(2, "0");
    }
    chosenOutcomeResult = cleanOutcome;

    const winners = [];
    const losers = [];
    for (const d of openDocs) {
      if (
        evaluateGameHit(gameType, d.get("selection"), cleanOutcome, sizeMatch, colorMatches)
      ) {
        winners.push(d);
      } else {
        losers.push(d);
      }
    }

    const payoutByUser = new Map();
    for (const d of winners) {
      const uid = String(d.get("userId") || "");
      const pot = Number(d.get("potentialPayout") || 0);
      if (uid && pot > 0) {
        payoutByUser.set(uid, roundInr((payoutByUser.get(uid) || 0) + pot));
      }
    }

    const userSnaps = new Map();
    for (const uid of payoutByUser.keys()) {
      userSnaps.set(uid, await tx.get(db.collection("users").doc(uid)));
    }

    const finalMode = autoLeastPayout
      ? "AUTO"
      : String(roundData.settlementMode || "MANUAL");

    tx.update(roundRef, {
      status: "SETTLED",
      settlementMode: finalMode,
      winningOutcome: cleanOutcome,
      updatedAt: FieldValue.serverTimestamp(),
    });

    for (const d of winners) {
      tx.update(d.ref, {
        status: "WON",
        payout: Number(d.get("potentialPayout") || 0),
      });
    }
    for (const d of losers) {
      tx.update(d.ref, { status: "LOST", payout: 0 });
    }

    const currentWeek = getCurrentWeekKey();
    for (const [uid, winAmt] of payoutByUser.entries()) {
      const uSnap = userSnaps.get(uid);
      if (!uSnap || !uSnap.exists) continue;

      const uData = uSnap.data() || {};
      const curWin = Number(uData.winningBalance || 0);
      const nextTotalWon = roundInr(Number(uData.coinsWon || 0) + winAmt);
      const nextMatchesWon = Number(uData.matchesWon || 0) + 1;
      const prevWk = String(uData.weekKey || "");
      const prevWkWin = prevWk === currentWeek ? Number(uData.weeklyWinnings || 0) : 0;
      const nextWkWin = roundInr(prevWkWin + winAmt);
      const nextXp = Number(uData.xp || 0) + 20;

      tx.update(uSnap.ref, {
        winningBalance: roundInr(curWin + winAmt),
        coinsWon: nextTotalWon,
        matchesWon: nextMatchesWon,
        weeklyWinnings: nextWkWin,
        weekKey: currentWeek,
        xp: nextXp,
        updatedAt: FieldValue.serverTimestamp(),
      });

      const pid = String(uData.publicId || "");
      const lbPatch = {
        userId: uid,
        name: String(uData.name || "Player"),
        avatarUrl: String(uData.avatarUrl || ""),
        ign: String(uData.ffIgn || ""),
        ffUid: String(uData.ffUid || ""),
        xp: nextXp,
        level: getUserLevel(nextXp),
        matchesPlayed: Number(uData.matchesPlayed || 0),
        matchesWon: nextMatchesWon,
        totalKills: Number(uData.totalKills || 0),
        coinsWon: nextTotalWon,
        weeklyWinnings: nextWkWin,
        weeklyKills: prevWk === currentWeek ? Number(uData.weeklyKills || 0) : 0,
        weekKey: currentWeek,
        updatedAt: FieldValue.serverTimestamp(),
      };
      if (/^ARN[0-9]{6}$/.test(pid)) lbPatch.publicId = pid;
      tx.set(db.collection("leaderboard").doc(uid), lbPatch, { merge: true });

      tx.set(db.collection("transactions").doc(), {
        userId: uid,
        type: "GAME_WIN",
        walletBucket: "WINNING",
        amount: winAmt,
        tdsAmount: 0,
        netAmount: winAmt,
        referenceId: roundId.slice(0, 24),
        description: `Won ${gameType} (#${cleanOutcome})`,
        status: "COMPLETED",
        createdAt: FieldValue.serverTimestamp(),
      });

      tx.set(db.collection("notifications").doc(), {
        userId: uid,
        title: `You Won ${gameType.replace(/_/g, " ")}!`,
        body: `Outcome #${cleanOutcome} hit! ₹${Math.round(winAmt)} added to your Winning Balance.`,
        type: "GAME_WIN",
        read: false,
        createdAt: FieldValue.serverTimestamp(),
      });

      tx.set(db.collection("public_activity").doc(), {
        maskedId: maskArnId(pid, uid),
        actionText: `won ₹${Math.round(winAmt)} in ${gameType.replace(/_/g, " ")} (#${cleanOutcome})`.slice(0, 120),
        amountInr: winAmt,
        category: "WIN",
        createdAt: FieldValue.serverTimestamp(),
      });
    }

    tx.set(db.collection("audit_logs").doc(), {
      adminId: actorUid || "AUTO_SYSTEM",
      adminEmail: actorEmail || "system@arenora",
      action: autoLeastPayout ? "GAME_ROUND_AUTO_SETTLED" : "GAME_ROUND_SETTLED",
      targetUserId: "SYSTEM",
      details: `Settled ${roundId} (${autoLeastPayout ? "AUTO Least-Payout" : "MANUAL"}) -> ${cleanOutcome}`.slice(0, 500),
      createdAt: FieldValue.serverTimestamp(),
    });
  });

  return { winningOutcome: chosenOutcomeResult, alreadySettled };
}

async function settleExpiredRoundsCore(db, nowMs = Date.now(), actor = {}) {
  const lockRef = db.collection("locks").doc("round_settle");
  const acquired = await db.runTransaction(async (tx) => {
    const snap = await tx.get(lockRef);
    const expiresAtMs = snap.exists ? Number(snap.get("expiresAtMs") || 0) : 0;
    if (expiresAtMs > nowMs) {
      return false;
    }
    tx.set(lockRef, {
      expiresAtMs: nowMs + 15000,
      lockedBy: actor.uid || "AUTO_SYSTEM",
      updatedAtMs: nowMs,
    });
    return true;
  });

  if (!acquired) {
    await ensureActive3MinLobbiesCore(db, nowMs);
    return { settledIds: [], skippedByLease: true };
  }

  const settledIds = [];
  try {
    const openSnap = await db
      .collection("game_rounds")
      .where("status", "==", "OPEN")
      .limit(20)
      .get();

    for (const docSnap of openSnap.docs) {
      const endsAt = Number(docSnap.get("endsAtMillis") || 0);
      if (endsAt > 0 && endsAt <= nowMs) {
        const mode = String(docSnap.get("settlementMode") || "AUTO");
        const presetOutcome = String(docSnap.get("winningOutcome") || "").trim();
        const useManual = mode === "MANUAL" && presetOutcome.length > 0;
        const useRandom = mode === "RANDOM";
        await settleRoundCore(db, docSnap.id, {
          autoLeastPayout: !useManual && !useRandom,
          randomFair: useRandom,
          winningOutcome: useManual ? presetOutcome : "",
          actorUid: actor.uid || "AUTO_SYSTEM",
          actorEmail: actor.email || "auto-least-payout@arenora",
        }).catch(() => {});
        settledIds.push(docSnap.id);
      }
    }

    await ensureActive3MinLobbiesCore(db, nowMs);
  } finally {
    await lockRef.set({ expiresAtMs: 0, updatedAtMs: Date.now() }, { merge: true }).catch(() => {});
  }

  return { settledIds, skippedByLease: false };
}

function deductRealInrBuckets(userData, totalAmount) {
  const dep = Number(userData.depositBalance || 0);
  const win = Number(userData.winningBalance || 0);
  const bon = Number(userData.bonusBalance || 0);

  const maxBonusUse = Math.min(bon, Math.floor(totalAmount * 0.25));
  let rem = totalAmount - maxBonusUse;
  const useDep = Math.min(dep, rem);
  rem -= useDep;
  const useWin = Math.min(win, rem);
  rem -= useWin;

  if (rem > 0.001) {
    return null;
  }

  return {
    useBonus: roundInr(maxBonusUse),
    useDeposit: roundInr(useDep),
    useWinning: roundInr(useWin),
    nextDeposit: Math.max(0, Math.min(dep, roundInr(dep - useDep))),
    nextWinning: Math.max(0, Math.min(win, roundInr(win - useWin))),
    nextBonus: Math.max(0, Math.min(bon, roundInr(bon - maxBonusUse))),
    primaryBucket: useDep > 0 ? "DEPOSIT" : useWin > 0 ? "WINNING" : "BONUS",
  };
}

module.exports = {
  IST_OFFSET_MS,
  ROUND_3M_MS,
  roundInr,
  isUserBanned,
  maskArnId,
  getTodayIstDateKey,
  getCurrentWeekKey,
  getUserLevel,
  getCurrentIst3MinSlot,
  buildLobbySpecs,
  ensureActive3MinLobbiesCore,
  evaluateGameHit,
  settleRoundCore,
  settleExpiredRoundsCore,
  deductRealInrBuckets,
};
