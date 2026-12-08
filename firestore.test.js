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
  // Direct client deposit creation is blocked (must go through submitManualDeposit Netlify Function)
  await assertFails(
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
  // Server/Admin writes deposit & Bob can read his own deposit
  await assertSucceeds(
    adminDb.collection("deposits").doc("dep_no_email_verify").set({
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
  await assertSucceeds(bobDb.collection("deposits").doc("dep_no_email_verify").get());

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

test("Direct client withdrawals are blocked while Admin/Server writes work and Admin can manage banners, tournaments & delete users", async () => {
  const now = pastDate(5000);
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await db.collection("users").doc(ALICE_UID).set(
      validUserPayload(ALICE_UID, { depositBalance: 500, winningBalance: 1000, kycStatus: "UNVERIFIED" })
    );
  });

  const aliceDb = signedInAlice();
  const adminDb = adminContext().firestore();

  // Direct client withdrawal creation is blocked (must go through requestManualWithdrawal Netlify Function)
  await assertFails(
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
  // Server/Admin writes withdrawal without KYC & Alice can read it
  await assertSucceeds(
    adminDb.collection("withdrawals").doc("wd_nokyc_1").set({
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
  await assertSucceeds(aliceDb.collection("withdrawals").doc("wd_nokyc_1").get());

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

test("Only Admin/Server can create or settle game_rounds; non-admins can read but cannot write", async () => {
  const now = pastDate(1000);
  const aliceDb = signedInAlice();
  const adminDb = adminContext().firestore();

  // Regular user cannot create or modify game_rounds (must run via ensureActiveGameLobbies)
  await assertFails(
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
    adminDb.collection("game_rounds").doc("CP_20261129_100").set({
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
  await assertSucceeds(aliceDb.collection("game_rounds").doc("CP_20261129_100").get());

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

test("Client cannot self-credit rewards/promo/leaderboard stats; server/admin writes & profile-only leaderboard updates succeed", async () => {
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

  // Direct self-credit & direct reward_claims / promo_claims client writes must fail
  await assertFails(
    aliceDb.collection("users").doc(ALICE_UID).update({
      bonusBalance: 200,
      updatedAt: serverTs(),
    })
  );
  await assertFails(
    aliceDb.collection("reward_claims").doc(ALICE_UID).set({
      userId: ALICE_UID,
      lastClaimType: "DAILY",
      lastCoins: 100,
      lastClaimedAt: serverTs(),
      lastDailyAt: serverTs(),
      streak: 1,
    })
  );
  await assertFails(
    aliceDb.collection("transactions").doc("tx_daily_client").set({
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
    })
  );

  // Locks & idempotency internal collections are completely blocked to clients
  await assertFails(aliceDb.collection("locks").doc("lobby_sync").get());
  await assertFails(aliceDb.collection("bet_idempotency").doc(`${ALICE_UID}_k1`).get());
  await assertFails(aliceDb.collection("bet_idempotency").doc(`${ALICE_UID}_k1`).set({ uid: ALICE_UID }));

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

  // Leaderboard: Alice CANNOT create with inflated stats, CAN create with zero stats & update profile fields only
  await assertFails(
    aliceDb.collection("leaderboard").doc(ALICE_UID).set({
      userId: ALICE_UID,
      name: "Alice Gamer",
      ign: "ALICE_FF",
      xp: 999,
      level: 5,
      matchesPlayed: 10,
      matchesWon: 8,
      coinsWon: 5000,
      updatedAt: serverTs(),
    })
  );
  await assertSucceeds(
    aliceDb.collection("leaderboard").doc(ALICE_UID).set({
      userId: ALICE_UID,
      name: "Alice Gamer",
      ign: "ALICE_FF",
      xp: 0,
      level: 1,
      matchesPlayed: 0,
      matchesWon: 0,
      coinsWon: 0,
      updatedAt: serverTs(),
    })
  );
  await assertSucceeds(
    aliceDb.collection("leaderboard").doc(ALICE_UID).update({
      ign: "ALICE_PRO",
      updatedAt: serverTs(),
    })
  );
  await assertFails(
    aliceDb.collection("leaderboard").doc(ALICE_UID).update({
      coinsWon: 1000,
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

test("Platform config public read, dynamic admins/primary email, & profileLocked immutability", async () => {
  const unauth = testEnv.unauthenticatedContext().firestore();
  const aliceDb = signedInAlice();
  const adminDb = adminContext().firestore();
  const now = pastDate(2000);

  // Admin writes platform config; unauthenticated user can read platform config only
  await assertSucceeds(
    adminDb.collection("app_config").doc("platform").set({
      apkUrl: "https://arenora.netlify.app/arenora-bet.apk",
      apkVersion: "1.0.2",
      apkReleaseNotes: "Festival Update",
      festivalTheme: "DIWALI",
      festivalBannerText: "Happy Diwali from Arenora!",
      updatedAt: now,
    })
  );
  await assertSucceeds(unauth.collection("app_config").doc("platform").get());
  await assertFails(
    aliceDb.collection("app_config").doc("platform").update({ festivalTheme: "HOLI", updatedAt: pastDate(100) })
  );

  // Dynamic admin email in admins/primary
  await assertFails(aliceDb.collection("admins").doc("primary").get());
  await assertSucceeds(
    adminDb.collection("admins").doc("primary").set({
      email: "newadmin@arenora.test",
      updatedAt: now,
    })
  );
  const rotatedAdminDb = testEnv
    .authenticatedContext("rotated_admin_uid", {
      email: "newadmin@arenora.test",
      email_verified: false,
    })
    .firestore();
  await assertSucceeds(rotatedAdminDb.collection("admins").doc("primary").get());

  // profileLocked allows phone update, blocks IGN/UID/name/avatar changes
  await assertSucceeds(
    aliceDb.collection("users").doc(ALICE_UID).set(
      validUserPayload(ALICE_UID, {
        ffIgn: "ALICE_PRO",
        ffUid: "123456789",
        profileLocked: true,
      })
    )
  );
  await assertSucceeds(
    aliceDb.collection("users").doc(ALICE_UID).update({
      phone: "9988776655",
      updatedAt: pastDate(500),
    })
  );
  await assertFails(
    aliceDb.collection("users").doc(ALICE_UID).update({
      ffIgn: "HACKED_IGN",
      updatedAt: pastDate(400),
    })
  );
  await assertFails(
    aliceDb.collection("users").doc(ALICE_UID).update({
      profileLocked: false,
      updatedAt: pastDate(400),
    })
  );
  // Admin can unlock and update IGN
  await assertSucceeds(
    rotatedAdminDb.collection("users").doc(ALICE_UID).update({
      profileLocked: false,
      ffIgn: "ALICE_NEW",
      updatedAt: pastDate(300),
    })
  );
});

test("Tournament result declarations, notifications, masked public_activity & device_accounts cap", async () => {
  const aliceDb = signedInAlice();
  const bobDb = signedInBob();
  const adminDb = adminContext().firestore();
  const now = pastDate(2000);

  await assertSucceeds(aliceDb.collection("users").doc(ALICE_UID).set(validUserPayload(ALICE_UID)));
  await assertSucceeds(
    adminDb.collection("tournaments").doc("ff_decl_1").set({
      title: "Clash Finals",
      mode: "SOLO",
      mapName: "Bermuda",
      entryFee: 50,
      prizePool: 1000,
      perKillReward: 10,
      maxSlots: 24,
      filledSlots: 1,
      startTimeLabel: "Live Now",
      status: "ENDED",
      roomId: "123456",
      roomPassword: "999",
      roomReleased: true,
      resultSummary: "",
      createdAt: now,
      updatedAt: now,
    })
  );
  // Direct client tournament registration / declaration mutation is blocked (runs via joinTournament & submitTournamentDeclaration Netlify Functions)
  await assertFails(
    aliceDb.collection("tournament_registrations").doc(`ff_decl_1_${ALICE_UID}`).set({
      tournamentId: "ff_decl_1",
      userId: ALICE_UID,
      userName: "Alice Gamer",
      ign: "ALICE_FF",
      uid: "12345678",
      entryFeePaid: 50,
      kills: 0,
      prizeWon: 0,
      declaredResult: "NONE",
      createdAt: now,
    })
  );
  await assertSucceeds(
    adminDb.collection("tournament_registrations").doc(`ff_decl_1_${ALICE_UID}`).set({
      tournamentId: "ff_decl_1",
      userId: ALICE_UID,
      userName: "Alice Gamer",
      ign: "ALICE_FF",
      uid: "12345678",
      entryFeePaid: 50,
      kills: 0,
      prizeWon: 0,
      declaredResult: "NONE",
      createdAt: now,
    })
  );
  await assertFails(
    aliceDb.collection("tournament_registrations").doc(`ff_decl_1_${ALICE_UID}`).update({
      declaredResult: "WIN",
      resultScreenshotBase64: "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/",
      declaredAtMillis: Date.now(),
    })
  );
  // Admin can mark FALSE_CLAIM
  await assertSucceeds(
    adminDb.collection("tournament_registrations").doc(`ff_decl_1_${ALICE_UID}`).update({
      verificationStatus: "FALSE_CLAIM",
    })
  );

  // Notifications: admin creates personal + broadcast, user reads & marks personal read only
  await assertSucceeds(
    adminDb.collection("notifications").doc("n_alice").set({
      userId: ALICE_UID,
      title: "Winner Credited",
      body: "₹500 added to wallet!",
      type: "TOURNAMENT_WIN",
      read: false,
      createdAt: now,
    })
  );
  await assertSucceeds(
    adminDb.collection("notifications").doc("n_all").set({
      userId: "ALL",
      title: "Maintenance Notice",
      body: "New rooms opening at 8 PM.",
      type: "ANNOUNCEMENT",
      read: false,
      createdAt: now,
    })
  );
  await assertSucceeds(aliceDb.collection("notifications").doc("n_alice").get());
  await assertSucceeds(aliceDb.collection("notifications").doc("n_all").get());
  await assertSucceeds(aliceDb.collection("notifications").doc("n_alice").update({ read: true }));
  await assertFails(aliceDb.collection("notifications").doc("n_all").update({ read: true }));
  await assertFails(bobDb.collection("notifications").doc("n_alice").get());

  // Masked public_activity: client cannot create directly; Admin SDK creates valid masked feed & users can read
  await assertFails(
    aliceDb.collection("public_activity").doc("act_bad").set({
      maskedId: "ARN***123",
      actionText: "alice@gmail.com won ₹500",
      amountInr: 500,
      category: "TOURNAMENT",
      createdAt: now,
    })
  );
  await assertFails(
    aliceDb.collection("public_activity").doc("act_client_tourney").set({
      maskedId: "ARN***123",
      actionText: "joined Bermuda Pro Solo",
      amountInr: 50,
      category: "TOURNAMENT",
      createdAt: now,
    })
  );
  await assertSucceeds(
    adminDb.collection("public_activity").doc("act_admin_game").set({
      maskedId: "ARN***123",
      actionText: "placed ₹100 on Big / Small 3-Min (BIG)",
      amountInr: 100,
      category: "GAME",
      createdAt: now,
    })
  );
  await assertSucceeds(aliceDb.collection("public_activity").doc("act_admin_game").get());

  // Device account cap (< 3 accounts per device)
  await assertSucceeds(
    aliceDb.collection("device_accounts").doc("dev_hash_1").set({
      accountCount: 1,
      userIds: [ALICE_UID],
      updatedAt: now,
    })
  );
  await assertSucceeds(
    bobDb.collection("device_accounts").doc("dev_hash_1").update({
      accountCount: 2,
      userIds: [ALICE_UID, BOB_UID],
      updatedAt: pastDate(500),
    })
  );
  const charlieDb = testEnv.authenticatedContext("charlie_uid", { email: "charlie@gmail.com" }).firestore();
  const daveDb = testEnv.authenticatedContext("dave_uid", { email: "dave@gmail.com" }).firestore();
  await assertSucceeds(
    charlieDb.collection("device_accounts").doc("dev_hash_1").update({
      accountCount: 3,
      userIds: [ALICE_UID, BOB_UID, "charlie_uid"],
      updatedAt: pastDate(300),
    })
  );
  await assertFails(
    daveDb.collection("device_accounts").doc("dev_hash_1").update({
      accountCount: 4,
      userIds: [ALICE_UID, BOB_UID, "charlie_uid", "dave_uid"],
      updatedAt: pastDate(100),
    })
  );
});

test("Banned accounts are blocked from bets/deposits/withdrawals/tournaments but can file appeal tickets", async () => {
  const aliceDb = signedInAlice();
  const claimAdminDb = testEnv
    .authenticatedContext("claim_admin_uid", { email: "ops@arenora.test", admin: true })
    .firestore();
  const now = pastDate(2000);

  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await db.collection("users").doc(ALICE_UID).set(
      validUserPayload(ALICE_UID, {
        accountStatus: "BANNED",
        banReason: "3x false claims",
        depositBalance: 500,
        winningBalance: 500,
      })
    );
    await db.collection("game_rounds").doc("BS_BAN_1").set({
      gameType: "BIG_SMALL",
      market: "BS_3M",
      title: "Big / Small 3-Min",
      periodCode: "20261206030001",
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
    });
  });

  // Custom claim admin=true succeeds
  await assertSucceeds(claimAdminDb.collection("users").get());

  // Banned user is blocked from bets, deposits, withdrawals
  await assertFails(
    aliceDb.collection("game_entries").doc("bet_banned_1").set({
      userId: ALICE_UID,
      roundId: "BS_BAN_1",
      gameType: "BIG_SMALL",
      selection: "BIG",
      stake: 50,
      potentialPayout: 97.5,
      status: "OPEN",
      payout: 0,
      createdAt: now,
    })
  );
  await assertFails(
    aliceDb.collection("deposits").doc("dep_banned_1").set({
      userId: ALICE_UID,
      userName: "Alice Gamer",
      amount: 200,
      utrNumber: "412345678902",
      upiIdUsed: "arenora@upi",
      status: "PENDING",
      adminRemark: "",
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertFails(
    aliceDb.collection("withdrawals").doc("wd_banned_1").set({
      userId: ALICE_UID,
      userName: "Alice Gamer",
      grossAmount: 200,
      tdsAmount: 60,
      netPayoutAmount: 140,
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

  // Banned user CAN submit a ban appeal ticket
  await assertSucceeds(
    aliceDb.collection("support_tickets").doc("appeal_banned_1").set({
      userId: ALICE_UID,
      userName: "Alice Gamer",
      category: "APPEAL",
      referenceId: ALICE_UID,
      subject: "Ban Appeal",
      message: "Please review my account restriction.",
      status: "OPEN",
      adminReply: "",
      createdAt: now,
      updatedAt: now,
    })
  );
});

test("Atomic signup + real-money betting on Color Win, Big/Small & Gali succeeds without 1000-expression errors", async () => {
  const resolveOpts = { paths: [__dirname, "/usr/local/lib/node_modules/@firebase/rules-unit-testing/node_modules"] };
  const compat = require(require.resolve("firebase/compat/app", resolveOpts));
  require(require.resolve("firebase/compat/firestore", resolveOpts));
  const serverTs = () => compat.default.firestore.FieldValue.serverTimestamp();

  const aliceDb = signedInAlice();
  const bobDb = signedInBob();
  const adminDb = adminContext().firestore();
  const now = pastDate(2000);

  // 1. Atomic signup transaction (users + phone_index + user_ids + referral_codes + device_accounts + leaderboard)
  const signupBatch = aliceDb.batch();
  signupBatch.set(aliceDb.collection("device_accounts").doc("dev_aabbcc11"), {
    accountCount: 1,
    userIds: [ALICE_UID],
    updatedAt: serverTs(),
  });
  signupBatch.set(aliceDb.collection("phone_index").doc("9876543210"), {
    userId: ALICE_UID,
    email: "alice@gmail.com",
    createdAt: serverTs(),
  });
  signupBatch.set(aliceDb.collection("user_ids").doc("ARN112233"), {
    userId: ALICE_UID,
    email: "alice@gmail.com",
    createdAt: serverTs(),
  });
  signupBatch.set(aliceDb.collection("referral_codes").doc("ARALIC123"), {
    userId: ALICE_UID,
    code: "ARALIC123",
    createdAt: serverTs(),
  });
  signupBatch.set(aliceDb.collection("users").doc(ALICE_UID), {
    userId: ALICE_UID,
    publicId: "ARN112233",
    name: "Alice Gamer",
    email: "alice@gmail.com",
    phone: "+919876543210",
    avatarUrl: "",
    role: "USER",
    accountStatus: "ACTIVE",
    banReason: "",
    wrongClaims: 0,
    profileLocked: false,
    deviceId: "dev_aabbcc11",
    kycStatus: "UNVERIFIED",
    depositBalance: 0,
    winningBalance: 0,
    bonusBalance: 0,
    savedUpiId: "",
    savedBankAccount: "",
    savedBankIfsc: "",
    ffIgn: "",
    ffUid: "",
    xp: 0,
    matchesPlayed: 0,
    matchesWon: 0,
    totalKills: 0,
    coinsWon: 0,
    weeklyWinnings: 0,
    weeklyKills: 0,
    weekKey: "2026-W49",
    favoriteTournaments: [],
    referralCode: "ARALIC123",
    referredBy: "",
    referralRewarded: false,
    ageAndStateDeclared: true,
    tcAccepted: true,
    createdAt: serverTs(),
    updatedAt: serverTs(),
  });
  signupBatch.set(aliceDb.collection("leaderboard").doc(ALICE_UID), {
    userId: ALICE_UID,
    publicId: "ARN112233",
    name: "Alice Gamer",
    avatarUrl: "",
    ign: "",
    ffUid: "",
    xp: 0,
    level: 1,
    matchesPlayed: 0,
    matchesWon: 0,
    totalKills: 0,
    coinsWon: 0,
    weeklyWinnings: 0,
    weeklyKills: 0,
    weekKey: "2026-W49",
    updatedAt: serverTs(),
  });
  await assertSucceeds(signupBatch.commit());

  // 2. Seed wallet balances via admin and open rounds (Color Win, Big/Small, Gali)
  await assertSucceeds(
    adminDb.collection("users").doc(ALICE_UID).update({
      depositBalance: 500,
      bonusBalance: 100,
      updatedAt: pastDate(1000),
    })
  );
  await assertSucceeds(
    adminDb.collection("game_rounds").doc("CP_20261206_10").set({
      gameType: "COLOR_PREDICTION",
      market: "CP_3M",
      title: "Color Win 3-Min",
      periodCode: "20261206040010",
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
    adminDb.collection("game_rounds").doc("GALI_20261206").set({
      gameType: "NUMBER_DRAW",
      market: "GALI",
      title: "Gali Super Jodi",
      periodCode: "GALI-06DEC",
      status: "OPEN",
      settlementMode: "AUTO",
      payoutMultiplier: 90.0,
      singleNumberMultiplier: 9.0,
      winningOutcome: "",
      minStake: 10,
      maxStake: 10000,
      createdAt: now,
      updatedAt: now,
    })
  );

  // 3. Regular client cannot forge game_entries, GAME_ENTRY transactions, balance deductions, or xp spoofing
  await assertFails(
    aliceDb.collection("game_entries").doc("forged_bet_1").set({
      userId: ALICE_UID,
      roundId: "CP_20261206_10",
      gameType: "COLOR_PREDICTION",
      market: "CP_3M",
      selection: "GREEN",
      stake: 100,
      potentialPayout: 200,
      status: "OPEN",
      payout: 0,
      createdAt: serverTs(),
    })
  );
  await assertFails(
    aliceDb.collection("transactions").doc("forged_tx_1").set({
      userId: ALICE_UID,
      type: "GAME_ENTRY",
      walletBucket: "DEPOSIT",
      amount: 100,
      tdsAmount: 0,
      netAmount: 100,
      referenceId: "20261206040010",
      description: "Forged GAME_ENTRY",
      status: "COMPLETED",
      createdAt: serverTs(),
    })
  );
  await assertFails(
    aliceDb.collection("users").doc(ALICE_UID).update({
      depositBalance: 420,
      winningBalance: 0,
      bonusBalance: 80,
      dailyBetDate: "2026-12-06",
      dailyBetTotal: 100,
      updatedAt: serverTs(),
    })
  );
  await assertFails(
    aliceDb.collection("users").doc(ALICE_UID).update({
      depositBalance: 450,
      winningBalance: 0,
      bonusBalance: 100,
      xp: 25,
      matchesPlayed: 1,
      updatedAt: serverTs(),
    })
  );

  // 4. Legitimate client Action 1 (profile / IGN / phone update) succeeds
  await assertSucceeds(
    aliceDb.collection("users").doc(ALICE_UID).update({
      ffIgn: "ALICE_PRO",
      ffUid: "123456789",
      updatedAt: serverTs(),
    })
  );

  // 5. Server/Admin writes (Netlify Functions Admin SDK equivalent) + owner read & cross-user isolation
  await assertSucceeds(
    adminDb.collection("users").doc(ALICE_UID).update({
      depositBalance: 370,
      winningBalance: 0,
      bonusBalance: 80,
      xp: 35,
      matchesPlayed: 2,
      dailyBetDate: "2026-12-06",
      dailyBetTotal: 100,
      updatedAt: pastDate(500),
    })
  );
  await assertSucceeds(
    adminDb.collection("game_entries").doc("bet_cp_1").set({
      userId: ALICE_UID,
      roundId: "CP_20261206_10",
      gameType: "COLOR_PREDICTION",
      market: "CP_3M",
      selection: "GREEN",
      stake: 100,
      potentialPayout: 200,
      status: "OPEN",
      payout: 0,
      createdAt: now,
    })
  );
  await assertSucceeds(
    adminDb.collection("transactions").doc("tx_cp_1").set({
      userId: ALICE_UID,
      type: "GAME_ENTRY",
      walletBucket: "DEPOSIT",
      amount: 100,
      tdsAmount: 0,
      netAmount: 100,
      referenceId: "20261206040010",
      description: "Color Win 3-Min: Pick #GREEN (Potential ₹200)",
      status: "COMPLETED",
      createdAt: now,
    })
  );
  await assertSucceeds(
    adminDb.collection("public_activity").doc("act_cp_1").set({
      maskedId: "ARN***233",
      actionText: "placed ₹100 on Color Win 3-Min (GREEN)",
      amountInr: 100,
      category: "GAME",
      createdAt: now,
    })
  );

  await assertSucceeds(aliceDb.collection("game_entries").doc("bet_cp_1").get());
  await assertSucceeds(aliceDb.collection("transactions").doc("tx_cp_1").get());
  await assertSucceeds(aliceDb.collection("public_activity").doc("act_cp_1").get());

  await assertFails(bobDb.collection("users").doc(ALICE_UID).get());
  await assertFails(bobDb.collection("game_entries").doc("bet_cp_1").get());
  await assertFails(bobDb.collection("transactions").doc("tx_cp_1").get());
  await assertFails(
    aliceDb.collection("users").doc(ALICE_UID).update({
      depositBalance: 9999,
      winningBalance: 0,
      bonusBalance: 80,
      updatedAt: serverTs(),
    })
  );
});

test("Admin Themes, APK & Alerts permissions work for primary, role=ADMIN, and claim admins; blocked for players", async () => {
  const aliceDb = signedInAlice();
  const roleAdminUid = "role_admin_uid_1";
  const roleAdminDb = testEnv
    .authenticatedContext(roleAdminUid, { email: "roleadmin@arenora.test" })
    .firestore();
  const now = pastDate(2000);

  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await db.collection("users").doc(roleAdminUid).set(
      validUserPayload(roleAdminUid, {
        name: "Role Admin",
        email: "roleadmin@arenora.test",
        role: "ADMIN",
      })
    );
  });

  // Non-admin player cannot write platform config, notifications, or audit_logs
  await assertFails(
    aliceDb.collection("app_config").doc("platform").set({
      apkUrl: "https://evil.test/app.apk",
      festivalTheme: "DIWALI",
      updatedAt: now,
    })
  );
  await assertFails(
    aliceDb.collection("notifications").doc("bad_notif").set({
      userId: "ALL",
      title: "Fake Alert",
      body: "Unauthorized",
      type: "ANNOUNCEMENT",
      read: false,
      createdAt: now,
    })
  );
  await assertFails(
    aliceDb.collection("audit_logs").doc("bad_log").set({
      adminId: ALICE_UID,
      adminEmail: "alice@gmail.com",
      action: "TEST",
      targetUserId: "SYSTEM",
      details: "Unauthorized",
      createdAt: now,
    })
  );

  // role=ADMIN user CAN save platform theme/APK config, send notifications, and log audits
  await assertSucceeds(
    roleAdminDb.collection("app_config").doc("platform").set({
      apkUrl: "https://arenora.netlify.app/arenora-bet.apk",
      apkVersion: "1.0.5",
      apkReleaseNotes: "Updated APK",
      festivalTheme: "HOLI",
      festivalStartAt: "",
      festivalEndAt: "",
      festivalBannerText: "Happy Holi!",
      updatedAt: now,
    })
  );
  await assertSucceeds(
    roleAdminDb.collection("notifications").doc("notif_ok_1").set({
      userId: "ALL",
      title: "Holi Event Live",
      body: "Join Free Fire rooms now!",
      type: "ANNOUNCEMENT",
      read: false,
      createdAt: now,
    })
  );
  await assertSucceeds(
    roleAdminDb.collection("audit_logs").doc("log_ok_1").set({
      adminId: roleAdminUid,
      adminEmail: "roleadmin@arenora.test",
      action: "PLATFORM_CONFIG_UPDATED",
      targetUserId: "SYSTEM",
      details: "Theme=HOLI, APK=1.0.5",
      createdAt: now,
    })
  );
});
