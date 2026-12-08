const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const ENDPOINTS = [
  "placeGameBet",
  "ensureActiveGameLobbies",
  "settleExpiredGameRounds",
  "joinTournament",
  "submitTournamentDeclaration",
  "submitManualDeposit",
  "requestManualWithdrawal",
  "adminVerifyDeposit",
  "adminProcessWithdrawal",
  "adminCreditWallet",
  "adminSetTournamentResult",
  "adminBanUser",
  "claimReward",
];

const helpers = require("./functions/_helpers");

test("All 13 Netlify Functions and multi-site wrapper bridges export valid handlers and handle CORS preflight + method/auth checks", async () => {
  for (const name of ENDPOINTS) {
    const fn = require(path.join(__dirname, "functions", `${name}.js`));
    const userBridge = require(path.join(
      __dirname,
      "..",
      "user-pwa",
      "netlify",
      "functions",
      `${name}.js`
    ));
    const adminBridge = require(path.join(
      __dirname,
      "..",
      "admin-pwa",
      "netlify",
      "functions",
      `${name}.js`
    ));

    assert.equal(typeof fn.handler, "function", `${name} must export handler`);
    assert.equal(
      typeof userBridge.handler,
      "function",
      `user-pwa wrapper ${name} must export handler`
    );
    assert.equal(
      typeof adminBridge.handler,
      "function",
      `admin-pwa wrapper ${name} must export handler`
    );

    const optRes = await fn.handler({
      httpMethod: "OPTIONS",
      headers: { origin: "https://arenora.netlify.app" },
    });
    assert.equal(optRes.statusCode, 204);
    assert.equal(
      optRes.headers["Access-Control-Allow-Origin"],
      "https://arenora.netlify.app"
    );

    const getRes = await fn.handler({
      httpMethod: "GET",
      headers: { origin: "https://localhost" },
    });
    assert.equal(getRes.statusCode, 405);

    const unauthRes = await fn.handler({
      httpMethod: "POST",
      headers: { origin: "https://arenora.netlify.app" },
      body: "{}",
    });
    assert.equal(unauthRes.statusCode, 401);
    const parsed = JSON.parse(unauthRes.body);
    assert.equal(parsed.error, "UNAUTHENTICATED");
    assert.ok(typeof parsed.message === "string" && parsed.message.length > 0);
  }
});

test("Real INR 3-bucket deduction prioritizes 25% bonus, then deposit, then winning", () => {
  const res = helpers.deductRealInrBuckets(
    { depositBalance: 200, winningBalance: 100, bonusBalance: 100 },
    100
  );
  assert.ok(res !== null);
  assert.equal(res.useBonus, 25);
  assert.equal(res.useDeposit, 75);
  assert.equal(res.useWinning, 0);
  assert.equal(res.nextBonus, 75);
  assert.equal(res.nextDeposit, 125);
  assert.equal(res.nextWinning, 100);
  assert.equal(res.primaryBucket, "DEPOSIT");

  const winFallback = helpers.deductRealInrBuckets(
    { depositBalance: 0, winningBalance: 150, bonusBalance: 0 },
    100
  );
  assert.ok(winFallback !== null);
  assert.equal(winFallback.useWinning, 100);
  assert.equal(winFallback.nextWinning, 50);
  assert.equal(winFallback.primaryBucket, "WINNING");

  const insufficient = helpers.deductRealInrBuckets(
    { depositBalance: 10, winningBalance: 10, bonusBalance: 10 },
    50
  );
  assert.equal(insufficient, null);
});

test("Game outcome evaluators cover Big/Small, Color Win (incl. 0/5 Violet), and Gali/Disawar Jodi", () => {
  assert.equal(helpers.evaluateGameHit("BIG_SMALL", "BIG", "7", "BIG", []), true);
  assert.equal(helpers.evaluateGameHit("BIG_SMALL", "SMALL", "7", "BIG", []), false);
  assert.equal(helpers.evaluateGameHit("BIG_SMALL", "7", "7", "BIG", []), true);

  assert.equal(
    helpers.evaluateGameHit("COLOR_PREDICTION", "GREEN", "5", "", ["GREEN", "VIOLET"]),
    true
  );
  assert.equal(
    helpers.evaluateGameHit("COLOR_PREDICTION", "VIOLET", "5", "", ["GREEN", "VIOLET"]),
    true
  );
  assert.equal(
    helpers.evaluateGameHit("COLOR_PREDICTION", "RED", "0", "", ["RED", "VIOLET"]),
    true
  );
  assert.equal(
    helpers.evaluateGameHit("COLOR_PREDICTION", "VIOLET", "0", "", ["RED", "VIOLET"]),
    true
  );
  assert.equal(
    helpers.evaluateGameHit("COLOR_PREDICTION", "GREEN", "2", "", ["RED"]),
    false
  );

  assert.equal(helpers.evaluateGameHit("NUMBER_DRAW", "7", "07", "", []), true);
  assert.equal(helpers.evaluateGameHit("NUMBER_DRAW", "07", "07", "", []), true);
  assert.equal(helpers.evaluateGameHit("NUMBER_DRAW", "08", "07", "", []), false);
});

test("ARN masking and lobby builders produce valid deterministic formats", () => {
  assert.equal(helpers.maskArnId("ARN482910", "uid1"), "ARN***910");
  assert.match(helpers.maskArnId("", "uid_987"), /^ARN\*\*\*[0-9]{3}$/);

  const built = helpers.buildLobbySpecs(Date.now());
  assert.ok(typeof built.slotKey === "string" && built.slotKey.length > 0);
  assert.equal(built.specs.length, 4);
  assert.ok(built.specs.some((l) => l.gameType === "BIG_SMALL" && l.endsAtMillis > 0));
  assert.ok(built.specs.some((l) => l.gameType === "COLOR_PREDICTION" && l.endsAtMillis > 0));
  assert.ok(built.specs.some((l) => l.market === "GALI"));
  assert.ok(built.specs.some((l) => l.market === "DISAWAR"));
});
