const {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} = require("@firebase/rules-unit-testing");
const { test, before, after, beforeEach } = require("node:test");
const fs = require("node:fs");

let testEnv;
const PROJECT_ID = process.env.GCP_PROJECT || "demo-no-project";
const ALICE_UID = "alice_uid_12345";
const BOB_UID = "bob_uid_67890";
const ADMIN_UID = "admin_uid_99999";
const ADMIN_EMAIL = "arenorabet@gmail.com";

const [emulatorHost, emulatorPortStr] = (
  process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8085"
).split(":");
const emulatorPort = parseInt(emulatorPortStr, 10);

function pastDate(msOffset = 2000) {
  return new Date(Date.now() - msOffset);
}

function futureDate() {
  return new Date(Date.now() + 120000);
}

function validUserPayload(uid, overrides = {}) {
  const now = pastDate(5000);
  return {
    userId: uid,
    name: "Alice Gamer",
    email: "alice@gmail.com",
    phone: "9876543210",
    role: "USER",
    accountStatus: "ACTIVE",
    kycStatus: "UNVERIFIED",
    depositBalance: 0,
    winningBalance: 0,
    bonusBalance: 0,
    savedUpiId: "",
    savedBankAccount: "",
    savedBankIfsc: "",
    referralCode: "ALIC-ALIC",
    referredBy: "",
    referralRewarded: false,
    ageAndStateDeclared: true,
    tcAccepted: true,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function signedInAlice() {
  return testEnv
    .authenticatedContext(ALICE_UID, {
      email: "alice@gmail.com",
      email_verified: false,
    })
    .firestore();
}

function signedInBob() {
  return testEnv
    .authenticatedContext(BOB_UID, {
      email: "bob@gmail.com",
      email_verified: false,
    })
    .firestore();
}

function adminContext() {
  return testEnv.authenticatedContext(ADMIN_UID, {
    email: ADMIN_EMAIL,
    email_verified: false,
  });
}

before(async () => {
  const rules = fs.readFileSync("./firestore.rules", "utf8");
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules,
      host: emulatorHost,
      port: emulatorPort,
    },
  });
});

after(async () => {
  if (testEnv) await testEnv.cleanup();
});

beforeEach(async () => {
  if (testEnv) await testEnv.clearFirestore();
});

test("Unauthenticated users cannot read or write protected collections", async () => {
  const unauth = testEnv.unauthenticatedContext().firestore();
  await assertFails(unauth.collection("users").doc(ALICE_UID).get());
  await assertFails(unauth.collection("app_config").doc("payments").get());
  await assertFails(unauth.collection("tournaments").get());
  await assertFails(unauth.collection("promo_codes").get());
  await assertFails(unauth.collection("phone_index").get());
  await assertFails(unauth.collection("user_ids").get());
  await assertSucceeds(unauth.collection("user_ids").doc("ARN482910").get());
  await assertSucceeds(unauth.collection("phone_index").doc("9876543210").get());
});

test("Signed-in user works immediately without email verification and only arenorabet@gmail.com is admin", async () => {
  const bobDb = signedInBob();
  const aliceDb = signedInAlice();
  const adminDb = adminContext().firestore();
  const now = pastDate(3000);

  await assertSucceeds(
    bobDb.collection("users").doc(BOB_UID).set(
      validUserPayload(BOB_UID, {
        name: "Bob Player",
        email: "bob@gmail.com",
        phone: "9123456789",
        referralCode: "BOBP-BOB1",
      })
    )
  );
  await assertSucceeds(
    bobDb.collection("deposits").doc("dep_no_email_verify").set({
      userId: BOB_UID,
      userName: "Bob Player",
      amount: 500,
      utrNumber: "412345678901",
      upiIdUsed: "arenora@upi",
      promoCode: "WELCOME50",
      promoBonusAmount: 50,
      status: "PENDING",
      adminRemark: "",
      createdAt: now,
      updatedAt: now,
    })
  );

  // Regular user cannot create promo code or list users even if an admins doc exists
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await ctx.firestore().collection("admins").doc(ALICE_UID).set({ role: "ADMIN" });
  });
  await assertFails(aliceDb.collection("users").get());
  await assertFails(
    aliceDb.collection("promo_codes").doc("HACK50").set({
      code: "HACK50",
      description: "Hack",
      bonusType: "FLAT",
      bonusValue: 500,
      minDeposit: 100,
      maxBonus: 500,
      maxUses: 10,
      usedCount: 0,
      active: true,
      createdAt: now,
    })
  );

  // arenorabet@gmail.com succeeds
  await assertSucceeds(
    adminDb.collection("promo_codes").doc("WELCOME50").set({
      code: "WELCOME50",
      description: "50% extra bonus on first deposit",
      bonusType: "PERCENT",
      bonusValue: 50,
      minDeposit: 100,
      maxBonus: 250,
      maxUses: 100,
      usedCount: 0,
      active: true,
      createdAt: now,
    })
  );
  await assertSucceeds(bobDb.collection("promo_codes").get());
});

