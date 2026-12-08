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
import { getDownloadURL, ref as storageRef, uploadBytes } from "firebase/storage";
import { auth, db, FUNCTIONS_BASE_URL, PLACE_GAME_BET_URL, storage } from "../firebase";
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

function createIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID().replace(/-/g, "");
  }
  return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
}

async function callNetlifyFunction<T = Record<string, unknown>>(
  endpointName: string,
  payload: Record<string, unknown> = {},
  fallbackMsg = "Server request failed. Please try again."
): Promise<T> {
  const user = requireUser();
  let idToken = "";
  try {
    idToken = await user.getIdToken();
  } catch (err) {
    throw new Error(formatAuthError(err));
  }

  let response: Response;
  try {
    response = await fetch(`${FUNCTIONS_BASE_URL}/${endpointName}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${idToken}`
      },
      body: JSON.stringify(payload)
    });
  } catch {
    throw new Error("Unable to reach server right now. Please check your internet connection.");
  }

  const data = (await response.json().catch(() => null)) as
    | ({ success?: boolean; error?: string; message?: string } & T)
    | null;

  if (!response.ok || !data?.success) {
    throw new Error(data?.message || fallbackMsg);
  }
  return data;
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

let inFlightLobbySync: Promise<void> | null = null;
let lastLobbySyncAtMs = 0;

async function postAuthedFunction(endpointName: string, idToken: string) {
  const res = await fetch(`${FUNCTIONS_BASE_URL}/${endpointName}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${idToken}`
    },
    body: JSON.stringify({})
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
}

export async function ensureLiveLobbiesAndSettle() {
  const user = requireUser();
  const nowMs = Date.now();
  if (inFlightLobbySync) return inFlightLobbySync;
  if (nowMs - lastLobbySyncAtMs < 4000) return;

  inFlightLobbySync = (async () => {
    lastLobbySyncAtMs = Date.now();
    const idToken = await user.getIdToken().catch(() => "");
    if (!idToken) return;
    try {
      await postAuthedFunction("settleExpiredGameRounds", idToken);
    } catch {
      await postAuthedFunction("ensureActiveGameLobbies", idToken).catch(() => {});
    }
  })().finally(() => {
    inFlightLobbySync = null;
  });

  return inFlightLobbySync;
}

function mapBetApiError(status: number, codeRaw?: string, msgRaw?: string): string {
  const code = String(codeRaw || "").toUpperCase();
  const msg = String(msgRaw || "").trim();

  if (code === "INSUFFICIENT_BALANCE") {
    return msg || "Insufficient balance. Deposit INR via UPI/Crypto in Wallet.";
  }
  if (code === "BET_LIMIT_EXCEEDED") {
    return msg || "Bet limit exceeded for today.";
  }
  if (code === "ROUND_CLOSED" || code === "ROUND_LOCKED") {
    return msg || "Round closed. Please wait for the next round.";
  }
  if (code === "ACCOUNT_SUSPENDED" || status === 403) {
    return msg || "Account suspended. Contact Arenora Support.";
  }
  if (code === "UNAUTHENTICATED" || status === 401) {
    return msg || "Session expired. Please sign in again.";
  }
  if (code === "ROUND_NOT_FOUND" || status === 404) {
    return msg || "Round not found or expired. Syncing next live round.";
  }
  return msg || "Could not place bet right now. Please try again.";
}

