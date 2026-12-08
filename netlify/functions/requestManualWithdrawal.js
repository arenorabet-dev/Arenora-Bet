const {
  FieldValue,
  HttpApiError,
  handlePreflightAndAuth,
  handleError,
  json,
} = require("./_firebase");
const { roundInr, isUserBanned } = require("./_helpers");

exports.handler = async (event) => {
  try {
    const authCtx = await handlePreflightAndAuth(event);
    if (authCtx.earlyResponse) return authCtx.earlyResponse;

    const { db, uid, body } = authCtx;
    const rawMethod = String(body.payoutMethod || "UPI")
      .trim()
      .toUpperCase();
    const payoutMethod = ["UPI", "BANK", "CRYPTO"].includes(rawMethod)
      ? rawMethod
      : "UPI";
    const grossAmount = Math.round(Number(body.amount || 0));

    const upiId = String(body.upiId || "")
      .trim()
      .slice(0, 100);
    const bankAccount = String(body.bankAccount || "")
      .trim()
      .slice(0, 30);
    const bankIfsc = String(body.bankIfsc || "")
      .trim()
      .toUpperCase()
      .slice(0, 20);
    const cryptoNetwork = String(body.cryptoNetwork || "")
      .trim()
      .slice(0, 50);
    const cryptoAddress = String(body.cryptoAddress || "")
      .trim()
      .slice(0, 140);

    if (payoutMethod === "UPI" && (!upiId.includes("@") || upiId.length < 5)) {
      throw new HttpApiError(
        400,
        "INVALID_ARGUMENT",
        "Enter a valid UPI ID (e.g. name@okaxis)."
      );
    }
    if (
      payoutMethod === "BANK" &&
      (bankAccount.length < 8 || bankIfsc.length < 8)
    ) {
      throw new HttpApiError(
        400,
        "INVALID_ARGUMENT",
        "Enter valid Bank Account Number and IFSC code."
      );
    }
    if (payoutMethod === "CRYPTO" && cryptoAddress.length < 12) {
      throw new HttpApiError(
        400,
        "INVALID_ARGUMENT",
        "Enter a valid Crypto wallet address."
      );
    }

    const tdsAmount = roundInr(grossAmount * 0.3);
    const netPayoutAmount = roundInr(grossAmount - tdsAmount);

    let withdrawalId = "";
    let nextWinningBalance = 0;

    await db.runTransaction(async (tx) => {
      const userRef = db.collection("users").doc(uid);
      const payCfgRef = db.collection("app_config").doc("payments");
      const [uSnap, payCfgSnap] = await Promise.all([
        tx.get(userRef),
        tx.get(payCfgRef),
      ]);

      if (!uSnap.exists) {
        throw new HttpApiError(404, "USER_NOT_FOUND", "Profile not found.");
      }
      const uData = uSnap.data() || {};
      if (isUserBanned(uData)) {
        throw new HttpApiError(
          403,
          "ACCOUNT_SUSPENDED",
          "Account is blocked. Contact Arenora Support."
        );
      }

      const payCfg = payCfgSnap.exists ? payCfgSnap.data() || {} : {};
      const minWd = Math.max(100, Number(payCfg.minWithdraw ?? 100));
      const maxWd = Math.min(100000, Number(payCfg.maxWithdraw ?? 25000));

      if (
        !Number.isFinite(grossAmount) ||
        grossAmount < minWd ||
        grossAmount > maxWd
      ) {
        throw new HttpApiError(
          400,
          "INVALID_AMOUNT",
          `Withdrawal amount must be between ₹${minWd} and ₹${maxWd}.`
        );
      }

      const winBal = Number(uData.winningBalance || 0);
      if (winBal < grossAmount) {
        throw new HttpApiError(
          400,
          "INSUFFICIENT_BALANCE",
          `Insufficient Winning INR Balance (Available: ₹${Math.floor(winBal)}).`
        );
      }

      nextWinningBalance = Math.max(0, Math.min(winBal, roundInr(winBal - grossAmount)));
      const userUpdate = {
        winningBalance: nextWinningBalance,
        updatedAt: FieldValue.serverTimestamp(),
      };
      if (payoutMethod === "UPI") userUpdate.savedUpiId = upiId;
      if (payoutMethod === "BANK") {
        userUpdate.savedBankAccount = bankAccount;
        userUpdate.savedBankIfsc = bankIfsc;
      }
      tx.update(userRef, userUpdate);

      const wdRef = db.collection("withdrawals").doc();
      withdrawalId = wdRef.id;

      const wdPayload = {
        userId: uid,
        userName: String(uData.name || "Player").slice(0, 80),
        grossAmount,
        tdsAmount,
        netPayoutAmount,
        payoutMethod,
        upiId: payoutMethod === "UPI" ? upiId : "",
        bankAccount: payoutMethod === "BANK" ? bankAccount : "",
        bankIfsc: payoutMethod === "BANK" ? bankIfsc : "",
        status: "PENDING",
        payoutUtr: "",
        adminRemark: "",
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      };
      if (payoutMethod === "CRYPTO") {
        wdPayload.cryptoNetwork = cryptoNetwork || "TRC20";
        wdPayload.cryptoAddress = cryptoAddress;
      }

      tx.set(wdRef, wdPayload);

      tx.set(db.collection("transactions").doc(), {
        userId: uid,
        type: "WITHDRAWAL",
        walletBucket: "WINNING",
        amount: grossAmount,
        tdsAmount,
        netAmount: netPayoutAmount,
        referenceId: wdRef.id.slice(0, 32),
        description: `${payoutMethod} Withdrawal Request (Net ₹${netPayoutAmount} after 30% TDS)`,
        status: "PENDING",
        createdAt: FieldValue.serverTimestamp(),
      });
    });

    return json(
      200,
      {
        success: true,
        withdrawalId,
        grossAmount,
        tdsAmount,
        netPayoutAmount,
        winningBalance: nextWinningBalance,
        status: "PENDING",
      },
      event
    );
  } catch (err) {
    return handleError(err, event, "requestManualWithdrawal");
  }
};
