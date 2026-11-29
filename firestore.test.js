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
    kycPanNumber: "",
    kycGovIdNumber: "",
    kycDocSummary: "",
    kycImageBase64: "",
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

function verifiedAlice() {
  return testEnv
    .authenticatedContext(ALICE_UID, {
      email: "alice@gmail.com",
      email_verified: true,
    })
    .firestore();
}

function unverifiedBob() {
  return testEnv
    .authenticatedContext(BOB_UID, {
      email: "bob@gmail.com",
      email_verified: false,
    })
    .firestore();
}

function verifiedBob() {
  return testEnv
    .authenticatedContext(BOB_UID, {
      email: "bob@gmail.com",
      email_verified: true,
    })
    .firestore();
}

function adminContext() {
  return testEnv.authenticatedContext(ADMIN_UID, {
    email: ADMIN_EMAIL,
    email_verified: true,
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
  await assertFails(unauth.collection("referrals").get());
  await assertFails(unauth.collection("referral_codes").get()); // list forbidden
  await assertFails(unauth.collection("phone_index").doc("9876543210").get());
});

test("Unverified email signup can claim profile/phone/referral but is blocked from deposits/tournaments/updates", async () => {
  const bobUnverified = unverifiedBob();
  const now = pastDate(3000);

  // Signup creates profile, unique phone_index, unique referral_code, and PENDING referral
  await assertSucceeds(
    bobUnverified.collection("users").doc(BOB_UID).set(
      validUserPayload(BOB_UID, {
        name: "Bob Player",
        email: "bob@gmail.com",
        phone: "9123456789",
        referralCode: "BOBP-BOB1",
        referredBy: "ALIC-ALIC",
      })
    )
  );
  await assertSucceeds(
    bobUnverified.collection("phone_index").doc("9123456789").set({
      userId: BOB_UID,
      createdAt: now,
    })
  );
  await assertSucceeds(
    bobUnverified.collection("referral_codes").doc("BOBP-BOB1").set({
      userId: BOB_UID,
      code: "BOBP-BOB1",
      createdAt: now,
    })
  );
  await assertSucceeds(
    bobUnverified.collection("referrals").doc(BOB_UID).set({
      referrerId: ALICE_UID,
      referredId: BOB_UID,
      referredNameMasked: "Bo***b P.",
      referralCodeUsed: "ALIC-ALIC",
      status: "PENDING",
      qualifyingAmount: 0,
      rewardAmountInr: 0,
      walletBucket: "BONUS",
      tierLabel: "Tier 1",
      fraudFlags: "",
      createdAt: now,
    })
  );

  // Unverified email user CANNOT submit deposit, update profile, or read tournaments
  await assertFails(bobUnverified.collection("tournaments").get());
  await assertFails(
    bobUnverified.collection("deposits").doc("dep_unverified").set({
      userId: BOB_UID,
      userName: "Bob Player",
      amount: 500,
      utrNumber: "412345678901",
      upiIdUsed: "arenora@upi",
      status: "PENDING",
      adminRemark: "",
      createdAt: pastDate(1000),
      updatedAt: pastDate(1000),
    })
  );
  await assertFails(
    bobUnverified.collection("users").doc(BOB_UID).update({
      name: "Bob Hack",
      updatedAt: pastDate(500),
    })
  );
});

test("Verified email promotes referral PENDING -> VERIFIED, blocks self-referral & self-reward", async () => {
  const now = pastDate(5000);
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await db.collection("users").doc(ALICE_UID).set(validUserPayload(ALICE_UID));
    await db.collection("users").doc(BOB_UID).set(
      validUserPayload(BOB_UID, {
        name: "Bob Player",
        email: "bob@gmail.com",
        referralCode: "BOBP-BOB1",
        referredBy: "ALIC-ALIC",
      })
    );
    await db.collection("referrals").doc(BOB_UID).set({
      referrerId: ALICE_UID,
      referredId: BOB_UID,
      referredNameMasked: "Bo***b P.",
      referralCodeUsed: "ALIC-ALIC",
      status: "PENDING",
      qualifyingAmount: 0,
      rewardAmountInr: 0,
      walletBucket: "BONUS",
      tierLabel: "Tier 1",
      fraudFlags: "",
      createdAt: now,
    });
  });

  const bobDb = verifiedBob();
  const aliceDb = verifiedAlice();
  const adminDb = adminContext().firestore();

  // Verified Bob promotes his own referral PENDING -> VERIFIED
  await assertSucceeds(
    bobDb.collection("referrals").doc(BOB_UID).update({
      status: "VERIFIED",
      verifiedAt: pastDate(1000),
    })
  );

  // Bob CANNOT credit himself a reward or set status REWARDED
  await assertFails(
    bobDb.collection("referrals").doc(BOB_UID).update({
      status: "REWARDED",
      rewardAmountInr: 100,
      rewardedAt: pastDate(500),
    })
  );

  // Self-referral creation is rejected
  await assertFails(
    aliceDb.collection("referrals").doc(ALICE_UID).set({
      referrerId: ALICE_UID,
      referredId: ALICE_UID,
      referredNameMasked: "Al***e G.",
      referralCodeUsed: "ALIC-ALIC",
      status: "PENDING",
      qualifyingAmount: 0,
      rewardAmountInr: 0,
      walletBucket: "BONUS",
      tierLabel: "Tier 1",
      fraudFlags: "",
      createdAt: pastDate(1000),
    })
  );

  // Alice can read her own referrals via scoped query; unfiltered list fails
  await assertSucceeds(
    aliceDb.collection("referrals").where("referrerId", "==", ALICE_UID).get()
  );
  await assertFails(aliceDb.collection("referrals").get());

  // Admin can configure referralSettings and credit referralRewards
  await assertSucceeds(
    adminDb.collection("referralSettings").doc("config").set({
      enabled: true,
      qualifyingAction: "FIRST_APPROVED_DEPOSIT",
      minQualifyingAmount: 100,
      rewardWalletBucket: "BONUS",
      tier1Max: 9,
      tier1RewardInr: 50,
      tier2Max: 49,
      tier2RewardInr: 75,
      tier3RewardInr: 100,
      commissionPercent: 5,
      maxRewardsPerUser: 100,
      wageringRuleNote: "1x contest entry before withdrawal",
      updatedAt: pastDate(500),
    })
  );

  await assertSucceeds(
    adminDb.collection("referrals").doc(BOB_UID).update({
      status: "REWARDED",
      rewardAmountInr: 50,
      rewardedAt: pastDate(300),
    })
  );
  await assertSucceeds(
    adminDb.collection("referralRewards").doc("rew_1").set({
      referralId: BOB_UID,
      referrerId: ALICE_UID,
      referredId: BOB_UID,
      amountInr: 50,
      walletBucket: "BONUS",
      tier: "Tier 1",
      status: "CREDITED",
      createdAt: pastDate(300),
    })
  );
});

