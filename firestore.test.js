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
  await assertFails(unauth.collection("phone_index").doc("9876543210").get());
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

  // Admin can settle
  await assertSucceeds(
    adminDb.collection("game_rounds").doc("CP_20261129_100").update({
      status: "SETTLED",
      winningOutcome: "5",
      updatedAt: pastDate(200),
    })
  );
});
