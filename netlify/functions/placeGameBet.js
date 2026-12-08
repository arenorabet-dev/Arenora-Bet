const {
  FieldValue,
  HttpApiError,
  handlePreflightAndAuth,
  handleError,
  json,
} = require("./_firebase");
const {
  roundInr,
  isUserBanned,
  maskArnId,
  getTodayIstDateKey,
  deductRealInrBuckets,
} = require("./_helpers");

exports.handler = async (event) => {
  try {
    const authCtx = await handlePreflightAndAuth(event);
    if (authCtx.earlyResponse) return authCtx.earlyResponse;

    const { db, uid, body } = authCtx;
    const roundId = String(body.roundId || "").trim();
    let selection = String(body.selection || "")
      .trim()
      .toUpperCase();
    const stake = roundInr(Number(body.stake));
    const rawIdemKey = String(body.idempotencyKey || "").trim();
    const idempotencyKey = /^[a-zA-Z0-9_-]{8,100}$/.test(rawIdemKey) ? rawIdemKey : "";

    if (!roundId) {
      throw new HttpApiError(400, "INVALID_ARGUMENT", "Round ID is required.");
    }
    if (!selection) {
      throw new HttpApiError(
        400,
        "INVALID_ARGUMENT",
        "Select an option before placing your play."
      );
    }
    if (!Number.isFinite(stake) || stake <= 0) {
      throw new HttpApiError(400, "INVALID_ARGUMENT", "Enter a valid INR bet amount.");
    }

    let resultPayload = null;

    await db.runTransaction(async (tx) => {
      const idemRef = idempotencyKey
        ? db.collection("bet_idempotency").doc(`${uid}_${idempotencyKey}`)
        : null;
      const userRef = db.collection("users").doc(uid);
      const roundRef = db.collection("game_rounds").doc(roundId);
      const payCfgRef = db.collection("app_config").doc("payments");
      const arenaCfgRef = db.collection("arena_config").doc("arena");

      if (idemRef) {
        const idemSnap = await tx.get(idemRef);
        if (idemSnap.exists) {
          const cached = idemSnap.data() || {};
          resultPayload = {
            success: true,
            entryId: String(cached.entryId || ""),
            roundId: String(cached.roundId || roundId),
            selection: String(cached.selection || selection),
            stake: Number(cached.stake || stake),
            potentialPayout: Number(cached.potentialPayout || 0),
            balances: cached.balances || null,
            idempotentReplay: true,
          };
          return;
        }
      }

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
      if (isUserBanned(uData)) {
        throw new HttpApiError(
          403,
          "ACCOUNT_SUSPENDED",
          "Account suspended. Contact Arenora Support."
        );
      }

      if (!rSnap.exists) {
        throw new HttpApiError(404, "ROUND_NOT_FOUND", "Round not found.");
      }
      const rData = rSnap.data() || {};
      if (rData.status !== "OPEN") {
        throw new HttpApiError(
          400,
          "ROUND_CLOSED",
          "Round closed. This round is no longer open."
        );
      }
      const endsAtMillis = Number(rData.endsAtMillis || 0);
      if (endsAtMillis > 0 && endsAtMillis - Date.now() <= 30000) {
        throw new HttpApiError(
          400,
          "ROUND_CLOSED",
          "Round closed for the final 30 seconds!"
        );
      }

      const gameType = String(rData.gameType || "BIG_SMALL");
      const payCfg = payCfgSnap.exists ? payCfgSnap.data() || {} : {};
      const arenaCfg = arenaCfgSnap.exists ? arenaCfgSnap.data() || {} : {};
      const miniGames = arenaCfg.miniGames || {};

      if (gameType === "BIG_SMALL") {
        if (payCfg.bigSmallEnabled === false || miniGames.bigSmall?.enabled === false) {
          throw new HttpApiError(
            400,
            "GAME_PAUSED",
            "Big / Small 3-Min is currently paused by admin."
          );
        }
        if (!["BIG", "SMALL"].includes(selection) && !/^[0-9]$/.test(selection)) {
          throw new HttpApiError(400, "INVALID_SELECTION", "Invalid Big/Small selection.");
        }
      } else if (gameType === "COLOR_PREDICTION") {
        if (
          payCfg.colorPredictionEnabled === false ||
          miniGames.colorWin?.enabled === false
        ) {
          throw new HttpApiError(
            400,
            "GAME_PAUSED",
            "Color Win 3-Min is currently paused by admin."
          );
        }
        if (
          !["GREEN", "RED", "VIOLET"].includes(selection) &&
          !/^[0-9]$/.test(selection)
        ) {
          throw new HttpApiError(400, "INVALID_SELECTION", "Invalid Color Win selection.");
        }
      } else if (gameType === "NUMBER_DRAW") {
        if (
          payCfg.numberDrawEnabled === false ||
          miniGames.galiDisawar?.enabled === false
        ) {
          throw new HttpApiError(
            400,
            "GAME_PAUSED",
            "Gali / Disawar is currently paused by admin."
          );
        }
        const digits = selection.replace(/\D/g, "");
        if (digits.length < 1 || digits.length > 2) {
          throw new HttpApiError(
            400,
            "INVALID_SELECTION",
            "Enter a 2-digit jodi (00–99)."
          );
        }
        selection = digits.padStart(2, "0");
      } else {
        throw new HttpApiError(400, "UNSUPPORTED_GAME", "Unsupported game type.");
      }

      const minStake = Number(rData.minStake || 10);
      const maxStake = Number(rData.maxStake || 10000);
      if (stake < minStake || stake > maxStake) {
        throw new HttpApiError(
          400,
          "INVALID_STAKE",
          `Amount must be between ₹${minStake} and ₹${maxStake}.`
        );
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
        mult = /^[0-9]$/.test(selection)
          ? Number(rData.singleNumberMultiplier || 9.0)
          : 1.95;
      } else if (gameType === "COLOR_PREDICTION") {
        if (/^[0-9]$/.test(selection)) {
          mult = Number(rData.singleNumberMultiplier || 9.0);
        } else if (selection === "VIOLET") {
          mult = 4.5;
        } else {
          mult = 2.0;
        }
      }
      const potentialPayout = roundInr(stake * mult);

      const deducted = deductRealInrBuckets(uData, stake);
      if (!deducted) {
        throw new HttpApiError(
          400,
          "INSUFFICIENT_BALANCE",
          "Insufficient balance. Deposit INR via UPI/Crypto in Wallet."
        );
      }

      const nextBalances = {
        depositBalance: deducted.nextDeposit,
        winningBalance: deducted.nextWinning,
        bonusBalance: deducted.nextBonus,
      };

      tx.update(userRef, {
        depositBalance: deducted.nextDeposit,
        winningBalance: deducted.nextWinning,
        bonusBalance: deducted.nextBonus,
        xp: Number(uData.xp || 0) + 10,
        matchesPlayed: Number(uData.matchesPlayed || 0) + 1,
        dailyBetDate: todayKey,
        dailyBetTotal: roundInr(prevTotal + stake),
        updatedAt: FieldValue.serverTimestamp(),
      });

      tx.update(roundRef, {
        totalStake: FieldValue.increment(stake),
        entryCount: FieldValue.increment(1),
        updatedAt: FieldValue.serverTimestamp(),
      });

      const entryRef = db.collection("game_entries").doc();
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
        walletBucket: deducted.primaryBucket,
        amount: stake,
        tdsAmount: 0,
        netAmount: stake,
        referenceId: String(rData.periodCode || roundId).slice(0, 32),
        description: `${String(rData.title || gameType)}: Pick #${selection} (Potential ₹${Math.round(
          potentialPayout
        )})`.slice(0, 250),
        status: "COMPLETED",
        createdAt: FieldValue.serverTimestamp(),
      });

      tx.set(db.collection("public_activity").doc(), {
        maskedId: maskArnId(uData.publicId, uid),
        actionText: `placed ₹${stake} on ${String(rData.title || gameType).replace(
          /@/g,
          ""
        )} (${selection})`.slice(0, 120),
        amountInr: stake,
        category: "GAME",
        createdAt: FieldValue.serverTimestamp(),
      });

      if (idemRef) {
        tx.set(idemRef, {
          userId: uid,
          entryId: entryRef.id,
          roundId,
          selection,
          stake,
          potentialPayout,
          balances: nextBalances,
          createdAt: FieldValue.serverTimestamp(),
        });
      }

      resultPayload = {
        success: true,
        entryId: entryRef.id,
        roundId,
        selection,
        stake,
        potentialPayout,
        balances: nextBalances,
      };
    });

    return json(200, resultPayload, event);
  } catch (err) {
    return handleError(err, event, "placeGameBet");
  }
};