test("Verified user profile/KYC/wallet rules, deposit, withdrawal & tournament parity hold", async () => {
  const created = pastDate(5000);
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await db
      .collection("users")
      .doc(ALICE_UID)
      .set(validUserPayload(ALICE_UID, { depositBalance: 500, winningBalance: 1000, kycStatus: "VERIFIED" }));
    await db.collection("tournaments").doc("tourney_1").set({
      title: "Bermuda Pro Solo",
      mode: "SOLO",
      mapName: "Bermuda",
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
      createdAt: created,
      updatedAt: created,
    });
  });

  const aliceDb = verifiedAlice();

  // Verified Alice cannot self-credit depositBalance or mutate referralCode
  await assertFails(
    aliceDb.collection("users").doc(ALICE_UID).update({
      depositBalance: 2000,
      updatedAt: pastDate(300),
    })
  );
  await assertFails(
    aliceDb.collection("users").doc(ALICE_UID).update({
      referralCode: "NEWCODE1",
      updatedAt: pastDate(300),
    })
  );
  await assertFails(
    aliceDb.collection("users").doc(ALICE_UID).update({
      name: "Future",
      updatedAt: futureDate(),
    })
  );

  // Verified Alice joins tournament & submits withdrawal
  await assertSucceeds(
    aliceDb.collection("users").doc(ALICE_UID).update({
      depositBalance: 450,
      winningBalance: 1000,
      bonusBalance: 0,
      updatedAt: pastDate(200),
    })
  );
  await assertSucceeds(
    aliceDb.collection("tournaments").doc("tourney_1").update({
      filledSlots: 1,
      updatedAt: pastDate(200),
    })
  );
  await assertSucceeds(
    aliceDb.collection("withdrawals").doc("wd_1").set({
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
      createdAt: pastDate(200),
      updatedAt: pastDate(200),
    })
  );
});

