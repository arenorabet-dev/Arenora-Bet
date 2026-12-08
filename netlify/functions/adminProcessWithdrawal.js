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
    const withdrawalId = String(body.withdrawalId || "").trim();
    const approve = Boolean(body.approve);
    const payoutUtr = String(body.payoutUtr || "").trim();
    const remark = String(body.remark || "").trim();

    if (!withdrawalId) {
      throw new HttpApiError(400, "INVALID_ARGUMENT", "withdrawalId is required.");
    }
    if (approve && payoutUtr.length < 4) {
      throw new HttpApiError(
        400,
        "INVALID_ARGUMENT",
        "Enter Payout UTR / Reference ID (min 4 chars)."
      );
    }

    const wdRef = db.collection("withdrawals").doc(withdrawalId);
    const preSnap = await wdRef.get();
    if (!preSnap.exists) {
      throw new HttpApiError(404, "NOT_FOUND", "Withdrawal request not found.");
    }
    const wdOwnerId = String(preSnap.get("userId") || "");
    const pendingTxSnap = wdOwnerId
      ? await db
          .collection("transactions")
          .where("userId", "==", wdOwnerId)
          .where("referenceId", "==", withdrawalId.slice(0, 32))
          .limit(5)
          .get()
          .catch(() => null)
      : null;

    let resultSummary = null;

    await db.runTransaction(async (tx) => {
      const wdSnap = await tx.get(wdRef);
      if (!wdSnap.exists) {
        throw new HttpApiError(404, "NOT_FOUND", "Withdrawal request not found.");
      }
      if (wdSnap.get("status") !== "PENDING") {
        throw new HttpApiError(
          400,
          "ALREADY_PROCESSED",
          "Withdrawal already processed."
        );
      }

      const targetUserId = String(wdSnap.get("userId") || "");
      const gross = Number(wdSnap.get("grossAmount") || 0);
      const net = Number(wdSnap.get("netPayoutAmount") || 0);
      const userRef = db.collection("users").doc(targetUserId);
      const userSnap = await tx.get(userRef);

      const finalRemark =
        remark ||
        (approve ? `Paid manually (Ref: ${payoutUtr})` : "Withdrawal rejected & refunded");

      tx.update(wdRef, {
        status: approve ? "APPROVED" : "REJECTED",
        payoutUtr: approve ? payoutUtr.slice(0, 100) : "",
        adminRemark: finalRemark.slice(0, 200),
        updatedAt: FieldValue.serverTimestamp(),
      });

      if (pendingTxSnap) {
        for (const tDoc of pendingTxSnap.docs) {
          if (
            tDoc.get("type") === "WITHDRAWAL" &&
            tDoc.get("status") === "PENDING"
          ) {
            tx.update(tDoc.ref, {
              status: approve ? "APPROVED" : "REJECTED",
              description: approve
                ? `Paid Net ₹${net} (Ref: ${payoutUtr.slice(0, 32)})`.slice(0, 250)
                : `Rejected: ${finalRemark}`.slice(0, 250),
            });
          }
        }
      }

      if (!approve && userSnap.exists) {
        const curWin = Number(userSnap.get("winningBalance") || 0);
        tx.update(userRef, {
          winningBalance: roundInr(curWin + gross),
          updatedAt: FieldValue.serverTimestamp(),
        });
        tx.set(db.collection("transactions").doc(), {
          userId: targetUserId,
          type: "WITHDRAWAL_REFUND",
          walletBucket: "WINNING",
          amount: gross,
          tdsAmount: 0,
          netAmount: gross,
          referenceId: withdrawalId.slice(0, 24),
          description: `Refund: ${finalRemark}`.slice(0, 250),
          status: "COMPLETED",
          createdAt: FieldValue.serverTimestamp(),
        });
      }

      tx.set(db.collection("notifications").doc(), {
        userId: targetUserId,
        title: approve ? "Withdrawal Paid" : "Withdrawal Refunded",
        body: approve
          ? `₹${Math.round(net)} payout sent (Ref: ${payoutUtr.slice(0, 32)}).`
          : `Your ₹${Math.round(gross)} withdrawal was rejected and refunded to Winning Balance.`,
        type: "WITHDRAWAL",
        read: false,
        createdAt: FieldValue.serverTimestamp(),
      });

      tx.set(db.collection("audit_logs").doc(), {
        adminId: adminUid,
        adminEmail,
        action: approve ? "WITHDRAWAL_PAID" : "WITHDRAWAL_REJECTED",
        targetUserId,
        details: approve
          ? `Paid INR ${Math.round(net)} (Ref ${payoutUtr.slice(0, 32)})`
          : `Rejected & refunded INR ${Math.round(gross)}`,
        createdAt: FieldValue.serverTimestamp(),
      });

      resultSummary = {
        success: true,
        withdrawalId,
        status: approve ? "APPROVED" : "REJECTED",
        netPayoutAmount: net,
        refundedAmount: approve ? 0 : gross,
      };
    });

    return json(200, resultSummary, event);
  } catch (err) {
    return handleError(err, event, "adminProcessWithdrawal");
  }
};
