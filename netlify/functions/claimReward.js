const {
  FieldValue,
  HttpApiError,
  handlePreflightAndAuth,
  handleError,
  json,
} = require("./_firebase");
const { roundInr, isUserBanned, getUserLevel } = require("./_helpers");

exports.handler = async (event) => {
  try {
    const authCtx = await handlePreflightAndAuth(event);
    if (authCtx.earlyResponse) return authCtx.earlyResponse;

    const { db, uid, body } = authCtx;
    const mode = String(body.mode || "DAILY")
      .trim()
      .toUpperCase();

    if (mode === "PROMO") {
      const clean = String(body.code || "")
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9_-]/g, "");
      if (clean.length < 2) {
        throw new HttpApiError(400, "INVALID_ARGUMENT", "Enter a valid promo code.");
      }

      let credited = 0;

      await db.runTransaction(async (tx) => {
        const promoRef = db.collection("promo_codes").doc(clean);
        const claimDocRef = db.collection("promo_claims").doc(`${clean}_${uid}`);
        const rewardRef = db.collection("reward_claims").doc(uid);
        const userRef = db.collection("users").doc(uid);

        const [pSnap, cSnap, rSnap, uSnap] = await Promise.all([
          tx.get(promoRef),
          tx.get(claimDocRef),
          tx.get(rewardRef),
          tx.get(userRef),
        ]);

        if (!pSnap.exists) {
          throw new HttpApiError(404, "NOT_FOUND", "Promo code not found.");
        }
        if (cSnap.exists) {
          throw new HttpApiError(
            400,
            "ALREADY_CLAIMED",
            "You have already redeemed this promo code."
          );
        }
        if (!uSnap.exists) {
          throw new HttpApiError(404, "USER_NOT_FOUND", "User profile missing.");
        }
        const uData = uSnap.data() || {};
        if (isUserBanned(uData)) {
          throw new HttpApiError(
            403,
            "ACCOUNT_SUSPENDED",
            "Account is blocked. Contact Arenora Support."
          );
        }

        const p = pSnap.data() || {};
        if (!p.active) {
          throw new HttpApiError(
            400,
            "PROMO_PAUSED",
            "This promo code is currently paused."
          );
        }
        if (Number(p.usedCount || 0) >= Number(p.maxUses || 0)) {
          throw new HttpApiError(
            400,
            "PROMO_EXHAUSTED",
            "This promo code has reached its redemption limit."
          );
        }

        const maxBonus = Number(p.maxBonus || 0);
        const raw =
          maxBonus > 0
            ? Math.min(Number(p.bonusValue || 0), maxBonus)
            : Number(p.bonusValue || 0);
        credited = Math.min(1000, Math.max(10, Math.round(raw)));

        const curBon = Number(uData.bonusBalance || 0);
        const curXp = Number(uData.xp || 0) + 15;
        const curWon = roundInr(Number(uData.coinsWon || 0) + credited);
        const streak = rSnap.exists
          ? Math.max(1, Number(rSnap.get("streak") || 1))
          : 1;

        tx.set(claimDocRef, {
          userId: uid,
          code: clean,
          bonusCoins: credited,
          claimedAt: FieldValue.serverTimestamp(),
        });

        tx.set(
          rewardRef,
          {
            userId: uid,
            lastClaimType: "PROMO",
            lastCoins: credited,
            lastClaimedAt: FieldValue.serverTimestamp(),
            lastPromoCode: clean,
            streak,
          },
          { merge: true }
        );

        tx.update(promoRef, { usedCount: Number(p.usedCount || 0) + 1 });

        tx.update(userRef, {
          bonusBalance: roundInr(curBon + credited),
          xp: curXp,
          coinsWon: curWon,
          updatedAt: FieldValue.serverTimestamp(),
        });

        tx.set(db.collection("transactions").doc(), {
          userId: uid,
          type: "PROMO_BONUS",
          walletBucket: "BONUS",
          amount: credited,
          tdsAmount: 0,
          netAmount: credited,
          referenceId: clean,
          description: `Promo Code ${clean} Redeemed (+₹${credited} Bonus)`,
          status: "COMPLETED",
          createdAt: FieldValue.serverTimestamp(),
        });
      });

      return json(
        200,
        { success: true, mode: "PROMO", code: clean, bonusCoins: credited },
        event
      );
    }

    // Default: DAILY check-in reward
    let nextStreak = 1;
    let rewardInr = 25;

    await db.runTransaction(async (tx) => {
      const userRef = db.collection("users").doc(uid);
      const claimRef = db.collection("reward_claims").doc(uid);
      const arenaRef = db.collection("arena_config").doc("arena");

      const [uSnap, cSnap, arenaSnap] = await Promise.all([
        tx.get(userRef),
        tx.get(claimRef),
        tx.get(arenaRef),
      ]);

      if (!uSnap.exists) {
        throw new HttpApiError(404, "USER_NOT_FOUND", "User profile missing.");
      }
      const uData = uSnap.data() || {};
      if (isUserBanned(uData)) {
        throw new HttpApiError(
          403,
          "ACCOUNT_SUSPENDED",
          "Account is blocked. Contact Arenora Support."
        );
      }

      const cfgDaily = arenaSnap.exists
        ? Number(arenaSnap.get("dailyRewardCoins") || body.coins || 25)
        : Number(body.coins || 25);
      rewardInr = Math.min(250, Math.max(10, Math.round(cfgDaily)));

      if (cSnap.exists) {
        const lastDaily = cSnap.get("lastDailyAt");
        if (lastDaily && typeof lastDaily.toMillis === "function") {
          const elapsedMs = Date.now() - lastDaily.toMillis();
          const waitMs = 20 * 60 * 60 * 1000;
          if (elapsedMs < waitMs) {
            const hrsLeft = Math.ceil((waitMs - elapsedMs) / (60 * 60 * 1000));
            throw new HttpApiError(
              400,
              "COOLDOWN_ACTIVE",
              `Daily bonus already claimed. Come back in ~${hrsLeft}h!`
            );
          }
        }
        nextStreak = Number(cSnap.get("streak") || 0) + 1;
      }

      const curBon = Number(uData.bonusBalance || 0);
      const curXp = Number(uData.xp || 0) + 25;
      const curWon = roundInr(Number(uData.coinsWon || 0) + rewardInr);
      const lvl = getUserLevel(curXp);

      tx.set(
        claimRef,
        {
          userId: uid,
          lastClaimType: "DAILY",
          lastCoins: rewardInr,
          lastClaimedAt: FieldValue.serverTimestamp(),
          lastDailyAt: FieldValue.serverTimestamp(),
          streak: nextStreak,
        },
        { merge: true }
      );

      tx.update(userRef, {
        bonusBalance: roundInr(curBon + rewardInr),
        xp: curXp,
        coinsWon: curWon,
        updatedAt: FieldValue.serverTimestamp(),
      });

      tx.set(db.collection("transactions").doc(), {
        userId: uid,
        type: "DAILY_REWARD",
        walletBucket: "BONUS",
        amount: rewardInr,
        tdsAmount: 0,
        netAmount: rewardInr,
        referenceId: `DAILY-S${nextStreak}`,
        description: `Daily Bonus Claim (Streak #${nextStreak})`,
        status: "COMPLETED",
        createdAt: FieldValue.serverTimestamp(),
      });

      const boardPatch = {
        userId: uid,
        name: String(uData.name || "Player"),
        avatarUrl: String(uData.avatarUrl || ""),
        ign: String(uData.ffIgn || ""),
        ffUid: String(uData.ffUid || ""),
        xp: curXp,
        level: lvl,
        matchesPlayed: Number(uData.matchesPlayed || 0),
        matchesWon: Number(uData.matchesWon || 0),
        totalKills: Number(uData.totalKills || 0),
        coinsWon: curWon,
        updatedAt: FieldValue.serverTimestamp(),
      };
      const pid = String(uData.publicId || "");
      if (/^ARN[0-9]{6}$/.test(pid)) boardPatch.publicId = pid;
      tx.set(db.collection("leaderboard").doc(uid), boardPatch, { merge: true });
    });

    return json(
      200,
      { success: true, mode: "DAILY", streak: nextStreak, coins: rewardInr },
      event
    );
  } catch (err) {
    return handleError(err, event, "claimReward");
  }
};
