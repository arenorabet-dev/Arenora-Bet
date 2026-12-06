import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  updateProfile
} from "firebase/auth";
import {
  collection,
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc
} from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { getDownloadURL, ref as storageRef, uploadBytes } from "firebase/storage";
import { auth, db, functions, storage } from "../firebase";
import {
  AppConfig,
  GameRound,
  PromoCode,
  Tournament,
  UserProfile,
  getUserLevel
} from "../types";
import { getCurrentWeekKey } from "../utils/avatars";

export function maskArnId(publicId?: string, uid = ""): string {
  const clean = (publicId || "").trim().toUpperCase();
  if (/^ARN[0-9]{6}$/.test(clean)) {
    return `ARN***${clean.slice(-3)}`;
  }
  const digits = uid.replace(/\D/g, "");
  const tail = (digits + "850").slice(-3);
  return `ARN***${tail}`;
}

export function getTodayIstKey(): string {
  const ist = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  const y = ist.getUTCFullYear();
  const m = String(ist.getUTCMonth() + 1).padStart(2, "0");
  const d = String(ist.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function requireUser() {
  const u = auth.currentUser;
  if (!u) throw new Error("Please sign in to continue.");
  return u;
}

async function resolveEmailFromIdentifier(rawIdentifier: string): Promise<string> {
  const clean = rawIdentifier.trim();
  if (!clean) throw new Error("Enter Email, Phone Number, or User ID (ARN...).");

  if (clean.includes("@")) {
    return clean.toLowerCase();
  }

  if (/^ARN[0-9]{6}$/i.test(clean)) {
    const arn = clean.toUpperCase();
    const snap = await getDoc(doc(db, "user_ids", arn));
    if (!snap.exists()) {
      throw new Error(`No account found with User ID ${arn}.`);
    }
    const email = String(snap.get("email") || "").trim().toLowerCase();
    if (!email) throw new Error("Account email index incomplete. Sign in with Email once.");
    return email;
  }

  const cleanPhone = clean.replace(/\D/g, "").slice(-10);
  if (/^[6-9][0-9]{9}$/.test(cleanPhone)) {
    const snap = await getDoc(doc(db, "phone_index", cleanPhone));
    if (!snap.exists()) {
      throw new Error("Mobile number not registered.");
    }
    const email = String(snap.get("email") || "").trim().toLowerCase();
    if (!email) {
      throw new Error("Sign in with your registered Email once to enable Phone login.");
    }
    return email;
  }

  throw new Error("Enter a valid Email, 10-digit Phone, or User ID (e.g. ARN482910).");
}

export function formatAuthError(err: unknown): string {
  const code = String((err as { code?: string })?.code || "").toLowerCase();
  const msg = String((err as { message?: string })?.message || "");
  if (code.includes("email-already-in-use")) {
    return "This email is already registered. Please sign in or reset your password.";
  }
  if (
    code.includes("invalid-credential") ||
    code.includes("wrong-password") ||
    code.includes("user-not-found") ||
    code.includes("invalid-login-credentials")
  ) {
    return "Incorrect email/password or account not found. Please check your credentials or sign up first.";
  }
  if (code.includes("weak-password")) {
    return "Password is too weak. Use at least 8 characters.";
  }
  if (code.includes("invalid-email")) {
    return "Enter a valid email address.";
  }
  if (code.includes("too-many-requests")) {
    return "Too many attempts from this device. Please wait a few minutes and try again.";
  }
  if (code.includes("network-request-failed")) {
    return "Network error. Please check your internet connection and try again.";
  }
  if (code.includes("operation-not-allowed")) {
    return "Email/Password sign-in is disabled in Firebase Authentication Console.";
  }
  if (code.includes("unauthorized-domain")) {
    return "This domain is not authorized in Firebase Auth Settings.";
  }
  if (code.includes("permission-denied") || msg.toLowerCase().includes("missing or insufficient permissions")) {
    return "Permission denied by security rules. Please re-sign in or try again.";
  }
  return msg || "Something went wrong. Please try again.";
}

export async function signInPlayer(identifier: string, password: string) {
  const email = await resolveEmailFromIdentifier(identifier);
  try {
    await signInWithEmailAndPassword(auth, email, password);
  } catch (err) {
    throw new Error(formatAuthError(err));
  }
}

export async function sendResetPassword(identifier: string) {
  const email = await resolveEmailFromIdentifier(identifier);
  try {
    await sendPasswordResetEmail(auth, email);
  } catch (err) {
    throw new Error(formatAuthError(err));
  }
}

export async function resendVerificationEmail(): Promise<void> {
  const user = requireUser();
  if (user.emailVerified) return;
  try {
    await sendEmailVerification(user);
  } catch (err) {
    throw new Error(formatAuthError(err));
  }
}

export async function validateReferralCode(
  codeRaw: string
): Promise<{ valid: boolean; ownerId?: string }> {
  const code = codeRaw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
  if (code.length < 4) return { valid: false };
  const snap = await getDoc(doc(db, "referral_codes", code));
  if (!snap.exists()) return { valid: false };
  return { valid: true, ownerId: String(snap.get("userId") || "") };
}

async function pickAvailablePublicId(): Promise<string> {
  for (let i = 0; i < 8; i++) {
    const candidate = `ARN${Math.floor(100000 + Math.random() * 900000)}`;
    const existing = await getDoc(doc(db, "user_ids", candidate)).catch(() => null);
    if (!existing || !existing.exists()) {
      return candidate;
    }
  }
  const suffix = String(Date.now()).slice(-6);
  return `ARN${suffix}`;
}

const DISPOSABLE_DOMAINS = new Set([
  "mailinator.com",
  "tempmail.com",
  "temp-mail.org",
  "tempmailo.com",
  "tempail.com",
  "10minutemail.com",
  "10mail.org",
  "guerrillamail.com",
  "guerrillamail.info",
  "guerrillamailblock.com",
  "yopmail.com",
  "throwawaymail.com",
  "getnada.com",
  "trashmail.com",
  "trashmail.net",
  "fakeinbox.com",
  "emailfake.com",
  "fakemail.net",
  "sharklasers.com",
  "dispostable.com",
  "maildrop.cc",
  "mailnesia.com",
  "mohmal.com",
  "mintemail.com",
  "emailondeck.com",
  "burnermail.io",
  "crazymailing.com"
]);

export function isDisposableEmail(emailRaw: string): boolean {
  const domain = emailRaw.trim().toLowerCase().split("@")[1] || "";
  if (!domain) return false;
  return DISPOSABLE_DOMAINS.has(domain);
}

export function getDeviceHash(): string {
  try {
    let token = localStorage.getItem("arenora_device_id");
    if (!token) {
      token =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
      localStorage.setItem("arenora_device_id", token);
    }
    const raw = `${token}_${navigator.userAgent || "ua"}_${screen?.width || 0}x${screen?.height || 0}`;
    let h1 = 0x811c9dc5;
    let h2 = 0xdeadbeef;
    for (let i = 0; i < raw.length; i++) {
      const c = raw.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 0x01000193);
      h2 = Math.imul(h2 ^ c, 0x85ebca6b);
    }
    const hex = `${(h1 >>> 0).toString(16).padStart(8, "0")}${(h2 >>> 0).toString(16).padStart(8, "0")}`;
    return `dev_${hex}`;
  } catch {
    return "dev_fallback_0001";
  }
}

export async function createPlayerAccount(params: {
  name: string;
  email: string;
  password: string;
  phone: string;
  referralCodeInput?: string;
  ageAndStateDeclared: boolean;
  tcAccepted: boolean;
}) {
  const name = params.name.trim();
  const email = params.email.trim().toLowerCase();
  const cleanPhone = params.phone.replace(/\D/g, "").slice(-10);

  if (name.length < 2 || name.length > 50) throw new Error("Full name must be 2–50 characters.");
  if (!email.includes("@") || !email.split("@")[1]?.includes(".")) {
    throw new Error("Enter a valid email address.");
  }
  if (isDisposableEmail(email)) {
    throw new Error("Temporary or disposable email domains are not allowed.");
  }
  if (params.password.length < 8) throw new Error("Password must be at least 8 characters.");
  if (!/^[6-9][0-9]{9}$/.test(cleanPhone)) throw new Error("Enter a valid 10-digit mobile number.");
  if (!params.ageAndStateDeclared) throw new Error("Age confirmation is required.");
  if (!params.tcAccepted) throw new Error("Please accept the Terms & Fair Play Policy.");

  try {
    const checkMx = httpsCallable<{ email: string }, { valid: boolean }>(functions, "validateEmailMx");
    await checkMx({ email });
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code || "";
    if (code.includes("failed-precondition") || code.includes("invalid-argument")) {
      throw new Error((err as Error).message || "Email domain cannot receive mail.");
    }
    // Otherwise Cloud Function not deployed / offline -> continue with client-side validation
  }

  // Pre-check mobile uniqueness before creating Firebase Auth account
  const existingPhone = await getDoc(doc(db, "phone_index", cleanPhone)).catch(() => null);
  if (existingPhone && existingPhone.exists()) {
    throw new Error("This mobile number is already registered.");
  }

  const deviceHash = getDeviceHash();
  let cred;
  try {
    cred = await createUserWithEmailAndPassword(auth, email, params.password);
  } catch (err) {
    throw new Error(formatAuthError(err));
  }
  const uid = cred.user.uid;
  await updateProfile(cred.user, { displayName: name.slice(0, 80) }).catch(() => {});
  const myRefCode = `AR${uid.slice(0, 4).toUpperCase()}${Math.floor(100 + Math.random() * 899)}`;
  const publicId = await pickAvailablePublicId();
  const weekKey = getCurrentWeekKey();

  const refInput = (params.referralCodeInput || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, "");
  let referrerId = "";
  if (refInput.length >= 4) {
    const rSnap = await getDoc(doc(db, "referral_codes", refInput));
    if (rSnap.exists()) {
      const owner = String(rSnap.get("userId") || "");
      if (owner && owner !== uid) referrerId = owner;
    }
  }

  try {
    await runTransaction(db, async (tx) => {
      const phoneRef = doc(db, "phone_index", cleanPhone);
      const arnRef = doc(db, "user_ids", publicId);
      const devRef = doc(db, "device_accounts", deviceHash);
      const phoneSnap = await tx.get(phoneRef);
      const arnSnap = await tx.get(arnRef);
      const devSnap = await tx.get(devRef);

      if (phoneSnap.exists()) {
        throw new Error("This mobile number is already registered.");
      }
      if (arnSnap.exists()) {
        throw new Error("Temporary ID collision. Please tap Create Account again.");
      }
      if (devSnap.exists()) {
        const count = Number(devSnap.get("accountCount") || 0);
        if (count >= 3) {
          throw new Error("Maximum 3 accounts allowed on this device.");
        }
        const prevIds = (devSnap.get("userIds") as string[]) || [];
        tx.update(devRef, {
          accountCount: count + 1,
          userIds: [...prevIds.slice(0, 2), uid],
          updatedAt: serverTimestamp()
        });
      } else {
        tx.set(devRef, {
          accountCount: 1,
          userIds: [uid],
          updatedAt: serverTimestamp()
        });
      }

      tx.set(phoneRef, {
        userId: uid,
        email: email.slice(0, 120),
        createdAt: serverTimestamp()
      });

      tx.set(arnRef, {
        userId: uid,
        email: email.slice(0, 120),
        createdAt: serverTimestamp()
      });

      tx.set(doc(db, "referral_codes", myRefCode), {
        userId: uid,
        code: myRefCode,
        createdAt: serverTimestamp()
      });

      tx.set(doc(db, "users", uid), {
        userId: uid,
        publicId,
        name: name.slice(0, 80),
        email: email.slice(0, 120),
        phone: `+91${cleanPhone}`,
        avatarUrl: "",
        role: "USER",
        accountStatus: "ACTIVE",
        banReason: "",
        wrongClaims: 0,
        profileLocked: false,
        deviceId: deviceHash,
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
        weekKey,
        favoriteTournaments: [],
        referralCode: myRefCode,
        referredBy: referrerId ? refInput : "",
        referralRewarded: false,
        ageAndStateDeclared: true,
        tcAccepted: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });

      tx.set(doc(db, "leaderboard", uid), {
        userId: uid,
        publicId,
        name: name.slice(0, 80),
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
        weekKey,
        updatedAt: serverTimestamp()
      });

      if (referrerId) {
        const masked = name.length > 2 ? `${name.slice(0, 2)}***` : "Player";
        tx.set(doc(db, "referrals", uid), {
          referrerId,
          referredId: uid,
          referredNameMasked: masked,
          referralCodeUsed: refInput,
          status: "PENDING",
          qualifyingAmount: 0,
          rewardAmountInr: 0,
          walletBucket: "BONUS",
          tierLabel: "Tier 1",
          fraudFlags: "",
          createdAt: serverTimestamp()
        });
      }
    });
  } catch (err) {
    await cred.user.delete().catch(() => {});
    throw new Error(formatAuthError(err));
  }

  let verificationSent = false;
  try {
    await sendEmailVerification(cred.user);
    verificationSent = true;
  } catch {
    verificationSent = false;
  }

  return { uid, publicId, verificationSent };
}

export async function ensureUserPublicId(profile: UserProfile): Promise<void> {
  const user = auth.currentUser;
  if (!user || user.uid !== profile.userId) return;

  // Backfill phone_index email once if missing so phone login works on older accounts
  const cleanPhone = (profile.phone || "").replace(/\D/g, "").slice(-10);
  if (/^[6-9][0-9]{9}$/.test(cleanPhone) && profile.email) {
    const pRef = doc(db, "phone_index", cleanPhone);
    const pSnap = await getDoc(pRef).catch(() => null);
    if (pSnap && pSnap.exists() && !pSnap.get("email")) {
      await updateDoc(pRef, { email: profile.email.toLowerCase() }).catch(() => {});
    }
  }

  if (profile.publicId && /^ARN[0-9]{6}$/.test(profile.publicId)) return;

  const candidate = await pickAvailablePublicId();
  await runTransaction(db, async (tx) => {
    const userRef = doc(db, "users", user.uid);
    const arnRef = doc(db, "user_ids", candidate);
    const uSnap = await tx.get(userRef);
    const aSnap = await tx.get(arnRef);
    if (!uSnap.exists() || uSnap.get("publicId") || aSnap.exists()) return;

    tx.set(arnRef, {
      userId: user.uid,
      email: String(uSnap.get("email") || user.email || "").toLowerCase(),
      createdAt: serverTimestamp()
    });
    tx.update(userRef, {
      publicId: candidate,
      updatedAt: serverTimestamp()
    });
  }).catch(() => {});

  await setDoc(
    doc(db, "leaderboard", user.uid),
    {
      userId: user.uid,
      publicId: candidate,
      name: profile.name,
      avatarUrl: profile.avatarUrl || "",
      ign: profile.ffIgn || "",
      ffUid: profile.ffUid || "",
      xp: profile.xp || 0,
      level: getUserLevel(profile.xp || 0).level,
      matchesPlayed: profile.matchesPlayed || 0,
      matchesWon: profile.matchesWon || 0,
      totalKills: profile.totalKills || 0,
      coinsWon: profile.coinsWon || 0,
      weeklyWinnings: profile.weeklyWinnings || 0,
      weeklyKills: profile.weeklyKills || 0,
      weekKey: profile.weekKey || getCurrentWeekKey(),
      updatedAt: serverTimestamp()
    },
    { merge: true }
  ).catch(() => {});
}

export async function savePresetAvatar(presetUrl: string, profile: UserProfile): Promise<void> {
  const user = requireUser();
  if (profile.profileLocked) {
    throw new Error("Profile is locked. Contact Arenora Support to update your avatar.");
  }
  if (!presetUrl.startsWith("data:image/")) {
    throw new Error("Invalid preset avatar format.");
  }
  await updateDoc(doc(db, "users", user.uid), {
    avatarUrl: presetUrl,
    updatedAt: serverTimestamp()
  });
  const boardPatch: Record<string, unknown> = {
    userId: user.uid,
    name: profile.name,
    avatarUrl: presetUrl,
    ign: profile.ffIgn || "",
    ffUid: profile.ffUid || "",
    xp: profile.xp || 0,
    level: getUserLevel(profile.xp || 0).level,
    matchesPlayed: profile.matchesPlayed || 0,
    matchesWon: profile.matchesWon || 0,
    totalKills: profile.totalKills || 0,
    coinsWon: profile.coinsWon || 0,
    updatedAt: serverTimestamp()
  };
  if (profile.publicId) boardPatch.publicId = profile.publicId;
  await setDoc(doc(db, "leaderboard", user.uid), boardPatch, { merge: true }).catch(() => {});
}

export async function uploadAndSaveAvatar(
  blob: Blob,
  fallbackDataUrl: string,
  profile: UserProfile
): Promise<string> {
  const user = requireUser();
  if (profile.profileLocked) {
    throw new Error("Profile is locked. Contact Arenora Support to update your avatar.");
  }
  let finalUrl = fallbackDataUrl;
  try {
    const fileRef = storageRef(storage, `avatars/${user.uid}/avatar.webp`);
    await uploadBytes(fileRef, blob, { contentType: blob.type || "image/webp" });
    finalUrl = await getDownloadURL(fileRef);
  } catch {
    // Fallback to already-compressed <=260KB dataUrl if Storage bucket CORS/init blocks
    finalUrl = fallbackDataUrl;
  }

  if (finalUrl.length > 295000) {
    throw new Error("Avatar image too large after compression. Choose a smaller photo.");
  }

  await updateDoc(doc(db, "users", user.uid), {
    avatarUrl: finalUrl,
    updatedAt: serverTimestamp()
  });

  const boardPatch: Record<string, unknown> = {
    userId: user.uid,
    name: profile.name,
    avatarUrl: finalUrl,
    ign: profile.ffIgn || "",
    ffUid: profile.ffUid || "",
    xp: profile.xp || 0,
    level: getUserLevel(profile.xp || 0).level,
    matchesPlayed: profile.matchesPlayed || 0,
    matchesWon: profile.matchesWon || 0,
    totalKills: profile.totalKills || 0,
    coinsWon: profile.coinsWon || 0,
    updatedAt: serverTimestamp()
  };
  if (profile.publicId) boardPatch.publicId = profile.publicId;
  await setDoc(doc(db, "leaderboard", user.uid), boardPatch, { merge: true }).catch(() => {});

  return finalUrl;
}

export async function ensureLiveLobbiesAndSettle() {
  requireUser();
  const now = new Date();
  const istOffsetMs = 5.5 * 60 * 60 * 1000;
  const istNow = new Date(now.getTime() + istOffsetMs);
  const yyyy = istNow.getUTCFullYear();
  const mm = String(istNow.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(istNow.getUTCDate()).padStart(2, "0");
  const dayKey = `${yyyy}${mm}${dd}`;
  const months = [
    "JAN",
    "FEB",
    "MAR",
    "APR",
    "MAY",
    "JUN",
    "JUL",
    "AUG",
    "SEP",
    "OCT",
    "NOV",
    "DEC"
  ];
  const shortDay = `${dd}${months[istNow.getUTCMonth()]}`;

  const midnightIstUtcMs = Date.UTC(yyyy, istNow.getUTCMonth(), istNow.getUTCDate()) - istOffsetMs;
  const elapsed = Math.max(0, Date.now() - midnightIstUtcMs);
  const periodMs = 180000;
  const slotIndex = Math.floor(elapsed / periodMs) + 1;
  const slotEndMs = Math.floor(midnightIstUtcMs + slotIndex * periodMs);

  const specs = [
    {
      id: `BS_${dayKey}_${slotIndex}`,
      gameType: "BIG_SMALL",
      market: "BS_3M",
      title: "Big / Small 3-Min",
      periodCode: `${dayKey}03${String(slotIndex).padStart(4, "0")}`,
      payoutMultiplier: 1.95,
      endsAtMillis: slotEndMs
    },
    {
      id: `CP_${dayKey}_${slotIndex}`,
      gameType: "COLOR_PREDICTION",
      market: "CP_3M",
      title: "Color Win 3-Min",
      periodCode: `${dayKey}04${String(slotIndex).padStart(4, "0")}`,
      payoutMultiplier: 2.0,
      endsAtMillis: slotEndMs
    },
    {
      id: `GALI_${dayKey}`,
      gameType: "NUMBER_DRAW",
      market: "GALI",
      title: "Gali Super Jodi",
      periodCode: `GALI-${shortDay}`,
      payoutMultiplier: 90.0,
      endsAtMillis: 0
    },
    {
      id: `DISAWAR_${dayKey}`,
      gameType: "NUMBER_DRAW",
      market: "DISAWAR",
      title: "Disawar Royal Jodi",
      periodCode: `DSWR-${shortDay}`,
      payoutMultiplier: 90.0,
      endsAtMillis: 0
    }
  ];

  try {
    const ensureFn = httpsCallable(functions, "ensureActiveGameLobbies");
    await ensureFn({});
  } catch {
    // Fallback to client round creation below when Functions are unavailable
  }

  for (const s of specs) {
    const ref = doc(db, "game_rounds", s.id);
    const snap = await getDoc(ref).catch(() => null);
    if (!snap || !snap.exists()) {
      const payload: Record<string, unknown> = {
        gameType: s.gameType,
        market: s.market,
        title: s.title,
        periodCode: s.periodCode,
        status: "OPEN",
        settlementMode: "AUTO",
        payoutMultiplier: s.payoutMultiplier,
        singleNumberMultiplier: 9.0,
        winningOutcome: "",
        minStake: 10,
        maxStake: 10000,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };
      if (s.endsAtMillis > 0) payload.endsAtMillis = s.endsAtMillis;
      await setDoc(ref, payload).catch(() => {});
    }
  }

  try {
    const fn = httpsCallable(functions, "settleExpiredGameRounds");
    await fn({});
  } catch {
    // Non-blocking fallback
  }
}

export async function placeGameEntry(params: {
  round: GameRound;
  selection: string;
  stake: number;
}) {
  const user = requireUser();
  const { round, stake } = params;
  const sel = params.selection.trim().toUpperCase();

  if (!sel) throw new Error("Select an option before placing your play.");
  if (round.status !== "OPEN") throw new Error("This round is already closed.");
  if (round.endsAtMillis && round.endsAtMillis > 0) {
    const remMs = round.endsAtMillis - Date.now();
    if (remMs <= 30000) {
      throw new Error("Plays locked for the final 30 seconds!");
    }
  }
  if (stake < round.minStake || stake > round.maxStake) {
    throw new Error(`Amount must be between ₹${round.minStake} and ₹${round.maxStake}.`);
  }

  let mult = round.payoutMultiplier;
  if (round.gameType === "BIG_SMALL") {
    mult = /^[0-9]$/.test(sel) ? round.singleNumberMultiplier || 9.0 : 1.95;
  } else if (round.gameType === "COLOR_PREDICTION") {
    if (/^[0-9]$/.test(sel)) mult = round.singleNumberMultiplier || 9.0;
    else if (sel === "VIOLET") mult = 4.5;
    else mult = 2.0;
  }
  const potentialPayout = Math.round(stake * mult * 100) / 100;

  // Primary path: trusted server-side Firebase Cloud Function transaction
  try {
    const placeFn = httpsCallable<
      { roundId: string; selection: string; stake: number },
      { success: boolean; entryId: string; potentialPayout: number }
    >(functions, "placeGameBet");
    await placeFn({ roundId: round.id, selection: sel, stake });
    return;
  } catch (err: unknown) {
    const code = String((err as { code?: string })?.code || "").toLowerCase();
    const shouldFallback =
      code.includes("not-found") ||
      code.includes("unimplemented") ||
      code.includes("unavailable") ||
      code.includes("internal");
    if (!shouldFallback) {
      throw new Error(formatAuthError(err));
    }
  }

  try {
    await runTransaction(db, async (tx) => {
      const userRef = doc(db, "users", user.uid);
      const roundRef = doc(db, "game_rounds", round.id);
      const cfgRef = doc(db, "app_config", "payments");
      const uSnap = await tx.get(userRef);
      const rSnap = await tx.get(roundRef);
      const cfgSnap = await tx.get(cfgRef);

      if (!uSnap.exists()) throw new Error("User profile missing.");
      if (uSnap.get("accountStatus") === "BANNED") throw new Error("Account is blocked.");
      if (!rSnap.exists() || rSnap.get("status") !== "OPEN") throw new Error("Round is no longer open.");

      const dailyLimit = cfgSnap.exists() ? Number(cfgSnap.get("dailyBetLimit") || 25000) : 25000;
      const todayKey = getTodayIstKey();
      const prevDate = String(uSnap.get("dailyBetDate") || "");
      const prevTotal = prevDate === todayKey ? Number(uSnap.get("dailyBetTotal") || 0) : 0;
      if (prevTotal + stake > dailyLimit) {
        const remaining = Math.max(0, Math.floor(dailyLimit - prevTotal));
        throw new Error(
          `Daily bet limit of ₹${dailyLimit} exceeded. Remaining today: ₹${remaining}.`
        );
      }

      const dep = Number(uSnap.get("depositBalance") || 0);
      const win = Number(uSnap.get("winningBalance") || 0);
      const bon = Number(uSnap.get("bonusBalance") || 0);

      const maxBonusUse = Math.min(bon, Math.floor(stake * 0.25));
      let rem = stake - maxBonusUse;
      const useDep = Math.min(dep, rem);
      rem -= useDep;
      const useWin = Math.min(win, rem);
      rem -= useWin;

      if (rem > 0.001) {
        throw new Error("Insufficient INR balance. Deposit via UPI/Crypto in Wallet.");
      }

      const nextXp = Number(uSnap.get("xp") || 0) + 10;
      const nextPlayed = Number(uSnap.get("matchesPlayed") || 0) + 1;

      tx.update(userRef, {
        depositBalance: Math.max(0, Math.min(dep, Math.round((dep - useDep) * 100) / 100)),
        winningBalance: Math.max(0, Math.min(win, Math.round((win - useWin) * 100) / 100)),
        bonusBalance: Math.max(0, Math.min(bon, Math.round((bon - maxBonusUse) * 100) / 100)),
        xp: nextXp,
        matchesPlayed: nextPlayed,
        dailyBetDate: todayKey,
        dailyBetTotal: Math.round((prevTotal + stake) * 100) / 100,
        updatedAt: serverTimestamp()
      });

      const entryRef = doc(collection(db, "game_entries"));
      tx.set(entryRef, {
        userId: user.uid,
        roundId: round.id,
        gameType: round.gameType,
        market: round.market || round.gameType,
        selection: sel,
        stake,
        potentialPayout,
        status: "OPEN",
        payout: 0,
        createdAt: serverTimestamp()
      });

      tx.set(doc(collection(db, "transactions")), {
        userId: user.uid,
        type: "GAME_ENTRY",
        walletBucket: useDep > 0 ? "DEPOSIT" : useWin > 0 ? "WINNING" : "BONUS",
        amount: stake,
        tdsAmount: 0,
        netAmount: stake,
        referenceId: round.periodCode.slice(0, 32),
        description: `${round.title}: Pick #${sel} (Potential ₹${Math.round(potentialPayout)})`.slice(
          0,
          250
        ),
        status: "COMPLETED",
        createdAt: serverTimestamp()
      });

      tx.set(doc(collection(db, "public_activity")), {
        maskedId: maskArnId(String(uSnap.get("publicId") || ""), user.uid),
        actionText: `placed ₹${stake} on ${round.title.replace(/@/g, "")} (${sel})`.slice(0, 120),
        amountInr: stake,
        category: "GAME",
        createdAt: serverTimestamp()
      });
    });
  } catch (err) {
    throw new Error(formatAuthError(err));
  }
}

export async function joinTournament(params: {
  tournament: Tournament;
  ign: string;
  uid: string;
}) {
  const user = requireUser();
  const ign = params.ign.trim();
  const ffUid = params.uid.trim();
  if (ign.length < 2 || ign.length > 40) throw new Error("In-Game Name must be 2–40 chars.");
  if (ffUid.length < 5 || ffUid.length > 20) throw new Error("Player UID must be 5–20 chars.");

  const t = params.tournament;
  const regId = `${t.id}_${user.uid}`;

  await runTransaction(db, async (tx) => {
    const userRef = doc(db, "users", user.uid);
    const tRef = doc(db, "tournaments", t.id);
    const regRef = doc(db, "tournament_registrations", regId);

    const uSnap = await tx.get(userRef);
    const tSnap = await tx.get(tRef);
    const regSnap = await tx.get(regRef);

    if (!uSnap.exists()) throw new Error("Profile missing.");
    if (uSnap.get("accountStatus") === "BANNED") throw new Error("Account is blocked.");
    if (!tSnap.exists()) throw new Error("Tournament not found.");
    if (regSnap.exists()) throw new Error("You have already joined this tournament.");

    const status = String(tSnap.get("status") || "");
    const filled = Number(tSnap.get("filledSlots") || 0);
    const maxSlots = Number(tSnap.get("maxSlots") || 0);
    const fee = Number(tSnap.get("entryFee") || 0);

    if (status !== "UPCOMING") throw new Error("Tournament registration is closed.");
    if (filled >= maxSlots) throw new Error("Tournament slots are full.");

    const dep = Number(uSnap.get("depositBalance") || 0);
    const win = Number(uSnap.get("winningBalance") || 0);
    const bon = Number(uSnap.get("bonusBalance") || 0);

    const maxBonusUse = Math.min(bon, Math.floor(fee * 0.25));
    let rem = fee - maxBonusUse;
    const useDep = Math.min(dep, rem);
    rem -= useDep;
    const useWin = Math.min(win, rem);
    rem -= useWin;
    if (rem > 0.001) throw new Error("Insufficient INR balance to join tournament.");

    const nextXp = Number(uSnap.get("xp") || 0) + 25;
    const nextPlayed = Number(uSnap.get("matchesPlayed") || 0) + 1;

    tx.update(userRef, {
      depositBalance: Math.max(0, Math.min(dep, Math.round((dep - useDep) * 100) / 100)),
      winningBalance: Math.max(0, Math.min(win, Math.round((win - useWin) * 100) / 100)),
      bonusBalance: Math.max(0, Math.min(bon, Math.round((bon - maxBonusUse) * 100) / 100)),
      xp: nextXp,
      matchesPlayed: nextPlayed,
      updatedAt: serverTimestamp()
    });

    tx.update(tRef, {
      filledSlots: filled + 1,
      updatedAt: serverTimestamp()
    });

    tx.set(regRef, {
      tournamentId: t.id,
      userId: user.uid,
      userName: String(uSnap.get("name") || "Player"),
      userAvatar: String(uSnap.get("avatarUrl") || "").slice(0, 290000),
      userPublicId: String(uSnap.get("publicId") || "").slice(0, 20),
      ign,
      uid: ffUid,
      entryFeePaid: fee,
      position: 0,
      kills: 0,
      prizeWon: 0,
      declaredResult: "NONE",
      verificationStatus: "PENDING",
      createdAt: serverTimestamp()
    });

    tx.set(doc(collection(db, "public_activity")), {
      maskedId: maskArnId(String(uSnap.get("publicId") || ""), user.uid),
      actionText: `joined ${t.title}`.slice(0, 120),
      amountInr: fee,
      category: "TOURNAMENT",
      createdAt: serverTimestamp()
    });

    if (fee > 0) {
      tx.set(doc(collection(db, "transactions")), {
        userId: user.uid,
        type: "TOURNAMENT_ENTRY",
        walletBucket: "DEPOSIT",
        amount: fee,
        tdsAmount: 0,
        netAmount: fee,
        referenceId: t.id.slice(0, 24),
        description: `Joined ${t.title} (${ign})`.slice(0, 250),
        status: "COMPLETED",
        createdAt: serverTimestamp()
      });
    }
  });
}

export async function submitTournamentResultDeclaration(params: {
  tournamentId: string;
  declaredResult: "WIN" | "LOSS";
  screenshotBase64?: string;
}) {
  const user = requireUser();
  const regId = `${params.tournamentId}_${user.uid}`;
  const cleanShot = (params.screenshotBase64 || "").trim();
  if (params.declaredResult === "WIN" && cleanShot.length < 30) {
    throw new Error("Please upload your match result screenshot to declare WIN.");
  }
  if (cleanShot.length > 290000) {
    throw new Error("Screenshot is too large. Please try another image.");
  }

  const regRef = doc(db, "tournament_registrations", regId);
  const snap = await getDoc(regRef);
  if (!snap.exists()) throw new Error("You are not registered in this tournament.");
  if (snap.get("declaredResult") && snap.get("declaredResult") !== "NONE") {
    throw new Error("You have already submitted your result for this match.");
  }

  await updateDoc(regRef, {
    declaredResult: params.declaredResult,
    resultScreenshotBase64: params.declaredResult === "WIN" ? cleanShot : "",
    declaredAtMillis: Date.now()
  });
}

export async function markNotificationRead(notifId: string) {
  requireUser();
  await updateDoc(doc(db, "notifications", notifId), {
    read: true
  }).catch(() => {});
}

export async function submitDepositRequest(params: {
  amount: number;
  paymentMethod: "UPI" | "CRYPTO";
  utrNumber: string;
  upiIdUsed: string;
  cryptoNetwork?: string;
  cryptoAmount?: string;
  screenshotBase64?: string;
  promoCode?: string;
  promoCodes: PromoCode[];
  appConfig: AppConfig | null;
  profile: UserProfile;
}) {
  const user = requireUser();
  const minDep = Math.max(10, params.appConfig?.minDeposit ?? 50);
  const maxDep = Math.min(100000, params.appConfig?.maxDeposit ?? 50000);
  const amount = Math.round(params.amount);

  if (!Number.isFinite(amount) || amount < minDep || amount > maxDep) {
    throw new Error(`Deposit amount must be between ₹${minDep} and ₹${maxDep}.`);
  }

  const refStr = params.utrNumber.trim();
  if (params.paymentMethod === "UPI") {
    if (!/^[A-Za-z0-9]{8,40}$/.test(refStr)) {
      throw new Error("Enter a valid 12-digit UTR / UPI reference number.");
    }
  } else if (refStr.length < 8 || refStr.length > 100) {
    throw new Error("Enter a valid Crypto Transaction Hash (TxID).");
  }

  let promoBonusAmount = 0;
  const cleanPromo = (params.promoCode || "").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
  if (cleanPromo) {
    const matched = params.promoCodes.find(
      (p) => p.code.toUpperCase() === cleanPromo && p.active && p.usedCount < p.maxUses
    );
    if (!matched) {
      throw new Error("Promo code is invalid or expired.");
    }
    if (amount < matched.minDeposit) {
      throw new Error(`Promo ${cleanPromo} requires minimum deposit ₹${matched.minDeposit}.`);
    }
    const rawBonus =
      matched.bonusType === "PERCENT"
        ? Math.round((amount * matched.bonusValue) / 100)
        : matched.bonusValue;
    promoBonusAmount =
      matched.maxBonus > 0 ? Math.min(rawBonus, matched.maxBonus) : rawBonus;
  }

  const upiUsed =
    params.paymentMethod === "UPI"
      ? (params.upiIdUsed || params.appConfig?.activeUpiId || "admin@upi").slice(0, 140)
      : (`${params.cryptoNetwork || "USDT"}:${params.appConfig?.cryptoWalletAddress || "CRYPTO"}`).slice(
          0,
          140
        );

  const payload: Record<string, unknown> = {
    userId: user.uid,
    userName: params.profile.name.slice(0, 80),
    amount,
    paymentMethod: params.paymentMethod,
    utrNumber: refStr.slice(0, 100),
    upiIdUsed: upiUsed,
    promoCode: cleanPromo,
    promoBonusAmount,
    status: "PENDING",
    adminRemark: "",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };

  if (params.paymentMethod === "CRYPTO") {
    payload.cryptoNetwork = (params.cryptoNetwork || params.appConfig?.cryptoNetwork || "TRC20").slice(0, 50);
    payload.cryptoAmount = (params.cryptoAmount || "").slice(0, 40);
  }
  if (params.screenshotBase64 && params.screenshotBase64.length <= 290000) {
    payload.screenshotBase64 = params.screenshotBase64;
  }

  await setDoc(doc(collection(db, "deposits")), payload);
}

export async function submitWithdrawalRequest(params: {
  amount: number;
  payoutMethod: "UPI" | "BANK" | "CRYPTO";
  upiId: string;
  bankAccount: string;
  bankIfsc: string;
  cryptoNetwork: string;
  cryptoAddress: string;
  appConfig: AppConfig | null;
}) {
  const user = requireUser();
  const minWd = Math.max(100, params.appConfig?.minWithdraw ?? 100);
  const maxWd = Math.min(100000, params.appConfig?.maxWithdraw ?? 25000);
  const grossAmount = Math.round(params.amount);

  if (!Number.isFinite(grossAmount) || grossAmount < minWd || grossAmount > maxWd) {
    throw new Error(`Withdrawal amount must be between ₹${minWd} and ₹${maxWd}.`);
  }

  const upiId = params.upiId.trim().slice(0, 100);
  const bankAccount = params.bankAccount.trim().slice(0, 30);
  const bankIfsc = params.bankIfsc.trim().toUpperCase().slice(0, 20);
  const cryptoNetwork = params.cryptoNetwork.trim().slice(0, 50);
  const cryptoAddress = params.cryptoAddress.trim().slice(0, 140);

  if (params.payoutMethod === "UPI" && (!upiId.includes("@") || upiId.length < 5)) {
    throw new Error("Enter a valid UPI ID (e.g. name@okaxis).");
  }
  if (params.payoutMethod === "BANK" && (bankAccount.length < 8 || bankIfsc.length < 8)) {
    throw new Error("Enter valid Bank Account Number and IFSC code.");
  }
  if (params.payoutMethod === "CRYPTO" && cryptoAddress.length < 12) {
    throw new Error("Enter a valid Crypto wallet address.");
  }

  const tdsAmount = Math.round(grossAmount * 0.3 * 100) / 100;
  const netPayoutAmount = Math.round((grossAmount - tdsAmount) * 100) / 100;

  await runTransaction(db, async (tx) => {
    const userRef = doc(db, "users", user.uid);
    const uSnap = await tx.get(userRef);
    if (!uSnap.exists()) throw new Error("Profile not found.");
    if (uSnap.get("accountStatus") === "BANNED") throw new Error("Account is blocked.");

    const winBal = Number(uSnap.get("winningBalance") || 0);
    if (winBal < grossAmount) {
      throw new Error(`Insufficient Winning INR Balance (Available: ₹${Math.floor(winBal)}).`);
    }

    tx.update(userRef, {
      winningBalance: Math.max(0, Math.min(winBal, Math.round((winBal - grossAmount) * 100) / 100)),
      updatedAt: serverTimestamp()
    });

    const wdRef = doc(collection(db, "withdrawals"));
    const wdPayload: Record<string, unknown> = {
      userId: user.uid,
      userName: String(uSnap.get("name") || "Player").slice(0, 80),
      grossAmount,
      tdsAmount,
      netPayoutAmount,
      payoutMethod: params.payoutMethod,
      upiId: params.payoutMethod === "UPI" ? upiId : "",
      bankAccount: params.payoutMethod === "BANK" ? bankAccount : "",
      bankIfsc: params.payoutMethod === "BANK" ? bankIfsc : "",
      status: "PENDING",
      payoutUtr: "",
      adminRemark: "",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };
    if (params.payoutMethod === "CRYPTO") {
      wdPayload.cryptoNetwork = cryptoNetwork || "TRC20";
      wdPayload.cryptoAddress = cryptoAddress;
    }

    tx.set(wdRef, wdPayload);

    tx.set(doc(collection(db, "transactions")), {
      userId: user.uid,
      type: "WITHDRAWAL",
      walletBucket: "WINNING",
      amount: grossAmount,
      tdsAmount,
      netAmount: netPayoutAmount,
      referenceId: wdRef.id.slice(0, 32),
      description: `${params.payoutMethod} Withdrawal Request (Net ₹${netPayoutAmount} after 30% TDS)`,
      status: "PENDING",
      createdAt: serverTimestamp()
    });
  });

  // Save default payout destination via Action 1
  if (params.payoutMethod === "UPI" || params.payoutMethod === "BANK") {
    const savedUpdate: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (params.payoutMethod === "UPI") savedUpdate.savedUpiId = upiId;
    if (params.payoutMethod === "BANK") {
      savedUpdate.savedBankAccount = bankAccount;
      savedUpdate.savedBankIfsc = bankIfsc;
    }
    await updateDoc(doc(db, "users", user.uid), savedUpdate).catch(() => {});
  }
}

export async function claimDailyReward(coins = 25): Promise<{ streak: number; coins: number }> {
  const user = requireUser();
  const rewardInr = Math.min(250, Math.max(10, Math.round(coins)));
  let nextStreak = 1;

  await runTransaction(db, async (tx) => {
    const userRef = doc(db, "users", user.uid);
    const claimRef = doc(db, "reward_claims", user.uid);
    const uSnap = await tx.get(userRef);
    const cSnap = await tx.get(claimRef);

    if (!uSnap.exists()) throw new Error("User profile missing.");
    if (uSnap.get("accountStatus") === "BANNED") throw new Error("Account is blocked.");

    if (cSnap.exists()) {
      const lastDaily = cSnap.get("lastDailyAt");
      if (lastDaily && typeof lastDaily.toMillis === "function") {
        const elapsedMs = Date.now() - lastDaily.toMillis();
        const waitMs = 20 * 60 * 60 * 1000;
        if (elapsedMs < waitMs) {
          const hrsLeft = Math.ceil((waitMs - elapsedMs) / (60 * 60 * 1000));
          throw new Error(`Daily bonus already claimed. Come back in ~${hrsLeft}h!`);
        }
      }
      nextStreak = Number(cSnap.get("streak") || 0) + 1;
    }

    const curBon = Number(uSnap.get("bonusBalance") || 0);
    const curXp = Number(uSnap.get("xp") || 0) + 25;
    const curWon = Number(uSnap.get("coinsWon") || 0) + rewardInr;
    const lvl = getUserLevel(curXp).level;

    tx.set(
      claimRef,
      {
        userId: user.uid,
        lastClaimType: "DAILY",
        lastCoins: rewardInr,
        lastClaimedAt: serverTimestamp(),
        lastDailyAt: serverTimestamp(),
        streak: nextStreak
      },
      { merge: true }
    );

    tx.update(userRef, {
      bonusBalance: curBon + rewardInr,
      xp: curXp,
      coinsWon: curWon,
      updatedAt: serverTimestamp()
    });

    tx.set(doc(collection(db, "transactions")), {
      userId: user.uid,
      type: "DAILY_REWARD",
      walletBucket: "BONUS",
      amount: rewardInr,
      tdsAmount: 0,
      netAmount: rewardInr,
      referenceId: `DAILY-S${nextStreak}`,
      description: `Daily Bonus Claim (Streak #${nextStreak})`,
      status: "COMPLETED",
      createdAt: serverTimestamp()
    });

    const dailyBoardPatch: Record<string, unknown> = {
      userId: user.uid,
      name: String(uSnap.get("name") || "Player"),
      avatarUrl: String(uSnap.get("avatarUrl") || ""),
      ign: String(uSnap.get("ffIgn") || ""),
      ffUid: String(uSnap.get("ffUid") || ""),
      xp: curXp,
      level: lvl,
      matchesPlayed: Number(uSnap.get("matchesPlayed") || 0),
      matchesWon: Number(uSnap.get("matchesWon") || 0),
      totalKills: Number(uSnap.get("totalKills") || 0),
      coinsWon: curWon,
      updatedAt: serverTimestamp()
    };
    const pid = String(uSnap.get("publicId") || "");
    if (pid) dailyBoardPatch.publicId = pid;
    tx.set(doc(db, "leaderboard", user.uid), dailyBoardPatch, { merge: true });
  });

  return { streak: nextStreak, coins: rewardInr };
}

export async function redeemPromoCodeDirectly(
  codeRaw: string
): Promise<{ code: string; bonusCoins: number }> {
  const user = requireUser();
  const clean = codeRaw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
  if (clean.length < 2) throw new Error("Enter a valid promo code.");

  let credited = 0;

  await runTransaction(db, async (tx) => {
    const promoRef = doc(db, "promo_codes", clean);
    const claimDocRef = doc(db, "promo_claims", `${clean}_${user.uid}`);
    const rewardRef = doc(db, "reward_claims", user.uid);
    const userRef = doc(db, "users", user.uid);

    const pSnap = await tx.get(promoRef);
    const cSnap = await tx.get(claimDocRef);
    const rSnap = await tx.get(rewardRef);
    const uSnap = await tx.get(userRef);

    if (!pSnap.exists()) throw new Error("Promo code not found.");
    if (cSnap.exists()) throw new Error("You have already redeemed this promo code.");
    if (!uSnap.exists()) throw new Error("User profile missing.");

    const p = pSnap.data() as Omit<PromoCode, "id">;
    if (!p.active) throw new Error("This promo code is currently paused.");
    if (p.usedCount >= p.maxUses) throw new Error("This promo code has reached its redemption limit.");

    const raw = p.maxBonus > 0 ? Math.min(p.bonusValue, p.maxBonus) : p.bonusValue;
    credited = Math.min(1000, Math.max(10, Math.round(raw)));

    const curBon = Number(uSnap.get("bonusBalance") || 0);
    const curXp = Number(uSnap.get("xp") || 0) + 15;
    const curWon = Number(uSnap.get("coinsWon") || 0) + credited;
    const streak = rSnap.exists() ? Math.max(1, Number(rSnap.get("streak") || 1)) : 1;

    tx.set(claimDocRef, {
      userId: user.uid,
      code: clean,
      bonusCoins: credited,
      claimedAt: serverTimestamp()
    });

    tx.set(
      rewardRef,
      {
        userId: user.uid,
        lastClaimType: "PROMO",
        lastCoins: credited,
        lastClaimedAt: serverTimestamp(),
        lastPromoCode: clean,
        streak
      },
      { merge: true }
    );

    tx.update(promoRef, { usedCount: p.usedCount + 1 });

    tx.update(userRef, {
      bonusBalance: curBon + credited,
      xp: curXp,
      coinsWon: curWon,
      updatedAt: serverTimestamp()
    });

    tx.set(doc(collection(db, "transactions")), {
      userId: user.uid,
      type: "PROMO_BONUS",
      walletBucket: "BONUS",
      amount: credited,
      tdsAmount: 0,
      netAmount: credited,
      referenceId: clean,
      description: `Promo Code ${clean} Redeemed (+₹${credited} Bonus)`,
      status: "COMPLETED",
      createdAt: serverTimestamp()
    });
  });

  return { code: clean, bonusCoins: credited };
}

export async function toggleFavoriteTournament(tournamentId: string, currentFavorites: string[]) {
  const user = requireUser();
  const exists = currentFavorites.includes(tournamentId);
  const next = exists
    ? currentFavorites.filter((id) => id !== tournamentId)
    : [...currentFavorites, tournamentId].slice(0, 100);
  await updateDoc(doc(db, "users", user.uid), {
    favoriteTournaments: next,
    updatedAt: serverTimestamp()
  });
}

export async function updateGamingProfile(params: {
  name: string;
  phone: string;
  ffIgn: string;
  ffUid: string;
  profileLocked?: boolean;
  publicId?: string;
  avatarUrl?: string;
  xp?: number;
  matchesPlayed?: number;
  matchesWon?: number;
  totalKills?: number;
  coinsWon?: number;
}) {
  const user = requireUser();
  const cleanName = params.name.trim().slice(0, 80);
  const cleanIgn = params.ffIgn.trim().slice(0, 40);
  const cleanUid = params.ffUid.trim().slice(0, 24);
  if (cleanName.length < 2) throw new Error("Display name must be at least 2 characters.");

  const shouldLock = Boolean(params.profileLocked || (cleanIgn.length >= 2 && cleanUid.length >= 5));

  if (params.profileLocked) {
    await updateDoc(doc(db, "users", user.uid), {
      phone: params.phone.trim().slice(0, 24),
      updatedAt: serverTimestamp()
    });
    return;
  }

  await updateDoc(doc(db, "users", user.uid), {
    name: cleanName,
    phone: params.phone.trim().slice(0, 24),
    ffIgn: cleanIgn,
    ffUid: cleanUid,
    profileLocked: shouldLock,
    updatedAt: serverTimestamp()
  });

  const xpVal = params.xp || 0;
  const profileBoardPatch: Record<string, unknown> = {
    userId: user.uid,
    name: cleanName,
    avatarUrl: params.avatarUrl || "",
    ign: cleanIgn,
    ffUid: cleanUid,
    xp: xpVal,
    level: getUserLevel(xpVal).level,
    matchesPlayed: params.matchesPlayed || 0,
    matchesWon: params.matchesWon || 0,
    totalKills: params.totalKills || 0,
    coinsWon: params.coinsWon || 0,
    updatedAt: serverTimestamp()
  };
  if (params.publicId) profileBoardPatch.publicId = params.publicId;
  await setDoc(doc(db, "leaderboard", user.uid), profileBoardPatch, { merge: true }).catch(() => {});
}

export async function createSupportTicket(params: {
  userName: string;
  category: string;
  referenceId: string;
  subject: string;
  message: string;
}) {
  const user = requireUser();
  if (params.subject.trim().length < 3) throw new Error("Subject must be at least 3 characters.");
  if (params.message.trim().length < 5) throw new Error("Message must be at least 5 characters.");
  await setDoc(doc(collection(db, "support_tickets")), {
    userId: user.uid,
    userName: params.userName.slice(0, 80),
    category: params.category.slice(0, 40),
    referenceId: params.referenceId.trim().slice(0, 80),
    subject: params.subject.trim().slice(0, 120),
    message: params.message.trim().slice(0, 1500),
    status: "OPEN",
    adminReply: "",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
}