test("Verified users can initialize OPEN Big/Small & Gali/Disawar slots, cannot settle or inflate odds", async () => {
  const now = pastDate(1000);
  const aliceDb = verifiedAlice();
  const adminDb = adminContext().firestore();

  // Verified user can open scheduled BS_ and GALI_ rounds with status=OPEN
  await assertSucceeds(
    aliceDb.collection("game_rounds").doc("BS_20261129_100").set({
      gameType: "BIG_SMALL",
      market: "BIG_SMALL",
      title: "Big / Small 3-Min",
      periodCode: "BS-1129-100",
      status: "OPEN",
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
    aliceDb.collection("game_rounds").doc("GALI_20261129").set({
      gameType: "NUMBER_DRAW",
      market: "GALI",
      title: "Gali Super Jodi",
      periodCode: "GALI-1129",
      status: "OPEN",
      payoutMultiplier: 90.0,
      singleNumberMultiplier: 9.0,
      winningOutcome: "",
      minStake: 10,
      maxStake: 10000,
      endsAtMillis: Date.now() + 3600000,
      createdAt: now,
      updatedAt: now,
    })
  );

  // User CANNOT create a pre-settled round or inflate multiplier
  await assertFails(
    aliceDb.collection("game_rounds").doc("BS_CHEAT_1").set({
      gameType: "BIG_SMALL",
      market: "BIG_SMALL",
      title: "Cheat",
      periodCode: "BS-CHEAT",
      status: "SETTLED",
      payoutMultiplier: 1.95,
      winningOutcome: "BIG",
      minStake: 10,
      maxStake: 10000,
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertFails(
    aliceDb.collection("game_rounds").doc("BS_CHEAT_2").set({
      gameType: "BIG_SMALL",
      market: "BIG_SMALL",
      title: "Cheat Odds",
      periodCode: "BS-CHEAT2",
      status: "OPEN",
      payoutMultiplier: 50.0,
      winningOutcome: "",
      minStake: 10,
      maxStake: 10000,
      createdAt: now,
      updatedAt: now,
    })
  );

  // User CANNOT settle round; Admin CAN settle round
  await assertFails(
    aliceDb.collection("game_rounds").doc("BS_20261129_100").update({
      status: "SETTLED",
      winningOutcome: "7",
      updatedAt: pastDate(200),
    })
  );
  await assertSucceeds(
    adminDb.collection("game_rounds").doc("BS_20261129_100").update({
      status: "SETTLED",
      winningOutcome: "7",
      updatedAt: pastDate(200),
    })
  );
});

test("Verified users can submit Crypto deposits/withdrawals and Admin can configure Crypto & AUTO settlement", async () => {
  const now = pastDate(2000);
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await db
      .collection("users")
      .doc(ALICE_UID)
      .set(validUserPayload(ALICE_UID, { depositBalance: 500, winningBalance: 1000, kycStatus: "VERIFIED" }));
  });

  const aliceDb = verifiedAlice();
  const adminDb = adminContext().firestore();

  // Admin configures UPI + Crypto settings
  await assertSucceeds(
    adminDb.collection("app_config").doc("payments").set({
      activeUpiId: "arenora@okicici",
      merchantName: "Arenora Esports",
      cryptoEnabled: true,
      cryptoNetwork: "USDT (TRC20)",
      cryptoWalletAddress: "TXYZ1234567890abcdefghijklmnopqr",
      cryptoInrRate: 85.0,
      minDeposit: 50,
      maxDeposit: 50000,
      minWithdraw: 200,
      maxWithdraw: 50000,
      bigSmallEnabled: true,
      numberDrawEnabled: true,
      dailyBetLimit: 10000,
      updatedAt: now,
    })
  );

  // Verified Alice submits Crypto deposit with 64-char TxHash
  await assertSucceeds(
    aliceDb.collection("deposits").doc("dep_crypto_1").set({
      userId: ALICE_UID,
      userName: "Alice Gamer",
      amount: 1700,
      paymentMethod: "CRYPTO",
      cryptoNetwork: "USDT (TRC20)",
      cryptoAmount: "20 USDT",
      utrNumber: "0x" + "a".repeat(62),
      upiIdUsed: "TXYZ1234567890abcdefghijklmnopqr",
      status: "PENDING",
      adminRemark: "",
      createdAt: now,
      updatedAt: now,
    })
  );

  // Verified Alice submits Crypto withdrawal
  await assertSucceeds(
    aliceDb.collection("withdrawals").doc("wd_crypto_1").set({
      userId: ALICE_UID,
      userName: "Alice Gamer",
      grossAmount: 500,
      tdsAmount: 150,
      netPayoutAmount: 350,
      payoutMethod: "CRYPTO",
      upiId: "",
      bankAccount: "",
      bankIfsc: "",
      cryptoNetwork: "USDT (TRC20)",
      cryptoAddress: "T999999999999999999999999999999999",
      status: "PENDING",
      payoutUtr: "",
      adminRemark: "",
      createdAt: now,
      updatedAt: now,
    })
  );

  // Admin creates & toggles round settlementMode to AUTO
  await assertSucceeds(
    adminDb.collection("game_rounds").doc("GALI_AUTO_1").set({
      gameType: "NUMBER_DRAW",
      market: "GALI",
      title: "Gali Super Jodi",
      periodCode: "GALI-AUTO",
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
});

