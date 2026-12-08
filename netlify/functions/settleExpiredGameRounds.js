const {
  HttpApiError,
  verifyIsAdmin,
  handlePreflightAndAuth,
  handleError,
  json,
} = require("./_firebase");
const { settleRoundCore, settleExpiredRoundsCore } = require("./_helpers");

exports.handler = async (event) => {
  try {
    const authCtx = await handlePreflightAndAuth(event);
    if (authCtx.earlyResponse) return authCtx.earlyResponse;

    const { db, uid, decoded, body } = authCtx;
    const roundId = String(body.roundId || "").trim();

    if (roundId) {
      const isAdmin = await verifyIsAdmin(db, decoded);
      if (!isAdmin) {
        throw new HttpApiError(
          403,
          "FORBIDDEN",
          "Only authorized admin can settle a specific round."
        );
      }

      const autoLeastPayout = Boolean(body.autoLeastPayout);
      const randomFair = Boolean(body.randomFair);
      const winningOutcome = String(body.winningOutcome || "")
        .trim()
        .toUpperCase();

      if (!autoLeastPayout && !randomFair && !winningOutcome) {
        throw new HttpApiError(
          400,
          "INVALID_ARGUMENT",
          "winningOutcome, autoLeastPayout=true, or randomFair=true is required."
        );
      }

      const settled = await settleRoundCore(db, roundId, {
        autoLeastPayout,
        randomFair,
        winningOutcome,
        actorUid: uid,
        actorEmail: decoded.email || "admin@arenora",
      });

      return json(
        200,
        {
          success: true,
          roundId,
          winningOutcome: settled.winningOutcome,
          alreadySettled: settled.alreadySettled,
        },
        event
      );
    }

    const result = await settleExpiredRoundsCore(db, Date.now(), {
      uid,
      email: decoded.email || "auto-system@arenora",
    });

    return json(200, { success: true, ...result }, event);
  } catch (err) {
    return handleError(err, event, "settleExpiredGameRounds");
  }
};
