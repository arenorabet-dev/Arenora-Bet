const {
  FieldValue,
  HttpApiError,
  handlePreflightAndAuth,
  handleError,
  json,
} = require("./_firebase");
const { roundInr } = require("./_helpers");

exports.handler = async (event) => {
  try {
    const authCtx = await handlePreflightAndAuth(event, { requireAdmin: true });
    if (authCtx.earlyResponse) return authCtx.earlyResponse;

    const { db, uid: adminUid, decoded, body } = authCtx;
    const adminEmail = decoded.email || "arenorabet@gmail.com";
    const mode = String(body.mode || "CREDIT_BONUS")
      .trim()
      .toUpperCase();

    if (mode === "REFERRAL_PAYOUT") {
      const referralId = String(body.referralId || "").trim();
      const action = String(body.action || "")
        .trim()
        .toUpperCase();
      const reason = String(body.reason || "").trim();
      if (!referralId || !["CREDIT", "REVOKE", "REJECT"].includes(action)) {
        throw new HttpApiError(
          400,
          "INVALID_ARGUMENT",
          "Invalid referralId or action."
        );
      }

      await db.runTransaction(async (tx) => {
        const refDocRef = db.collection("referrals").doc(referralId);
        const refSnap = await tx.get(refDocRef);
        if (!refSnap.exists) {
          throw new HttpApiError(404, "NOT_FOUND", "Referral record not found.");
        }
        const refData = refSnap.data() || {};

        const settingsSnap = await tx.get(
          db.collection("referralSettings").doc("config")
        );
        const settings = settingsSnap.exists
          ? settingsSnap.data() || {}
          : { rewardWalletBucket: "BONUS", tier1RewardInr: 50 };

        const referrerRef = db
          .collection("users")
          .doc(String(refData.referrerId || ""));
        const referrerSnap = await tx.get(referrerRef);
        if (!referrerSnap.exists) {
          throw new HttpApiError(404, "NOT_FOUND", "Referrer missing.");
        }
        const referrerData = referrerSnap.data() || {};

        if (action === "CREDIT") {
          if (refData.status === "REWARDED") {
            throw new HttpApiError(
              400,
              "ALREADY_REWARDED",
              "Referral already rewarded."
            );
          }
          const bucket =
            settings.rewardWalletBucket === "WINNING" ? "WINNING" : "BONUS";
          const field =
            bucket === "WINNING" ? "winningBalance" : "bonusBalance";
          const amountInr = Number(settings.tier1RewardInr || 50);

          tx.update(referrerRef, {
            [field]: roundInr(Number(referrerData[field] || 0) + amountInr),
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
            referenceId: referralId.slice(0, 32),
            description: `Referral reward credited (${
              refData.referredNameMasked || "friend"
            })`,
            status: "COMPLETED",
            createdAt: FieldValue.serverTimestamp(),
          });
        } else if (action === "REVOKE") {
          const prevAmt = Number(refData.rewardAmountInr || 0);
          const bucket =
            refData.walletBucket === "WINNING" ? "WINNING" : "BONUS";
          const field =
            bucket === "WINNING" ? "winningBalance" : "bonusBalance";
          if (prevAmt > 0) {
            tx.update(referrerRef, {
              [field]: Math.max(
                0,
                roundInr(Number(referrerData[field] || 0) - prevAmt)
              ),
              updatedAt: FieldValue.serverTimestamp(),
            });
            tx.set(db.collection("transactions").doc(), {
              userId: refData.referrerId,
              type: "REFERRAL_REVERSAL",
              walletBucket: bucket,
              amount: prevAmt,
              tdsAmount: 0,
              netAmount: prevAmt,
              referenceId: referralId.slice(0, 32),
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
          adminId: adminUid,
          adminEmail,
          action: `REFERRAL_${action}`,
          targetUserId: refData.referrerId,
          details: `${action} referral ${referralId}: ${reason || ""}`.slice(0, 500),
          createdAt: FieldValue.serverTimestamp(),
        });
      });

      return json(200, { success: true, mode, referralId, action }, event);
    }

    const targetUserId = String(body.targetUserId || "").trim();
    if (!targetUserId) {
      throw new HttpApiError(400, "INVALID_ARGUMENT", "targetUserId is required.");
    }
    const userRef = db.collection("users").doc(targetUserId);
    const reason = String(body.reason || "").trim();

    if (mode === "SET_BALANCES") {
      const dep = Math.max(0, roundInr(Number(body.depositBalance || 0)));
      const win = Math.max(0, roundInr(Number(body.winningBalance || 0)));
      const bon = Math.max(0, roundInr(Number(body.bonusBalance || 0)));

      await db.runTransaction(async (tx) => {
        const snap = await tx.get(userRef);
        if (!snap.exists) {
          throw new HttpApiError(404, "USER_NOT_FOUND", "Player not found.");
        }
        tx.update(userRef, {
          depositBalance: dep,
          winningBalance: win,
          bonusBalance: bon,
          updatedAt: FieldValue.serverTimestamp(),
        });
        tx.set(db.collection("transactions").doc(), {
          userId: targetUserId,
          type: "ADMIN_ADJUSTMENT",
          walletBucket: "DEPOSIT",
          amount: roundInr(dep + win + bon),
          tdsAmount: 0,
          netAmount: roundInr(dep + win + bon),
          referenceId: `BAL-${Date.now().toString().slice(-6)}`,
          description: (
            reason || `Admin set balances (Dep ₹${dep}, Win ₹${win}, Bon ₹${bon})`
          ).slice(0, 250),
          status: "COMPLETED",
          createdAt: FieldValue.serverTimestamp(),
        });
        tx.set(db.collection("audit_logs").doc(), {
          adminId: adminUid,
          adminEmail,
          action: "USER_BALANCES_SET",
          targetUserId,
          details: `Set Dep=₹${dep}, Win=₹${win}, Bon=₹${bon} | ${reason}`.slice(0, 500),
          createdAt: FieldValue.serverTimestamp(),
        });
      });

      return json(
        200,
        {
          success: true,
          mode,
          targetUserId,
          balances: { depositBalance: dep, winningBalance: win, bonusBalance: bon },
        },
        event
      );
    }

    if (mode === "ADJUST_INR") {
      if (reason.length < 3) {
        throw new HttpApiError(
          400,
          "INVALID_ARGUMENT",
          "Enter a reason (min 3 characters)."
        );
      }
      const amt = Math.round(Number(body.deltaInr || 0));
      if (!Number.isFinite(amt) || amt === 0) {
        throw new HttpApiError(
          400,
          "INVALID_ARGUMENT",
          "Enter a non-zero INR amount."
        );
      }

      await db.runTransaction(async (tx) => {
        const snap = await tx.get(userRef);
        if (!snap.exists) {
          throw new HttpApiError(404, "USER_NOT_FOUND", "Player not found.");
        }
        if (amt > 0) {
          const curBon = Number(snap.get("bonusBalance") || 0);
          tx.update(userRef, {
            bonusBalance: roundInr(curBon + amt),
            updatedAt: FieldValue.serverTimestamp(),
          });
          tx.set(db.collection("transactions").doc(), {
            userId: targetUserId,
            type: "ADMIN_BONUS",
            walletBucket: "BONUS",
            amount: amt,
            tdsAmount: 0,
            netAmount: amt,
            referenceId: `ADM-${Date.now().toString().slice(-6)}`,
            description: `Admin Grant: ${reason}`.slice(0, 250),
            status: "COMPLETED",
            createdAt: FieldValue.serverTimestamp(),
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
            bonusBalance: roundInr(bon),
            depositBalance: roundInr(dep),
            winningBalance: roundInr(win),
            updatedAt: FieldValue.serverTimestamp(),
          });
          tx.set(db.collection("transactions").doc(), {
            userId: targetUserId,
            type: "ADMIN_ADJUSTMENT",
            walletBucket: "BONUS",
            amount: deduct,
            tdsAmount: 0,
            netAmount: deduct,
            referenceId: `ADM-${Date.now().toString().slice(-6)}`,
            description: `Admin Deduction: ${reason}`.slice(0, 250),
            status: "COMPLETED",
            createdAt: FieldValue.serverTimestamp(),
          });
        }

        tx.set(db.collection("audit_logs").doc(), {
          adminId: adminUid,
          adminEmail,
          action: amt > 0 ? "INR_ADDED" : "INR_DEDUCTED",
          targetUserId,
          details: `${amt > 0 ? "+" : ""}₹${amt} | ${reason}`.slice(0, 500),
          createdAt: FieldValue.serverTimestamp(),
        });
      });

      return json(200, { success: true, mode, targetUserId, deltaInr: amt }, event);
    }

    // Default: CREDIT_BONUS
    const bonusAmount = roundInr(Number(body.bonusAmount || 0));
    if (!Number.isFinite(bonusAmount) || bonusAmount <= 0) {
      throw new HttpApiError(
        400,
        "INVALID_ARGUMENT",
        "Bonus amount must be positive."
      );
    }

    await db.runTransaction(async (tx) => {
      const snap = await tx.get(userRef);
      if (!snap.exists) {
        throw new HttpApiError(404, "USER_NOT_FOUND", "User not found.");
      }
      const curBonus = Number(snap.get("bonusBalance") || 0);
      tx.update(userRef, {
        bonusBalance: roundInr(curBonus + bonusAmount),
        updatedAt: FieldValue.serverTimestamp(),
      });
      tx.set(db.collection("transactions").doc(), {
        userId: targetUserId,
        type: "ADMIN_BONUS",
        walletBucket: "BONUS",
        amount: bonusAmount,
        tdsAmount: 0,
        netAmount: bonusAmount,
        referenceId: `BON-${Date.now().toString().slice(-6)}`,
        description: (reason || "Special Admin Bonus Cash").slice(0, 250),
        status: "COMPLETED",
        createdAt: FieldValue.serverTimestamp(),
      });
      tx.set(db.collection("audit_logs").doc(), {
        adminId: adminUid,
        adminEmail,
        action: "ADMIN_BONUS_CREDITED",
        targetUserId,
        details: `Credited ₹${bonusAmount} bonus | ${reason || "Admin bonus"}`.slice(
          0,
          500
        ),
        createdAt: FieldValue.serverTimestamp(),
      });
    });

    return json(
      200,
      { success: true, mode: "CREDIT_BONUS", targetUserId, bonusAmount },
      event
    );
  } catch (err) {
    return handleError(err, event, "adminCreditWallet");
  }
};