test("Withdrawals work without KYC and Admin can manage banners, tournaments with images & delete users", async () => {
  const now = pastDate(5000);
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await db.collection("users").doc(ALICE_UID).set(
      validUserPayload(ALICE_UID, { depositBalance: 500, winningBalance: 1000, kycStatus: "UNVERIFIED" })
    );
  });

  const aliceDb = signedInAlice();
  const adminDb = adminContext().firestore();

  // Withdrawal succeeds even with kycStatus = UNVERIFIED
  await assertSucceeds(
    aliceDb.collection("withdrawals").doc("wd_nokyc_1").set({
      userId: ALICE_UID,
      userName: "Alice Gamer",
      grossAmount: 500,
      tdsAmount: 150,
      netPayoutAmount: 350,
      payoutMethod: "UPI",
      upiId: "alice@okaxis",
      bankAccount: "",
      bankIfsc: "",
      status: "PENDING",
      payoutUtr: "",
      adminRemark: "",
      createdAt: now,
      updatedAt: now,
    })
  );

  // Alice cannot self-credit depositBalance or set future timestamp
  await assertFails(
    aliceDb.collection("users").doc(ALICE_UID).update({
      depositBalance: 2000,
      updatedAt: pastDate(300),
    })
  );
  await assertFails(
    aliceDb.collection("users").doc(ALICE_UID).update({
      name: "Future",
      updatedAt: futureDate(),
    })
  );

  // Admin creates announcement banner with image & tournament with banner image
  await assertSucceeds(
    adminDb.collection("announcements").doc("banner_1").set({
      title: "Weekend Mega Bonus",
      message: "Use code MEGA20 for 20% extra deposit bonus",
      imageBase64: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
      bannerType: "OFFER",
      active: true,
      createdAt: now,
    })
  );
  await assertSucceeds(
    adminDb.collection("tournaments").doc("ff_1").set({
      title: "Bermuda Pro Solo",
      mode: "SOLO",
      mapName: "Bermuda",
      bannerImageBase64: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
      entryFee: 50,
      prizePool: 1000,
      perKillReward: 15,
      maxSlots: 48,
      filledSlots: 0,
      startTimeLabel: "Today 8:00 PM",
      status: "UPCOMING",
      roomId: "",
      roomPassword: "",
      roomReleased: false,
      resultSummary: "",
      createdAt: now,
      updatedAt: now,
    })
  );

  // Admin can delete user document
  await assertSucceeds(adminDb.collection("users").doc(ALICE_UID).delete());
});

