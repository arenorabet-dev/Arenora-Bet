const { handlePreflightAndAuth, handleError, json } = require("./_firebase");
const { ensureActive3MinLobbiesCore } = require("./_helpers");

exports.handler = async (event) => {
  try {
    const authCtx = await handlePreflightAndAuth(event);
    if (authCtx.earlyResponse) return authCtx.earlyResponse;

    const { db } = authCtx;
    const result = await ensureActive3MinLobbiesCore(db, Date.now());
    return json(200, { success: true, ...result }, event);
  } catch (err) {
    return handleError(err, event, "ensureActiveGameLobbies");
  }
};
