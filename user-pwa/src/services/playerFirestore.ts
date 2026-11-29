import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword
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
import { auth, db, functions } from "../firebase";
import { GameRound, PromoCode, Tournament } from "../types";

function requireUser() {
  const u = auth.currentUser;
  if (!u) throw new Error("Please sign in to continue.");
  return u;
}

export async function signInPlayer(email: string, password: string) {
  await signInWithEmailAndPassword(auth, email.trim(), password);
}

export async function sendResetPassword(email: string) {
  const clean = email.trim();
  if (!clean.includes("@")) throw new Error("Enter a valid email address.");
  await sendPasswordResetEmail(auth, clean);
}

export async function validateReferralCode(codeRaw: string): Promise<{ valid: boolean; ownerId?: string }> {
  const code = codeRaw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
  if (code.length < 4) return { valid: false };
  const snap = await getDoc(doc(db, "referral_codes", code));
  if (!snap.exists()) return { valid: false };
  return { valid: true, ownerId: String(snap.get("userId") || "") };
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
  if (!email.includes("@")) throw new Error("Enter a valid email address.");
  if (params.password.length < 8) throw new Error("Password must be at least 8 characters.");
  if (!/^[6-9][0-9]{9}$/.test(cleanPhone)) throw new Error("Enter a valid 10-digit Indian mobile number.");
  if (!params.ageAndStateDeclared) throw new Error("18+ & non-restricted state confirmation is required.");
  if (!params.tcAccepted) throw new Error("Please accept the Terms & Privacy Policy.");

  const cred = await createUserWithEmailAndPassword(auth, email, params.password);
  const uid = cred.user.uid;
  const myRefCode = `AR${uid.slice(0, 4).toUpperCase()}${Math.floor(100 + Math.random() * 899)}`;

  const refInput = (params.referralCodeInput || "").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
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
      const phoneSnap = await tx.get(phoneRef);
      if (phoneSnap.exists()) {
        throw new Error("This mobile number is already registered.");
      }

      tx.set(phoneRef, {
        userId: uid,
        createdAt: serverTimestamp()
      });

      tx.set(doc(db, "referral_codes", myRefCode), {
        userId: uid,
        code: myRefCode,
        createdAt: serverTimestamp()
      });

      tx.set(doc(db, "users", uid), {
        userId: uid,
        name: name.slice(0, 80),
        email: email.slice(0, 120),
        phone: `+91${cleanPhone}`,
        role: "USER",
        accountStatus: "ACTIVE",
        kycStatus: "UNVERIFIED",
        depositBalance: 0,
        winningBalance: 0,
        bonusBalance: 0,
        savedUpiId: "",
        savedBankAccount: "",
        savedBankIfsc: "",
        referralCode: myRefCode,
        referredBy: referrerId ? refInput : "",
        referralRewarded: false,
        ageAndStateDeclared: true,
        tcAccepted: true,
        createdAt: serverTimestamp(),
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
    throw err;
  }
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
  const months = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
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
      title: "Color Prediction 3-Min",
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

  if (!sel) throw new Error("Select an option before placing a bet.");
  if (round.status !== "OPEN") throw new Error("This round is already closed.");
  if (round.endsAtMillis && round.endsAtMillis > 0) {
    const remMs = round.endsAtMillis - Date.now();
    if (remMs <= 30000) {
      throw new Error("Betting locked for the final 30 seconds!");
    }
  }
  if (stake < round.minStake || stake > round.maxStake) {
    throw new Error(`Stake must be between ₹${round.minStake} and ₹${round.maxStake}.`);
  }

  let mult = round.payoutMultiplier;
  if (round.gameType === "BIG_SMALL") {
    mult = /^[0-9]$/.test(sel) ? (round.singleNumberMultiplier || 9.0) : 1.95;
  } else if (round.gameType === "COLOR_PREDICTION") {
    if (/^[0-9]$/.test(sel)) mult = round.singleNumberMultiplier || 9.0;
    else if (sel === "VIOLET") mult = 4.5;
    else mult = 2.0;
  }
  const potentialPayout = Math.round(stake * mult * 100) / 100;

  await runTransaction(db, async (tx) => {
    const userRef = doc(db, "users", user.uid);
    const roundRef = doc(db, "game_rounds", round.id);
    const uSnap = await tx.get(userRef);
    const rSnap = await tx.get(roundRef);

    if (!uSnap.exists()) throw new Error("User profile missing.");
    if (uSnap.get("accountStatus") === "BANNED") throw new Error("Account is blocked.");
    if (!rSnap.exists() || rSnap.get("status") !== "OPEN") throw new Error("Round is no longer open.");

    const dep = Number(uSnap.get("depositBalance") || 0);
    const win = Number(uSnap.get("winningBalance") || 0);
    const bon = Number(uSnap.get("bonusBalance") || 0);

    const maxBonusUse = Math.min(bon, Math.floor(stake * 0.15));
    let rem = stake - maxBonusUse;
    const useDep = Math.min(dep, rem);
    rem -= useDep;
    const useWin = Math.min(win, rem);
    rem -= useWin;

    if (rem > 0.001) {
      throw new Error("Insufficient wallet balance. Deposit INR to play.");
    }

    tx.update(userRef, {
      depositBalance: Math.round((dep - useDep) * 100) / 100,
      winningBalance: Math.round((win - useWin) * 100) / 100,
      bonusBalance: Math.round((bon - maxBonusUse) * 100) / 100,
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
      description: `${round.title}: Pick #${sel} (Win up to ₹${Math.round(potentialPayout)})`.slice(0, 250),
      status: "COMPLETED",
      createdAt: serverTimestamp()
    });
  });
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
  if (ffUid.length < 5 || ffUid.length > 20) throw new Error("Free Fire UID must be 5–20 chars.");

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

    const maxBonusUse = Math.min(bon, Math.floor(fee * 0.15));
    let rem = fee - maxBonusUse;
    const useDep = Math.min(dep, rem);
    rem -= useDep;
    const useWin = Math.min(win, rem);
    rem -= useWin;
    if (rem > 0.001) throw new Error("Insufficient balance to join tournament.");

    if (fee > 0) {
      tx.update(userRef, {
        depositBalance: Math.round((dep - useDep) * 100) / 100,
        winningBalance: Math.round((win - useWin) * 100) / 100,
        bonusBalance: Math.round((bon - maxBonusUse) * 100) / 100,
        updatedAt: serverTimestamp()
      });
    }

    tx.update(tRef, {
      filledSlots: filled + 1,
      updatedAt: serverTimestamp()
    });

    tx.set(regRef, {
      tournamentId: t.id,
      userId: user.uid,
      userName: String(uSnap.get("name") || "Player"),
      ign,
      uid: ffUid,
      entryFeePaid: fee,
      kills: 0,
      prizeWon: 0,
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

export async function validatePromoCodeForDeposit(
  codeRaw: string,
  depositAmount: number
): Promise<{ promo: PromoCode; bonusAmount: number }> {
  requireUser();
  const clean = codeRaw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
  if (clean.length < 2) throw new Error("Enter a valid promo code.");
  const snap = await getDoc(doc(db, "promo_codes", clean));
  if (!snap.exists()) throw new Error("Promo code not found.");
  const p = { id: snap.id, ...(snap.data() as Omit<PromoCode, "id">) };
  if (!p.active) throw new Error("This promo code is currently paused.");
  if (p.usedCount >= p.maxUses) throw new Error("This promo code has reached its max redemptions.");
  if (depositAmount < p.minDeposit) {
    throw new Error(`Minimum deposit ₹${p.minDeposit} required for ${p.code}.`);
  }
  const rawBonus =
    p.bonusType === "PERCENT"
      ? Math.round((depositAmount * p.bonusValue) / 100)
      : Math.round(p.bonusValue);
  const bonusAmount = p.maxBonus > 0 ? Math.min(rawBonus, p.maxBonus) : rawBonus;
  return { promo: p, bonusAmount };
}

export async function submitDeposit(params: {
  userName: string;
  amount: number;
  paymentMethod: "UPI" | "CRYPTO";
  cryptoNetwork?: string;
  cryptoAmount?: string;
  utrNumber: string;
  upiIdUsed: string;
  screenshotBase64?: string;
  promoCode?: string;
  promoBonusAmount?: number;
}) {
  const user = requireUser();
  const utr = params.utrNumber.trim();
  if (utr.length < 8) throw new Error("Enter a valid UTR / Transaction ID (min 8 characters).");
  if (params.amount < 10) throw new Error("Minimum deposit is ₹10.");

  const payload: Record<string, unknown> = {
    userId: user.uid,
    userName: params.userName.slice(0, 80),
    amount: params.amount,
    paymentMethod: params.paymentMethod,
    utrNumber: utr.slice(0, 100),
    upiIdUsed: params.upiIdUsed.slice(0, 140),
    status: "PENDING",
    adminRemark: "",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };

  if (params.paymentMethod === "CRYPTO") {
    if (params.cryptoNetwork) payload.cryptoNetwork = params.cryptoNetwork.slice(0, 50);
    if (params.cryptoAmount) payload.cryptoAmount = params.cryptoAmount.slice(0, 40);
  }
  if (params.screenshotBase64) {
    payload.screenshotBase64 = params.screenshotBase64.slice(0, 290000);
  }
  if (params.promoCode && (params.promoBonusAmount || 0) > 0) {
    payload.promoCode = params.promoCode.trim().toUpperCase().slice(0, 32);
    payload.promoBonusAmount = Math.round(params.promoBonusAmount || 0);
  }

  await setDoc(doc(collection(db, "deposits")), payload);
}

export async function submitWithdrawal(params: {
  userName: string;
  grossAmount: number;
  payoutMethod: "UPI" | "BANK" | "CRYPTO";
  upiId?: string;
  bankAccount?: string;
  bankIfsc?: string;
  cryptoNetwork?: string;
  cryptoAddress?: string;
}) {
  const user = requireUser();
  const gross = Math.floor(params.grossAmount);
  if (gross < 100) throw new Error("Minimum withdrawal is ₹100.");
  if (params.payoutMethod === "UPI" && (!params.upiId || params.upiId.trim().length < 4)) {
    throw new Error("Enter a valid UPI ID.");
  }
  if (
    params.payoutMethod === "BANK" &&
    (!params.bankAccount || params.bankAccount.trim().length < 6 || !params.bankIfsc || params.bankIfsc.trim().length < 6)
  ) {
    throw new Error("Enter valid Bank Account & IFSC.");
  }
  if (params.payoutMethod === "CRYPTO" && (!params.cryptoAddress || params.cryptoAddress.trim().length < 8)) {
    throw new Error("Enter a valid Crypto Wallet Address.");
  }

  const tds = Math.round(gross * 0.3 * 100) / 100;
  const net = Math.round((gross - tds) * 100) / 100;

  await runTransaction(db, async (tx) => {
    const userRef = doc(db, "users", user.uid);
    const uSnap = await tx.get(userRef);
    if (!uSnap.exists()) throw new Error("User profile missing.");
    if (uSnap.get("accountStatus") === "BANNED") throw new Error("Account is blocked.");

    const curWin = Number(uSnap.get("winningBalance") || 0);
    if (curWin < gross) throw new Error("Insufficient Winning Balance.");

    tx.update(userRef, {
      winningBalance: Math.round((curWin - gross) * 100) / 100,
      updatedAt: serverTimestamp()
    });

    const wdRef = doc(collection(db, "withdrawals"));
    const wdData: Record<string, unknown> = {
      userId: user.uid,
      userName: params.userName.slice(0, 80),
      grossAmount: gross,
      tdsAmount: tds,
      netPayoutAmount: net,
      payoutMethod: params.payoutMethod,
      upiId: (params.upiId || "").trim().slice(0, 100),
      bankAccount: (params.bankAccount || "").trim().slice(0, 30),
      bankIfsc: (params.bankIfsc || "").trim().toUpperCase().slice(0, 20),
      status: "PENDING",
      payoutUtr: "",
      adminRemark: "",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };
    if (params.payoutMethod === "CRYPTO") {
      wdData.cryptoNetwork = (params.cryptoNetwork || "USDT (TRC20)").slice(0, 50);
      wdData.cryptoAddress = (params.cryptoAddress || "").trim().slice(0, 140);
    }
    tx.set(wdRef, wdData);

    tx.set(doc(collection(db, "transactions")), {
      userId: user.uid,
      type: "WITHDRAWAL",
      walletBucket: "WINNING",
      amount: gross,
      tdsAmount: tds,
      netAmount: net,
      referenceId: wdRef.id.slice(0, 24),
      description: `Withdrawal request (${params.payoutMethod} • Net ₹${Math.round(net)})`,
      status: "PENDING",
      createdAt: serverTimestamp()
    });
  });
}

export async function savePayoutDetails(params: {
  name: string;
  phone: string;
  savedUpiId: string;
  savedBankAccount: string;
  savedBankIfsc: string;
}) {
  const user = requireUser();
  await updateDoc(doc(db, "users", user.uid), {
    name: params.name.trim().slice(0, 80),
    phone: params.phone.trim().slice(0, 24),
    savedUpiId: params.savedUpiId.trim().slice(0, 100),
    savedBankAccount: params.savedBankAccount.trim().slice(0, 30),
    savedBankIfsc: params.savedBankIfsc.trim().toUpperCase().slice(0, 20),
    updatedAt: serverTimestamp()
  });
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