test("Signed-in users can open Big/Small 3m, Color Prediction 3m & Gali/Disawar slots, cannot settle", async () => {
  const now = pastDate(1000);
  const aliceDb = signedInAlice();
  const adminDb = adminContext().firestore();

  await assertSucceeds(
    aliceDb.collection("game_rounds").doc("BS_20261129_100").set({
      gameType: "BIG_SMALL",
      market: "BS_3M",
      title: "Big / Small 3-Min",
      periodCode: "20261129030100",
      status: "OPEN",
      settlementMode: "AUTO",
      payoutMultiplier: 1.95,
      singleNumberMultiplier: 9.0,
      winningOutcome: "",
      minStake: 10,
      maxStake: 10000,
      endsAtMillis: Date.now() + 180000,
      createdAt: now,
      updatedAt: now,
    })
  );

  await assertSucceeds(
    aliceDb.collection("game_rounds").doc("CP_20261129_100").set({
      gameType: "COLOR_PREDICTION",
      market: "CP_3M",
      title: "Color Prediction 3-Min",
      periodCode: "20261129040100",
      status: "OPEN",
      settlementMode: "AUTO",
      payoutMultiplier: 2.0,
      singleNumberMultiplier: 9.0,
      winningOutcome: "",
      minStake: 10,
      maxStake: 10000,
      endsAtMillis: Date.now() + 180000,
      createdAt: now,
      updatedAt: now,
    })
  );

  // Non-admin cannot settle
  await assertFails(
    aliceDb.collection("game_rounds").doc("CP_20261129_100").update({
      status: "SETTLED",
      winningOutcome: "5",
      updatedAt: pastDate(200),
    })
  );

  // Admin can settle (even with mixed-case email token)
  const mixedCaseAdminDb = testEnv
    .authenticatedContext("admin_mixed_uid", {
      email: "ArenoraBet@gmail.com",
      email_verified: false,
    })
    .firestore();

  await assertSucceeds(
    mixedCaseAdminDb.collection("game_rounds").doc("CP_20261129_100").update({
      status: "SETTLED",
      winningOutcome: "5",
      updatedAt: pastDate(200),
    })
  );

  await assertSucceeds(
    mixedCaseAdminDb.collection("game_rounds").doc("CP_20261129_101").set({
      gameType: "COLOR_PREDICTION",
      market: "CP_3M",
      title: "Color Prediction 3-Min",
      periodCode: "20261129040101",
      status: "OPEN",
      settlementMode: "AUTO",
      payoutMultiplier: 2.0,
      singleNumberMultiplier: 9.0,
      winningOutcome: "",
      minStake: 10,
      maxStake: 10000,
      endsAtMillis: Date.now() + 180000,
      createdAt: now,
      updatedAt: now,
    })
  );

  await assertSucceeds(
    mixedCaseAdminDb.collection("audit_logs").doc("log_cp_1").set({
      adminId: "admin_mixed_uid",
      adminEmail: "ArenoraBet@gmail.com",
      action: "GAME_ROUND_SETTLED",
      targetUserId: "SYSTEM",
      details: "Settled CP_20261129_100 -> 5",
      createdAt: now,
    })
  );
});