export async function placeGameEntry(params: {
  round: GameRound;
  selection: string;
  stake: number;
  idempotencyKey?: string;
}): Promise<{ entryId: string; potentialPayout: number }> {
  const user = requireUser();
  const { round, stake } = params;
  const sel = params.selection.trim().toUpperCase();

  if (!sel) throw new Error("Select an option before placing your play.");
  if (round.status !== "OPEN") throw new Error("Round closed. This round is already closed.");
  if (round.endsAtMillis && round.endsAtMillis > 0) {
    const remMs = round.endsAtMillis - Date.now();
    if (remMs <= 30000) {
      throw new Error("Round closed for the final 30 seconds!");
    }
  }
  if (!Number.isFinite(stake) || stake < round.minStake || stake > round.maxStake) {
    throw new Error(`Amount must be between ₹${round.minStake} and ₹${round.maxStake}.`);
  }

  let idToken = "";
  try {
    idToken = await user.getIdToken();
  } catch (err) {
    throw new Error(formatAuthError(err));
  }

  const idemKey = params.idempotencyKey || createIdempotencyKey();

  let response: Response;
  try {
    response = await fetch(PLACE_GAME_BET_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${idToken}`
      },
      body: JSON.stringify({
        roundId: round.id,
        selection: sel,
        stake,
        idempotencyKey: idemKey
      })
    });
  } catch {
    throw new Error(
      "Unable to reach bet server right now. Check your connection and try again."
    );
  }

  const payload = (await response.json().catch(() => null)) as
    | {
        success?: boolean;
        entryId?: string;
        potentialPayout?: number;
        error?: string;
        message?: string;
      }
    | null;

  if (!response.ok || !payload?.success) {
    throw new Error(mapBetApiError(response.status, payload?.error, payload?.message));
  }

  return {
    entryId: String(payload.entryId || ""),
    potentialPayout: Number(payload.potentialPayout || 0)
  };
}

export async function joinTournament(params: {
  tournament: Tournament;
  ign: string;
  uid: string;
}) {
  requireUser();
  const ign = params.ign.trim();
  const ffUid = params.uid.trim();
  if (ign.length < 2 || ign.length > 40) throw new Error("In-Game Name must be 2–40 chars.");
  if (ffUid.length < 5 || ffUid.length > 20) throw new Error("Player UID must be 5–20 chars.");

  await callNetlifyFunction(
    "joinTournament",
    {
      tournamentId: params.tournament.id,
      ign,
      uid: ffUid
    },
    "Could not join tournament right now."
  );
}

export async function submitTournamentResultDeclaration(params: {
  tournamentId: string;
  declaredResult: "WIN" | "LOSS";
  screenshotBase64?: string;
}) {
  requireUser();
  const cleanShot = (params.screenshotBase64 || "").trim();
  if (params.declaredResult === "WIN" && cleanShot.length < 30) {
    throw new Error("Please upload your match result screenshot to declare WIN.");
  }
  if (cleanShot.length > 290000) {
    throw new Error("Screenshot is too large. Please try another image.");
  }

  await callNetlifyFunction(
    "submitTournamentDeclaration",
    {
      tournamentId: params.tournamentId,
      declaredResult: params.declaredResult,
      screenshotBase64: params.declaredResult === "WIN" ? cleanShot : ""
    },
    "Could not submit tournament declaration."
  );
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
  requireUser();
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
  }

  const upiUsed =
    params.paymentMethod === "UPI"
      ? (params.upiIdUsed || params.appConfig?.activeUpiId || "admin@upi").slice(0, 140)
      : (`${params.cryptoNetwork || "USDT"}:${params.appConfig?.cryptoWalletAddress || "CRYPTO"}`).slice(
          0,
          140
        );

  await callNetlifyFunction(
    "submitManualDeposit",
    {
      amount,
      paymentMethod: params.paymentMethod,
      utrNumber: refStr.slice(0, 100),
      upiIdUsed: upiUsed,
      cryptoNetwork:
        params.paymentMethod === "CRYPTO"
          ? (params.cryptoNetwork || params.appConfig?.cryptoNetwork || "TRC20").slice(0, 50)
          : undefined,
      cryptoAmount: params.paymentMethod === "CRYPTO" ? (params.cryptoAmount || "").slice(0, 40) : undefined,
      screenshotBase64:
        params.screenshotBase64 && params.screenshotBase64.length <= 290000
          ? params.screenshotBase64
          : undefined,
      promoCode: cleanPromo
    },
    "Could not submit deposit request."
  );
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
  requireUser();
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

  await callNetlifyFunction(
    "requestManualWithdrawal",
    {
      amount: grossAmount,
      payoutMethod: params.payoutMethod,
      upiId: params.payoutMethod === "UPI" ? upiId : "",
      bankAccount: params.payoutMethod === "BANK" ? bankAccount : "",
      bankIfsc: params.payoutMethod === "BANK" ? bankIfsc : "",
      cryptoNetwork: params.payoutMethod === "CRYPTO" ? cryptoNetwork || "TRC20" : "",
      cryptoAddress: params.payoutMethod === "CRYPTO" ? cryptoAddress : ""
    },
    "Could not submit withdrawal request."
  );
}

export async function claimDailyReward(coins = 25): Promise<{ streak: number; coins: number }> {
  const res = await callNetlifyFunction<{ streak?: number; coins?: number }>(
    "claimReward",
    { mode: "DAILY", coins },
    "Could not claim daily bonus right now."
  );
  return {
    streak: Number(res.streak || 1),
    coins: Number(res.coins || coins)
  };
}

export async function redeemPromoCodeDirectly(
  codeRaw: string
): Promise<{ code: string; bonusCoins: number }> {
  const clean = codeRaw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
  if (clean.length < 2) throw new Error("Enter a valid promo code.");

  const res = await callNetlifyFunction<{ code?: string; bonusCoins?: number }>(
    "claimReward",
    { mode: "PROMO", code: clean },
    "Could not redeem promo code."
  );
  return {
    code: String(res.code || clean),
    bonusCoins: Number(res.bonusCoins || 0)
  };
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
