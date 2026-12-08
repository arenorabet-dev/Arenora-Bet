const {
  FieldValue,
  HttpApiError,
  handlePreflightAndAuth,
  handleError,
  json,
} = require("./_firebase");
const {
  roundInr,
  maskArnId,
  getCurrentWeekKey,
  getUserLevel,
} = require("./_helpers");

exports.handler = async (event) => {
  try {
    const authCtx = await handlePreflightAndAuth(event, { requireAdmin: true });
    if (authCtx.earlyResponse) return authCtx.earlyResponse;

    const { db, adminAuth, uid: adminUid, decoded, body } = authCtx;
    const adminEmail = decoded.email || "arenorabet@gmail.com";
    const mode = String(body.mode || "DISTRIBUTE_PRIZE")
      .trim()
      .toUpperCase();
    const tournamentId = String(body.tournamentId || "").trim();
    const registrationId = String(body.registrationId || "").trim();

    if (!tournamentId || !registrationId) {
      throw new HttpApiError(
        400,
        "INVALID_ARGUMENT",
        "tournamentId and registrationId are required."
      );
    }

    const regRef = db.collection("tournament_registrations").doc(registrationId);

    if (mode === "VERIFY_CLAIM") {
      const verdict = String(body.verdict || "")
        .trim()
        .toUpperCase();
      if (!["VERIFIED_WIN", "VERIFIED_LOSS", "FALSE_CLAIM"].includes(verdict)) {
        throw new HttpApiError(400, "INVALID_ARGUMENT", "Invalid claim verdict.");
      }

      let banUid = "";
      let nextWrongCount = 0;

      await db.runTransaction(async (tx) => {
        const regSnap = await tx.get(regRef);
        if (!regSnap.exists) {
          throw new HttpApiError(404, "NOT_FOUND", "Player registration missing.");
        }
        const playerUid = String(regSnap.get("userId") || "");
        const ign = String(regSnap.get("ign") || "Player");
        const prevVerdict = String(regSnap.get("verificationStatus") || "PENDING");
        const userRef = db.collection("users").doc(playerUid);
        const uSnap = await tx.get(userRef);

        tx.update(regRef, { verificationStatus: verdict });

        if (
          verdict === "FALSE_CLAIM" &&
          prevVerdict !== "FALSE_CLAIM" &&
          uSnap.exists
        ) {
          nextWrongCount = Number(uSnap.get("wrongClaims") || 0) + 1;
          const shouldBan = nextWrongCount >= 3;
          const userPatch = {
            wrongClaims: nextWrongCount,
            updatedAt: FieldValue.serverTimestamp(),
          };
          if (shouldBan) {
            userPatch.accountStatus = "BANNED";
            userPatch.banReason = "3 wrong tournament result declarations";
            banUid = playerUid;
          }
          tx.update(userRef, userPatch);

          tx.set(db.collection("notifications").doc(), {
            userId: playerUid,
            title: shouldBan
              ? "Account Banned"
              : `Wrong Result Strike (${nextWrongCount}/3)`,
            body: shouldBan
              ? "Your account was banned after 3 wrong tournament result declarations."
              : `Admin flagged your claim (${ign}) as false. Strike ${nextWrongCount}/3.`,
            type: "STRIKE",
            read: false,
            createdAt: FieldValue.serverTimestamp(),
          });

          tx.set(db.collection("audit_logs").doc(), {
            adminId: adminUid,
            adminEmail,
            action: shouldBan ? "AUTO_BANNED_3_STRIKES" : "FALSE_CLAIM_STRIKE",
            targetUserId: playerUid,
            details: `${ign} wrong claim #${nextWrongCount} on ${tournamentId}`.slice(
              0,
              500
            ),
            createdAt: FieldValue.serverTimestamp(),
          });
        } else {
          tx.set(db.collection("audit_logs").doc(), {
            adminId: adminUid,
            adminEmail,
            action: "TOURNAMENT_CLAIM_VERIFIED",
            targetUserId: playerUid,
            details: `Verified ${ign} -> ${verdict}`.slice(0, 500),
            createdAt: FieldValue.serverTimestamp(),
          });
        }
      });

      if (banUid) {
        await adminAuth.updateUser(banUid, { disabled: true }).catch(() => {});
      }

      return json(
        200,
        {
          success: true,
          mode,
          verdict,
          wrongClaims: nextWrongCount,
          banned: Boolean(banUid),
        },
        event
      );
    }

    // Mode: DISTRIBUTE_PRIZE
    const cleanPos = Math.max(0, Math.min(200, Math.floor(Number(body.position) || 0)));
    const cleanKills = Math.max(0, Math.floor(Number(body.kills) || 0));
    const cleanPrize = Math.max(0, roundInr(Number(body.prizeAmount) || 0));
    const resultSummary = String(body.resultSummary || "").trim();
    const currentWeek = getCurrentWeekKey();
    const tourneyRef = db.collection("tournaments").doc(tournamentId);

    await db.runTransaction(async (tx) => {
      const regSnap = await tx.get(regRef);
      const tourneySnap = await tx.get(tourneyRef);
      if (!regSnap.exists || !tourneySnap.exists) {
        throw new HttpApiError(
          404,
          "NOT_FOUND",
          "Registration or tournament missing."
        );
      }

      const winnerUid = String(regSnap.get("userId") || "");
      const ign = String(regSnap.get("ign") || "");
      const userRef = db.collection("users").doc(winnerUid);
      const userSnap = await tx.get(userRef);
      if (!userSnap.exists) {
        throw new HttpApiError(404, "USER_NOT_FOUND", "Winner account missing.");
      }

      const uData = userSnap.data() || {};
      const curWin = Number(uData.winningBalance || 0);
      const curWonTotal = Number(uData.coinsWon || 0);
      const curMatchesWon = Number(uData.matchesWon || 0);
      const curTotalKills = Number(uData.totalKills || 0);
      const curXp = Number(uData.xp || 0);
      const curPlayed = Number(uData.matchesPlayed || 0);
      const prevWeekKey = String(uData.weekKey || "");
      const prevWeeklyWin =
        prevWeekKey === currentWeek ? Number(uData.weeklyWinnings || 0) : 0;
      const prevWeeklyKills =
        prevWeekKey === currentWeek ? Number(uData.weeklyKills || 0) : 0;
      const prevPrize = Number(regSnap.get("prizeWon") || 0);

      const nextTotalWon = roundInr(curWonTotal + cleanPrize);
      const nextMatchesWon =
        curMatchesWon + (cleanPos === 1 || cleanPrize > 0 ? 1 : 0);
      const nextTotalKills = curTotalKills + cleanKills;
      const nextWeeklyWin = roundInr(prevWeeklyWin + cleanPrize);
      const nextWeeklyKills = prevWeeklyKills + cleanKills;
      const nextXp = curXp + (cleanPos === 1 ? 100 : 40) + cleanKills * 5;

      tx.update(userRef, {
        winningBalance: roundInr(curWin + cleanPrize),
        coinsWon: nextTotalWon,
        matchesWon: nextMatchesWon,
        totalKills: nextTotalKills,
        weeklyWinnings: nextWeeklyWin,
        weeklyKills: nextWeeklyKills,
        weekKey: currentWeek,
        xp: nextXp,
        updatedAt: FieldValue.serverTimestamp(),
      });

      const boardData = {
        userId: winnerUid,
        name: String(uData.name || "Player"),
        avatarUrl: String(uData.avatarUrl || ""),
        ign: String(uData.ffIgn || ign),
        ffUid: String(uData.ffUid || regSnap.get("uid") || ""),
        xp: nextXp,
        level: getUserLevel(nextXp),
        matchesPlayed: curPlayed,
        matchesWon: nextMatchesWon,
        totalKills: nextTotalKills,
        coinsWon: nextTotalWon,
        weeklyWinnings: nextWeeklyWin,
        weeklyKills: nextWeeklyKills,
        weekKey: currentWeek,
        updatedAt: FieldValue.serverTimestamp(),
      };
      const pid = String(uData.publicId || "");
      if (/^ARN[0-9]{6}$/.test(pid)) boardData.publicId = pid;
      tx.set(db.collection("leaderboard").doc(winnerUid), boardData, {
        merge: true,
      });

      tx.update(regRef, {
        position: cleanPos,
        kills: cleanKills,
        prizeWon: roundInr(prevPrize + cleanPrize),
        verificationStatus: "VERIFIED_WIN",
      });

      const posTag = cleanPos > 0 ? `#${cleanPos} ` : "";
      const tTitle = String(tourneySnap.get("title") || "Free Fire Match");
      tx.update(tourneyRef, {
        status: "COMPLETED",
        winnerDeclaredAtMillis: Date.now(),
        resultSummary: (
          resultSummary || `${posTag}${ign} (${cleanKills} kills • ₹${cleanPrize})`
        ).slice(0, 500),
        updatedAt: FieldValue.serverTimestamp(),
      });

      if (cleanPrize > 0) {
        tx.set(db.collection("transactions").doc(), {
          userId: winnerUid,
          type: "TOURNAMENT_WIN",
          walletBucket: "WINNING",
          amount: cleanPrize,
          tdsAmount: 0,
          netAmount: cleanPrize,
          referenceId: tournamentId.slice(0, 24),
          description: `${posTag}Prize won in ${tTitle} (${ign}, ${cleanKills} kills)`.slice(
            0,
            250
          ),
          status: "COMPLETED",
          createdAt: FieldValue.serverTimestamp(),
        });
      }

      tx.set(db.collection("notifications").doc(), {
        userId: winnerUid,
        title: `Winner Declared: ${tTitle}`,
        body: `Congratulations ${ign}! You placed ${
          posTag || "Winner"
        } with ${cleanKills} kills and won ₹${cleanPrize} in Winning Balance.`,
        type: "TOURNAMENT_WIN",
        read: false,
        createdAt: FieldValue.serverTimestamp(),
      });

      tx.set(db.collection("public_activity").doc(), {
        maskedId: maskArnId(pid, winnerUid),
        actionText: `won ₹${Math.round(cleanPrize)} in ${tTitle}`.slice(0, 120),
        amountInr: cleanPrize,
        category: "TOURNAMENT",
        createdAt: FieldValue.serverTimestamp(),
      });

      tx.set(db.collection("audit_logs").doc(), {
        adminId: adminUid,
        adminEmail,
        action: "PRIZE_DISTRIBUTED",
        targetUserId: winnerUid,
        details: `${posTag}Credited INR ${Math.round(
          cleanPrize
        )} to ${ign} (${cleanKills} kills)`.slice(0, 500),
        createdAt: FieldValue.serverTimestamp(),
      });
    });

    return json(
      200,
      {
        success: true,
        mode: "DISTRIBUTE_PRIZE",
        tournamentId,
        registrationId,
        prizeAmount: cleanPrize,
      },
      event
    );
  } catch (err) {
    return handleError(err, event, "adminSetTournamentResult");
  }
};