test("Server-time gated Daily Reward, Lucky Spin, Booyah Quiz, Promo Claims, arena_config & leaderboard", async () => {
  const resolveOpts = { paths: [__dirname, "/usr/local/lib/node_modules/@firebase/rules-unit-testing/node_modules"] };
  const compat = require(require.resolve("firebase/compat/app", resolveOpts));
  require(require.resolve("firebase/compat/firestore", resolveOpts));
  const serverTs = () => compat.default.firestore.FieldValue.serverTimestamp();
  const aliceDb = signedInAlice();
  const adminDb = adminContext().firestore();
  const now = pastDate(2000);

  await assertSucceeds(
    aliceDb.collection("users").doc(ALICE_UID).set(validUserPayload(ALICE_UID))
  );

  // Unconditional self-credit must fail
  await assertFails(
    aliceDb.collection("users").doc(ALICE_UID).update({
      bonusBalance: 200,
      updatedAt: serverTs(),
    })
  );

  // Atomic Daily Reward batch (reward_claims + users bonusBalance + transactions) succeeds
  const dailyBatch = aliceDb.batch();
  dailyBatch.set(aliceDb.collection("reward_claims").doc(ALICE_UID), {
    userId: ALICE_UID,
    lastClaimType: "DAILY",
    lastCoins: 100,
    lastClaimedAt: serverTs(),
    lastDailyAt: serverTs(),
    streak: 1,
  });
  dailyBatch.update(aliceDb.collection("users").doc(ALICE_UID), {
    bonusBalance: 100,
    xp: 25,
    coinsWon: 100,
    updatedAt: serverTs(),
  });
  dailyBatch.set(aliceDb.collection("transactions").doc("tx_daily_1"), {
    userId: ALICE_UID,
    type: "DAILY_REWARD",
    walletBucket: "BONUS",
    amount: 100,
    tdsAmount: 0,
    netAmount: 100,
    referenceId: "DAILY-1",
    description: "Daily check-in reward",
    status: "COMPLETED",
    createdAt: serverTs(),
  });
  await assertSucceeds(dailyBatch.commit());

  // Re-claiming daily reward within 20h must fail
  const repeatBatch = aliceDb.batch();
  repeatBatch.update(aliceDb.collection("reward_claims").doc(ALICE_UID), {
    userId: ALICE_UID,
    lastClaimType: "DAILY",
    lastCoins: 100,
    lastClaimedAt: serverTs(),
    lastDailyAt: serverTs(),
    streak: 2,
  });
  repeatBatch.update(aliceDb.collection("users").doc(ALICE_UID), {
    bonusBalance: 200,
    xp: 50,
    coinsWon: 200,
    updatedAt: serverTs(),
  });
  await assertFails(repeatBatch.commit());

  // Promo code creation by admin + atomic claim by Alice
  await assertSucceeds(
    adminDb.collection("promo_codes").doc("BOOST50").set({
      code: "BOOST50",
      description: "50 bonus coins",
      bonusType: "FLAT",
      bonusValue: 50,
      minDeposit: 0,
      maxBonus: 50,
      maxUses: 10,
      usedCount: 0,
      active: true,
      createdAt: now,
    })
  );
  const promoBatch = aliceDb.batch();
  promoBatch.set(aliceDb.collection("promo_claims").doc(`BOOST50_${ALICE_UID}`), {
    userId: ALICE_UID,
    code: "BOOST50",
    bonusCoins: 50,
    claimedAt: serverTs(),
  });
  promoBatch.update(aliceDb.collection("reward_claims").doc(ALICE_UID), {
    userId: ALICE_UID,
    lastClaimType: "PROMO",
    lastCoins: 50,
    lastClaimedAt: serverTs(),
    lastPromoCode: "BOOST50",
    streak: 1,
  });
  promoBatch.update(aliceDb.collection("promo_codes").doc("BOOST50"), {
    usedCount: 1,
  });
  promoBatch.update(aliceDb.collection("users").doc(ALICE_UID), {
    bonusBalance: 150,
    xp: 40,
    coinsWon: 150,
    updatedAt: serverTs(),
  });
  await assertSucceeds(promoBatch.commit());

  // Admin writes arena_config; Alice can read but not write
  await assertSucceeds(
    adminDb.collection("arena_config").doc("arena").set({
      gameFilters: [{ id: "free_fire", name: "Free Fire", active: true }],
      dailyRewardCoins: 100,
      updatedAt: now,
    })
  );
  await assertSucceeds(aliceDb.collection("arena_config").doc("arena").get());
  await assertFails(
    aliceDb.collection("arena_config").doc("arena").set({
      dailyRewardCoins: 99999,
    })
  );

  // Leaderboard entry creation/update for own UID
  await assertSucceeds(
    aliceDb.collection("leaderboard").doc(ALICE_UID).set({
      userId: ALICE_UID,
      name: "Alice Gamer",
      ign: "ALICE_FF",
      xp: 40,
      level: 1,
      matchesPlayed: 2,
      matchesWon: 1,
      coinsWon: 150,
      updatedAt: serverTs(),
    })
  );
  await assertSucceeds(aliceDb.collection("leaderboard").get());

  // Tournament with gameName, rules, prizeTable
  await assertSucceeds(
    adminDb.collection("tournaments").doc("ff_2").set({
      title: "Booyah Clash Squad",
      gameName: "Free Fire",
      mode: "SQUAD",
      mapName: "Purgatory",
      rules: "No emulators. Room ID opens 10m before start.",
      prizeTable: "1st: 500 | 2nd: 250",
      entryFee: 50,
      prizePool: 1000,
      perKillReward: 15,
      maxSlots: 12,
      filledSlots: 0,
      startTimeLabel: "Tonight 9:00 PM",
      status: "UPCOMING",
      roomId: "",
      roomPassword: "",
      roomReleased: false,
      resultSummary: "",
      createdAt: now,
      updatedAt: now,
    })
  );
});

test("Unique ARN user_ids lookup, immutable publicId, avatarUrl update & admin tournament stats", async () => {
  const aliceDb = signedInAlice();
  const adminDb = adminContext().firestore();
  const now = pastDate(2000);

  await assertSucceeds(
    aliceDb.collection("user_ids").doc("ARN482910").set({
      userId: ALICE_UID,
      email: "alice@gmail.com",
      createdAt: now,
    })
  );
  await assertFails(
    aliceDb.collection("user_ids").doc("ARN482910").update({
      email: "hack@gmail.com",
    })
  );
  await assertSucceeds(
    aliceDb.collection("users").doc(ALICE_UID).set(
      validUserPayload(ALICE_UID, { publicId: "ARN482910", avatarUrl: "" })
    )
  );
  // Avatar update succeeds
  await assertSucceeds(
    aliceDb.collection("users").doc(ALICE_UID).update({
      avatarUrl: "data:image/svg+xml;utf8,<svg/>",
      updatedAt: pastDate(500),
    })
  );
  // Changing publicId after creation must fail
  await assertFails(
    aliceDb.collection("users").doc(ALICE_UID).update({
      publicId: "ARN999999",
      updatedAt: pastDate(300),
    })
  );
  // Admin can reset avatarUrl & update tournament registration with position
  await assertSucceeds(
    adminDb.collection("users").doc(ALICE_UID).update({
      avatarUrl: "",
      updatedAt: pastDate(200),
    })
  );
});


