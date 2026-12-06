#!/usr/bin/env node
/**
 * Zero-manual-click Firebase setup & first-admin bootstrap script for Arenora Bet.
 * Usage:
 *   GOOGLE_APPLICATION_CREDENTIALS=./serviceAccountKey.json node scripts/setup-firebase.mjs
 * Optional env vars:
 *   FIREBASE_PROJECT_ID (default: gen-lang-client-0057089952)
 *   FIRESTORE_DATABASE_ID (default: ai-studio-android-arenora-891d625d-9f90-452c-a3fe-59115b766898)
 *   ADMIN_EMAIL (default: arenorabet@gmail.com)
 *   ADMIN_PASSWORD (optional: sets/creates initial password if creating user)
 */

import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const adminApp = require("../functions/node_modules/firebase-admin/app");
const adminAuthMod = require("../functions/node_modules/firebase-admin/auth");
const adminFsMod = require("../functions/node_modules/firebase-admin/firestore");

const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || "gen-lang-client-0057089952";
const DATABASE_ID =
  process.env.FIRESTORE_DATABASE_ID ||
  "ai-studio-android-arenora-891d625d-9f90-452c-a3fe-59115b766898";
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || "arenorabet@gmail.com").trim().toLowerCase();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "";

async function main() {
  if (adminApp.getApps().length === 0) {
    adminApp.initializeApp({
      projectId: PROJECT_ID
    });
  }

  const auth = adminAuthMod.getAuth();
  const db = adminFsMod.getFirestore(DATABASE_ID);
  const now = adminFsMod.FieldValue.serverTimestamp();

  console.log(`[1/3] Provisioning first admin (${ADMIN_EMAIL}) on project ${PROJECT_ID}...`);
  let adminUid = "";
  try {
    const existing = await auth.getUserByEmail(ADMIN_EMAIL);
    adminUid = existing.uid;
    await auth.setCustomUserClaims(adminUid, { ...(existing.customClaims || {}), admin: true });
    console.log(`  - Custom claim { admin: true } applied to existing user ${adminUid}.`);
  } catch (err) {
    if (err && err.code === "auth/user-not-found") {
      if (!ADMIN_PASSWORD || ADMIN_PASSWORD.length < 8) {
        console.log(
          "  - Admin Auth account does not exist yet. Re-run with ADMIN_PASSWORD (>=8 chars) or create it in Auth, then re-run to attach { admin: true }."
        );
      } else {
        const created = await auth.createUser({
          email: ADMIN_EMAIL,
          password: ADMIN_PASSWORD,
          displayName: "Arenora Admin",
          emailVerified: true
        });
        adminUid = created.uid;
        await auth.setCustomUserClaims(adminUid, { admin: true });
        console.log(`  - Created admin Auth user ${adminUid} with custom claim { admin: true }.`);
      }
    } else {
      throw err;
    }
  }

  console.log(`[2/3] Seeding admins/primary and default Firestore configs in database ${DATABASE_ID}...`);
  await db.collection("admins").doc("primary").set(
    {
      email: ADMIN_EMAIL,
      updatedAt: now
    },
    { merge: true }
  );

  const payRef = db.collection("app_config").doc("payments");
  const paySnap = await payRef.get();
  if (!paySnap.exists) {
    await payRef.set({
      activeUpiId: "arenora@upi",
      merchantName: "Arenora Bet",
      upiQrImageBase64: "",
      cryptoEnabled: true,
      cryptoNetwork: "USDT (TRC20)",
      cryptoWalletAddress: "",
      cryptoInrRate: 88,
      minDeposit: 50,
      maxDeposit: 50000,
      minWithdraw: 100,
      maxWithdraw: 25000,
      bigSmallEnabled: true,
      colorPredictionEnabled: true,
      numberDrawEnabled: true,
      dailyBetLimit: 25000,
      updatedAt: now
    });
    console.log("  - Created initial app_config/payments.");
  } else {
    console.log("  - Preserved existing app_config/payments.");
  }

  const platformRef = db.collection("app_config").doc("platform");
  const platformSnap = await platformRef.get();
  if (!platformSnap.exists) {
    await platformRef.set({
      apkUrl: "",
      apkVersion: "1.0.0",
      apkReleaseNotes: "Initial Arenora Bet Android & PWA release.",
      festivalTheme: "DEFAULT",
      festivalStartAt: "",
      festivalEndAt: "",
      festivalBannerText: "",
      updatedAt: now
    });
    console.log("  - Created initial app_config/platform.");
  } else {
    console.log("  - Preserved existing app_config/platform.");
  }

  const arenaRef = db.collection("arena_config").doc("arena");
  const arenaSnap = await arenaRef.get();
  if (!arenaSnap.exists) {
    await arenaRef.set({
      gameFilters: [
        { id: "free_fire", name: "Free Fire", badge: "FF", active: true },
        { id: "bgmi", name: "BGMI", badge: "BG", active: true },
        { id: "cod_mobile", name: "COD Mobile", badge: "COD", active: true }
      ],
      dailyRewardCoins: 25,
      spinEnabled: false,
      quizEnabled: false,
      miniGames: {
        bigSmall: { enabled: true, minCoins: 10, maxCoins: 5000 },
        colorWin: { enabled: true, minCoins: 10, maxCoins: 5000 },
        galiDisawar: { enabled: true, minCoins: 10, maxCoins: 5000 }
      },
      updatedAt: now
    });
    console.log("  - Created initial arena_config/arena.");
  } else {
    console.log("  - Preserved existing arena_config/arena.");
  }

  console.log("[3/3] Setup complete! Next run: firebase deploy --only firestore,storage,functions");
}

main().catch((err) => {
  console.error("Setup failed:", err);
  process.exit(1);
});
