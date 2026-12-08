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
    const depositId = String(body.depositId || "").trim();
    const approve = Boolean(body.approve);
    const remark = String(body.remark || "").trim();

    if (!depositId) {
      throw new HttpApiError(400, "INVALID_ARGUMENT", "depositId is required.");
    }

    const depRef = db.collection("deposits").doc(depositId);
    const preSnap = await depRef.get();
    if (!preSnap.exists) {
      throw new HttpApiError(404, "NOT_FOUND", "Deposit request not found.");
    }

    const targetUserId = String(preSnap.get("userId") || "");
    const promoCode = String(preSnap.get("promoCode") || "")
      .trim()
      .toUpperCase();

    const [settingsSnap, preUserSnap, preReferralSnap] = await Promise.all([
      db.collection("referralSettings").doc("config").get().catch(() => null),
      db.collection("users").doc(targetUserId).get(),
      db.collection("referrals").doc(targetUserId).get().catch(() => null),
    ]);

    const settings = settingsSnap?.exists
      ? settingsSnap.data()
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
        };

    const referrerId = preReferralSnap?.exists
      ? String(preReferralSnap.get("referrerId") || "")
      : "";
    let existingCreditedCount = 0;
    if (
      approve &&
      referrerId &&
      preUserSnap.exists &&
      preUserSnap.get("referralRewarded") !== true
    ) {
      const rwSnap = await db
        .collection("referralRewards")
        .where("referrerId", "==", referrerId)
        .get();
      existingCreditedCount = rwSnap.docs.filter(
        (d) => d.get("status") === "CREDITED"
      ).length;
    }

    let resultSummary = null;

    await db.runTransaction(async (tx) => {
      const depSnap = await tx.get(depRef);
      if (!depSnap.exists) {
        throw new HttpApiError(404, "NOT_FOUND", "Deposit missing.");
      }
      if (depSnap.get("status") !== "PENDING") {
        throw new HttpApiError(
          400,
          "ALREADY_PROCESSED",
          "Deposit already processed."
        );
      }

      const userRef = db.collection("users").doc(targetUserId);
      const userSnap = await tx.get(userRef);
      if (!userSnap.exists) {
        throw new HttpApiError(404, "USER_NOT_FOUND", "User profile missing.");
      }

      const referralRef = db.collection("referrals").doc(targetUserId);
      const txReferralSnap = referrerId ? await tx.get(referralRef) : null;
      const txReferrerRef = referrerId
        ? db.collection("users").doc(referrerId)
        : null;
      const txReferrerSnap = txReferrerRef ? await tx.get(txReferrerRef) : null;

      const promoRef = promoCode
        ? db.collection("promo_codes").doc(promoCode)
        : null;
      const promoSnap = promoRef ? await tx.get(promoRef) : null;

      const amount = Number(depSnap.get("amount") || 0);
      const promoBonus = Number(depSnap.get("promoBonusAmount") || 0);
      const utr = String(depSnap.get("utrNumber") || "");
      const payMethod = String(depSnap.get("paymentMethod") || "UPI");
      const finalRemark =
        remark ||
        (approve ? `Verified (${utr.slice(0, 24)})` : "Rejected by Admin");

      tx.update(depRef, {
        status: approve ? "APPROVED" : "REJECTED",
        adminRemark: finalRemark.slice(0, 200),
        updatedAt: FieldValue.serverTimestamp(),
      });

      let shouldReward = false;
      let tierLabel = "";
      let totalRewardInr = 0;

      if (
        approve &&
        settings.enabled &&
        settings.qualifyingAction === "FIRST_APPROVED_DEPOSIT" &&
        amount >= Number(settings.minQualifyingAmount || 0) &&
        txReferralSnap?.exists &&
        ["PENDING", "VERIFIED", "QUALIFIED"].includes(
          String(txReferralSnap.get("status"))
        ) &&
        userSnap.get("referralRewarded") !== true &&
        txReferrerSnap?.exists &&
        txReferrerSnap.get("accountStatus") === "ACTIVE" &&
        existingCreditedCount < Number(settings.maxRewardsPerUser || 50)
      ) {
        const nextCount = existingCreditedCount + 1;
        let base = Number(settings.tier3RewardInr || 100);
        tierLabel = "Tier 3";
        if (nextCount <= Number(settings.tier1Max || 5)) {
          tierLabel = "Tier 1";
          base = Number(settings.tier1RewardInr || 50);
        } else if (nextCount <= Number(settings.tier2Max || 15)) {
          tierLabel = "Tier 2";
          base = Number(settings.tier2RewardInr || 75);
        }
        const commPct = Number(settings.commissionPercent || 0);
        const comm = commPct > 0 ? Math.round(amount * commPct) / 100 : 0;
        totalRewardInr = roundInr(base + comm);
        shouldReward = totalRewardInr > 0;
      }

      const promoValid =
        approve &&
        promoBonus > 0 &&
        promoSnap?.exists &&
        promoSnap.get("active") === true &&
        Number(promoSnap.get("usedCount") || 0) <
          Number(promoSnap.get("maxUses") || 0);

      if (approve) {
        const curDep = Number(userSnap.get("depositBalance") || 0);
        const curBon = Number(userSnap.get("bonusBalance") || 0);
        const userUpdate = {
          depositBalance: roundInr(curDep + amount),
          updatedAt: FieldValue.serverTimestamp(),
        };
        if (promoValid) {
          userUpdate.bonusBalance = roundInr(curBon + promoBonus);
        }
        if (shouldReward) {
          userUpdate.referralRewarded = true;
        }
        tx.update(userRef, userUpdate);

        tx.set(db.collection("transactions").doc(), {
          userId: targetUserId,
          type: "DEPOSIT",
          walletBucket: "DEPOSIT",
          amount,
          tdsAmount: 0,
          netAmount: amount,
          referenceId: utr.slice(0, 90),
          description: `Manual ${payMethod} Deposit Approved (Ref: ${utr.slice(0, 24)})`,
          status: "APPROVED",
          createdAt: FieldValue.serverTimestamp(),
        });

        if (promoValid && promoRef && promoSnap) {
          const curUsed = Number(promoSnap.get("usedCount") || 0);
          tx.update(promoRef, { usedCount: curUsed + 1 });
          tx.set(db.collection("transactions").doc(), {
            userId: targetUserId,
            type: "PROMO_BONUS",
            walletBucket: "BONUS",
            amount: promoBonus,
            tdsAmount: 0,
            netAmount: promoBonus,
            referenceId: promoCode.slice(0, 32),
            description: `Promo Code ${promoCode} Deposit Bonus`,
            status: "COMPLETED",
            createdAt: FieldValue.serverTimestamp(),
          });
        }
      }

      if (shouldReward && txReferrerRef && txReferrerSnap && txReferralSnap) {
        const bucket =
          settings.rewardWalletBucket === "WINNING" ? "WINNING" : "BONUS";
        const field =
          bucket === "WINNING" ? "winningBalance" : "bonusBalance";
        const curBal = Number(txReferrerSnap.get(field) || 0);

        tx.update(txReferrerRef, {
          [field]: roundInr(curBal + totalRewardInr),
          updatedAt: FieldValue.serverTimestamp(),
        });
        tx.update(referralRef, {
          status: "REWARDED",
          qualifyingAmount: amount,
          rewardAmountInr: totalRewardInr,
          walletBucket: bucket,
          tierLabel,
          rewardedAt: FieldValue.serverTimestamp(),
        });
        tx.set(db.collection("referralRewards").doc(), {
          referralId: targetUserId,
          referrerId,
          referredId: targetUserId,
          amountInr: totalRewardInr,
          walletBucket: bucket,
          tier: tierLabel,
          status: "CREDITED",
          createdAt: FieldValue.serverTimestamp(),
        });
        tx.set(db.collection("transactions").doc(), {
          userId: referrerId,
          type: "REFERRAL_BONUS",
          walletBucket: bucket,
          amount: totalRewardInr,
          tdsAmount: 0,
          netAmount: totalRewardInr,
          referenceId: `REF-${targetUserId.slice(0, 8)}`,
          description: `${tierLabel} referral reward (${
            txReferralSnap.get("referredNameMasked") || "friend"
          })`,
          status: "COMPLETED",
          createdAt: FieldValue.serverTimestamp(),
        });
      }

      tx.set(db.collection("notifications").doc(), {
        userId: targetUserId,
        title: approve ? "Deposit Approved" : "Deposit Rejected",
        body: approve
          ? `₹${Math.round(amount)} (${payMethod}) credited to your Deposit Wallet.${
              promoValid ? ` +₹${Math.round(promoBonus)} promo bonus!` : ""
            }`
          : `Your ₹${Math.round(amount)} deposit was rejected: ${finalRemark}`,
        type: "DEPOSIT",
        read: false,
        createdAt: FieldValue.serverTimestamp(),
      });

      tx.set(db.collection("audit_logs").doc(), {
        adminId: adminUid,
        adminEmail,
        action: approve ? "DEPOSIT_APPROVED" : "DEPOSIT_REJECTED",
        targetUserId,
        details: `${approve ? "Approved" : "Rejected"} INR ${Math.round(
          amount
        )} (${payMethod}: ${utr.slice(0, 28)})${
          promoValid ? ` + Promo ${promoCode} INR ${promoBonus}` : ""
        }`,
        createdAt: FieldValue.serverTimestamp(),
      });

      resultSummary = {
        success: true,
        depositId,
        status: approve ? "APPROVED" : "REJECTED",
        amount,
        promoCredited: promoValid ? promoBonus : 0,
        referralRewarded: shouldReward ? totalRewardInr : 0,
      };
    });

    return json(200, resultSummary, event);
  } catch (err) {
    return handleError(err, event, "adminVerifyDeposit");
  }
};
