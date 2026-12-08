const {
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
    const tournamentId = String(body.tournamentId || "").trim();
    const declaredResult = String(body.declaredResult || "")
      .trim()
      .toUpperCase();
    const cleanShot = String(body.screenshotBase64 || "").trim();

    if (!tournamentId) {
      throw new HttpApiError(400, "INVALID_ARGUMENT", "Tournament ID is required.");
    }
    if (!["WIN", "LOSS"].includes(declaredResult)) {
      throw new HttpApiError(
        400,
        "INVALID_ARGUMENT",
        "declaredResult must be WIN or LOSS."
      );
    }
    if (declaredResult === "WIN" && cleanShot.length < 30) {
      throw new HttpApiError(
        400,
        "INVALID_ARGUMENT",
        "Please upload your match result screenshot to declare WIN."
      );
    }
    if (cleanShot.length > 290000) {
      throw new HttpApiError(
        400,
        "INVALID_ARGUMENT",
        "Screenshot is too large. Please try another image."
      );
    }

    const regId = `${tournamentId}_${uid}`;
    const regRef = db.collection("tournament_registrations").doc(regId);
    const userRef = db.collection("users").doc(uid);

    const declaredAtMillis = Date.now();
    await db.runTransaction(async (tx) => {
      const [uSnap, regSnap] = await Promise.all([tx.get(userRef), tx.get(regRef)]);
      if (!uSnap.exists) {
        throw new HttpApiError(404, "USER_NOT_FOUND", "User profile missing.");
      }
      if (isUserBanned(uSnap.data())) {
        throw new HttpApiError(
          403,
          "ACCOUNT_SUSPENDED",
          "Account suspended. Contact Arenora Support."
        );
      }
      if (!regSnap.exists) {
        throw new HttpApiError(
          404,
          "NOT_REGISTERED",
          "You are not registered in this tournament."
        );
      }
      const prevDeclared = String(regSnap.get("declaredResult") || "NONE");
      if (prevDeclared !== "NONE") {
        throw new HttpApiError(
          400,
          "ALREADY_DECLARED",
          "You have already submitted your result for this match."
        );
      }

      tx.update(regRef, {
        declaredResult,
        resultScreenshotBase64: declaredResult === "WIN" ? cleanShot : "",
        declaredAtMillis,
      });
    });

    return json(
      200,
      { success: true, registrationId: regId, declaredResult, declaredAtMillis },
      event
    );
  } catch (err) {
    return handleError(err, event, "submitTournamentDeclaration");
  }
};
