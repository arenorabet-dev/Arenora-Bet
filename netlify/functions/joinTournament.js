const {
  FieldValue,
  HttpApiError,
  handlePreflightAndAuth,
  handleError,
  json,
} = require("./_firebase");
const {
  isUserBanned,
  maskArnId,
  deductRealInrBuckets,
} = require("./_helpers");

exports.handler = async (event) => {
  try {
    const authCtx = await handlePreflightAndAuth(event);
    if (authCtx.earlyResponse) return authCtx.earlyResponse;

    const { db, uid, body } = authCtx;
    const tournamentId = String(body.tournamentId || "").trim();
    const ign = String(body.ign || "").trim();
    const ffUid = String(body.uid || body.ffUid || "").trim();

    if (!tournamentId) {
      throw new HttpApiError(400, "INVALID_ARGUMENT", "Tournament ID is required.");
    }
    if (ign.length < 2 || ign.length > 40) {
      throw new HttpApiError(400, "INVALID_ARGUMENT", "In-Game Name must be 2–40 chars.");
    }
    if (ffUid.length < 5 || ffUid.length > 20) {
      throw new HttpApiError(400, "INVALID_ARGUMENT", "Player UID must be 5–20 chars.");
    }

    const regId = `${tournamentId}_${uid}`;
    let balances = null;
    let entryFeePaid = 0;

    await db.runTransaction(async (tx) => {
      const userRef = db.collection("users").doc(uid);
      const tRef = db.collection("tournaments").doc(tournamentId);
      const regRef = db.collection("tournament_registrations").doc(regId);

      const [uSnap, tSnap, regSnap] = await Promise.all([
        tx.get(userRef),
        tx.get(tRef),
        tx.get(regRef),
      ]);

      if (!uSnap.exists) {
        throw new HttpApiError(404, "USER_NOT_FOUND", "Profile missing.");
      }
      const uData = uSnap.data() || {};
      if (isUserBanned(uData)) {
        throw new HttpApiError(
          403,
          "ACCOUNT_SUSPENDED",
          "Account is blocked. Contact Arenora Support."
        );
      }
      if (!tSnap.exists) {
        throw new HttpApiError(404, "TOURNAMENT_NOT_FOUND", "Tournament not found.");
      }
      if (regSnap.exists) {
        throw new HttpApiError(
          400,
          "ALREADY_JOINED",
          "You have already joined this tournament."
        );
      }

      const tData = tSnap.data() || {};
      const status = String(tData.status || "");
      const filled = Number(tData.filledSlots || 0);
      const maxSlots = Number(tData.maxSlots || 0);
      const fee = Number(tData.entryFee || 0);

      if (status !== "UPCOMING") {
        throw new HttpApiError(
          400,
          "REGISTRATION_CLOSED",
          "Tournament registration is closed."
        );
      }
      if (filled >= maxSlots) {
        throw new HttpApiError(400, "SLOTS_FULL", "Tournament slots are full.");
      }

      const deducted = deductRealInrBuckets(uData, fee);
      if (!deducted) {
        throw new HttpApiError(
          400,
          "INSUFFICIENT_BALANCE",
          "Insufficient INR balance to join tournament."
        );
      }

      entryFeePaid = fee;
      balances = {
        depositBalance: deducted.nextDeposit,
        winningBalance: deducted.nextWinning,
        bonusBalance: deducted.nextBonus,
      };

      tx.update(userRef, {
        depositBalance: deducted.nextDeposit,
        winningBalance: deducted.nextWinning,
        bonusBalance: deducted.nextBonus,
        xp: Number(uData.xp || 0) + 25,
        matchesPlayed: Number(uData.matchesPlayed || 0) + 1,
        updatedAt: FieldValue.serverTimestamp(),
      });

      tx.update(tRef, {
        filledSlots: filled + 1,
        updatedAt: FieldValue.serverTimestamp(),
      });

      tx.set(regRef, {
        tournamentId,
        userId: uid,
        userName: String(uData.name || "Player"),
        userAvatar: String(uData.avatarUrl || "").slice(0, 290000),
        userPublicId: String(uData.publicId || "").slice(0, 20),
        ign,
        uid: ffUid,
        entryFeePaid: fee,
        position: 0,
        kills: 0,
        prizeWon: 0,
        declaredResult: "NONE",
        verificationStatus: "PENDING",
        createdAt: FieldValue.serverTimestamp(),
      });

      const title = String(tData.title || "Free Fire Match");
      tx.set(db.collection("public_activity").doc(), {
        maskedId: maskArnId(uData.publicId, uid),
        actionText: `joined ${title.replace(/@/g, "")}`.slice(0, 120),
        amountInr: fee,
        category: "TOURNAMENT",
        createdAt: FieldValue.serverTimestamp(),
      });

      if (fee > 0) {
        tx.set(db.collection("transactions").doc(), {
          userId: uid,
          type: "TOURNAMENT_ENTRY",
          walletBucket: deducted.primaryBucket,
          amount: fee,
          tdsAmount: 0,
          netAmount: fee,
          referenceId: tournamentId.slice(0, 24),
          description: `Joined ${title} (${ign})`.slice(0, 250),
          status: "COMPLETED",
          createdAt: FieldValue.serverTimestamp(),
        });
      }
    });

    return json(
      200,
      { success: true, tournamentId, registrationId: regId, entryFeePaid, balances },
      event
    );
  } catch (err) {
    return handleError(err, event, "joinTournament");
  }
};
