const {
  FieldValue,
  HttpApiError,
  handlePreflightAndAuth,
  handleError,
  json,
} = require("./_firebase");
const { isUserBanned } = require("./_helpers");

exports.handler = async (event) => {
  try {
    const authCtx = await handlePreflightAndAuth(event);
    if (authCtx.earlyResponse) return authCtx.earlyResponse;

    const { db, uid, body } = authCtx;
    const rawMethod = String(body.paymentMethod || "UPI")
      .trim()
      .toUpperCase();
    const paymentMethod = rawMethod === "CRYPTO" ? "CRYPTO" : "UPI";
    const amount = Math.round(Number(body.amount || 0));
    const refStr = String(body.utrNumber || "").trim();
    const rawPromo = String(body.promoCode || "")
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, "");
    const screenshotBase64 = String(body.screenshotBase64 || "").trim();
    const cryptoNetworkInput = String(body.cryptoNetwork || "").trim();
    const cryptoAmountInput = String(body.cryptoAmount || "").trim();

    if (paymentMethod === "UPI") {
      if (!/^[A-Za-z0-9]{8,40}$/.test(refStr)) {
        throw new HttpApiError(
          400,
          "INVALID_ARGUMENT",
          "Enter a valid 12-digit UTR / UPI reference number."
        );
      }
    } else if (refStr.length < 8 || refStr.length > 100) {
      throw new HttpApiError(
        400,
        "INVALID_ARGUMENT",
        "Enter a valid Crypto Transaction Hash (TxID)."
      );
    }

    if (screenshotBase64.length > 290000) {
      throw new HttpApiError(
        400,
        "INVALID_ARGUMENT",
        "Receipt screenshot is too large."
      );
    }

    const [userSnap, payCfgSnap, dupUtrSnap] = await Promise.all([
      db.collection("users").doc(uid).get(),
      db.collection("app_config").doc("payments").get(),
      db
        .collection("deposits")
        .where("utrNumber", "==", refStr.slice(0, 100))
        .limit(5)
        .get(),
    ]);

    if (!userSnap.exists) {
      throw new HttpApiError(404, "USER_NOT_FOUND", "User profile missing.");
    }
    const uData = userSnap.data() || {};
    if (isUserBanned(uData)) {
      throw new HttpApiError(
        403,
        "ACCOUNT_SUSPENDED",
        "Account is suspended. Contact Arenora Support."
      );
    }

    const hasDup = dupUtrSnap.docs.some((d) =>
      ["PENDING", "APPROVED"].includes(String(d.get("status") || ""))
    );
    if (hasDup) {
      throw new HttpApiError(
        400,
        "DUPLICATE_UTR",
        "This UTR / TxID has already been submitted or approved."
      );
    }

    const payCfg = payCfgSnap.exists ? payCfgSnap.data() || {} : {};
    const minDep = Math.max(10, Number(payCfg.minDeposit ?? 50));
    const maxDep = Math.min(100000, Number(payCfg.maxDeposit ?? 50000));

    if (!Number.isFinite(amount) || amount < minDep || amount > maxDep) {
      throw new HttpApiError(
        400,
        "INVALID_AMOUNT",
        `Deposit amount must be between ₹${minDep} and ₹${maxDep}.`
      );
    }

    let promoBonusAmount = 0;
    if (rawPromo) {
      const promoSnap = await db.collection("promo_codes").doc(rawPromo).get();
      if (!promoSnap.exists) {
        throw new HttpApiError(400, "INVALID_PROMO", "Promo code is invalid or expired.");
      }
      const promo = promoSnap.data() || {};
      if (
        promo.active !== true ||
        Number(promo.usedCount || 0) >= Number(promo.maxUses || 0)
      ) {
        throw new HttpApiError(400, "INVALID_PROMO", "Promo code is invalid or expired.");
      }
      const promoMin = Number(promo.minDeposit || 0);
      if (amount < promoMin) {
        throw new HttpApiError(
          400,
          "INVALID_PROMO",
          `Promo ${rawPromo} requires minimum deposit ₹${promoMin}.`
        );
      }
      const rawBonus =
        promo.bonusType === "PERCENT"
          ? Math.round((amount * Number(promo.bonusValue || 0)) / 100)
          : Number(promo.bonusValue || 0);
      const maxBonus = Number(promo.maxBonus || 0);
      promoBonusAmount = maxBonus > 0 ? Math.min(rawBonus, maxBonus) : rawBonus;
    }

    const upiUsed =
      paymentMethod === "UPI"
        ? String(body.upiIdUsed || payCfg.activeUpiId || "admin@upi").slice(0, 140)
        : `${cryptoNetworkInput || payCfg.cryptoNetwork || "USDT"}:${
            payCfg.cryptoWalletAddress || "CRYPTO"
          }`.slice(0, 140);

    const payload = {
      userId: uid,
      userName: String(uData.name || "Player").slice(0, 80),
      amount,
      paymentMethod,
      utrNumber: refStr.slice(0, 100),
      upiIdUsed: upiUsed,
      promoCode: rawPromo,
      promoBonusAmount,
      status: "PENDING",
      adminRemark: "",
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    };

    if (paymentMethod === "CRYPTO") {
      payload.cryptoNetwork = (
        cryptoNetworkInput ||
        payCfg.cryptoNetwork ||
        "TRC20"
      ).slice(0, 50);
      payload.cryptoAmount = cryptoAmountInput.slice(0, 40);
    }
    if (screenshotBase64) {
      payload.screenshotBase64 = screenshotBase64;
    }

    const depRef = db.collection("deposits").doc();
    await depRef.set(payload);

    return json(
      200,
      {
        success: true,
        depositId: depRef.id,
        amount,
        promoCode: rawPromo,
        promoBonusAmount,
        status: "PENDING",
      },
      event
    );
  } catch (err) {
    return handleError(err, event, "submitManualDeposit");
  }
};
