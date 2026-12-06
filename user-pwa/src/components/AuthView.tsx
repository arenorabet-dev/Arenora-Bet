import { useEffect, useState } from "react";
import { CheckCircle2, Eye, EyeOff, KeyRound, ShieldCheck, XCircle } from "lucide-react";
import {
  createPlayerAccount,
  isDisposableEmail,
  sendResetPassword,
  signInPlayer,
  validateReferralCode
} from "../services/playerFirestore";
import { InstallPrompt } from "./InstallPrompt";
import { SliderPuzzleCaptcha } from "./ui/SliderPuzzleCaptcha";

interface Props {
  notify: (msg: string, isError?: boolean) => void;
}

export function AuthView({ notify }: Props) {
  const [mode, setMode] = useState<"LOGIN" | "SIGNUP">("LOGIN");
  const [name, setName] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [referralCode, setReferralCode] = useState("");
  const [refValid, setRefValid] = useState<boolean | null>(null);
  const [ageDeclared, setAgeDeclared] = useState(false);
  const [tcAccepted, setTcAccepted] = useState(false);
  const [captchaVerified, setCaptchaVerified] = useState(false);
  const [captchaReset, setCaptchaReset] = useState(0);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockUntilMs, setLockUntilMs] = useState<number>(() => {
    try {
      return Number(window.localStorage.getItem("arenora_auth_lock_until") || 0);
    } catch {
      return 0;
    }
  });
  const [nowMs, setNowMs] = useState(Date.now());
  const [busy, setBusy] = useState(false);

  const rateLimitSec = Math.max(0, Math.ceil((lockUntilMs - nowMs) / 1000));
  const isRateLimited = rateLimitSec > 0;

  useEffect(() => {
    if (!isRateLimited) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [isRateLimited]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get("ref");
    if (ref && ref.trim().length >= 4) {
      setReferralCode(ref.trim().toUpperCase());
      setMode("SIGNUP");
    }
  }, []);

  useEffect(() => {
    const clean = referralCode.trim().toUpperCase();
    if (clean.length < 4) {
      setRefValid(null);
      return;
    }
    let active = true;
    const t = window.setTimeout(async () => {
      const res = await validateReferralCode(clean).catch(() => ({ valid: false }));
      if (active) setRefValid(res.valid);
    }, 350);
    return () => {
      active = false;
      window.clearTimeout(t);
    };
  }, [referralCode]);

  const strength =
    password.length === 0
      ? 0
      : password.length < 8
        ? 1
        : /[A-Z]/.test(password) && /[0-9]/.test(password)
          ? 3
          : 2;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isRateLimited) {
      notify(`Too many attempts. Wait ${rateLimitSec}s before trying again.`, true);
      return;
    }
    if (!captchaVerified) {
      notify("Complete the puzzle slider verification first.", true);
      return;
    }
    if (mode === "SIGNUP" && isDisposableEmail(identifier)) {
      notify("Temporary or disposable email addresses are blocked.", true);
      return;
    }
    setBusy(true);
    try {
      if (mode === "LOGIN") {
        await signInPlayer(identifier, password);
      } else {
        const res = await createPlayerAccount({
          name,
          email: identifier,
          password,
          phone,
          referralCodeInput: referralCode,
          ageAndStateDeclared: ageDeclared,
          tcAccepted
        });
        notify(
          res.verificationSent
            ? `Welcome! ID ${res.publicId} created. Verification email sent — check Inbox or Spam.`
            : `Welcome to Arenora Bet! Your unique ID ${res.publicId} is ready.`
        );
      }
      setFailedAttempts(0);
    } catch (err) {
      const nextFails = failedAttempts + 1;
      if (nextFails >= 5) {
        const until = Date.now() + 60000;
        setLockUntilMs(until);
        setNowMs(Date.now());
        setFailedAttempts(0);
        try {
          window.localStorage.setItem("arenora_auth_lock_until", String(until));
        } catch {
          // ignore
        }
        notify("Too many failed attempts. Please wait 60 seconds.", true);
      } else {
        setFailedAttempts(nextFails);
        notify((err as Error).message, true);
      }
      setCaptchaVerified(false);
      setCaptchaReset((c) => c + 1);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen arena-bg px-4 py-6 safe-top safe-bottom flex flex-col items-center justify-center">
      <div className="w-full max-w-md space-y-4">
        <InstallPrompt />

        <div className="gaming-card p-6 space-y-5 border-[#7C83FF]/30 shadow-2xl">
          <div className="flex flex-col items-center text-center space-y-2.5">
            <img
              src="/logo.webp"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src = "/logo.png";
              }}
              alt="Arenora Bet Logo"
              className="h-24 w-24 rounded-2xl border border-[#7C83FF]/50 bg-[#15123A] object-contain p-1.5 shadow-[0_0_24px_rgba(124,131,255,0.3)]"
            />
            <div>
              <h1 className="font-display text-2xl font-black tracking-wider text-white">
                ARENORA <span className="text-[#FFC933]">BET</span>
              </h1>
              <p className="text-xs font-semibold text-[#7C83FF]">
                Free Fire Custom Rooms &bull; Real INR Rewards
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-[#15123A] p-1 border border-white/[0.06]">
            <button
              type="button"
              onClick={() => {
                setMode("LOGIN");
                setCaptchaVerified(false);
                setCaptchaReset((c) => c + 1);
              }}
              className={`rounded-xl py-2.5 font-display text-xs font-bold transition ${
                mode === "LOGIN"
                  ? "bg-gradient-to-r from-[#7C83FF] to-[#A855F7] text-white shadow-md"
                  : "text-[#8F8CB8]"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("SIGNUP");
                setCaptchaVerified(false);
                setCaptchaReset((c) => c + 1);
              }}
              className={`rounded-xl py-2.5 font-display text-xs font-bold transition ${
                mode === "SIGNUP"
                  ? "bg-gradient-to-r from-[#7C83FF] to-[#A855F7] text-white shadow-md"
                  : "text-[#8F8CB8]"
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            {mode === "SIGNUP" && (
              <>
                <label className="block text-xs text-[#8F8CB8]">
                  Full Name
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your gamer name"
                    className="mt-1 w-full rounded-xl border border-white/10 bg-[#15123A] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#7C83FF]"
                  />
                </label>
                <label className="block text-xs text-[#8F8CB8]">
                  Mobile Number (+91)
                  <input
                    required
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="10-digit mobile number"
                    className="mt-1 w-full rounded-xl border border-white/10 bg-[#15123A] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#7C83FF]"
                  />
                </label>
              </>
            )}

            <label className="block text-xs text-[#8F8CB8]">
              {mode === "LOGIN" ? "Email / Phone / User ID (ARN...)" : "Email Address"}
              <input
                required
                type={mode === "LOGIN" ? "text" : "email"}
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder={
                  mode === "LOGIN"
                    ? "you@example.com or 9876543210 or ARN482910"
                    : "you@example.com"
                }
                className="mt-1 w-full rounded-xl border border-white/10 bg-[#15123A] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#7C83FF]"
              />
            </label>

            <label className="block text-xs text-[#8F8CB8]">
              Password
              <div className="relative mt-1">
                <input
                  required
                  type={showPass ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 8 characters"
                  className="w-full rounded-xl border border-white/10 bg-[#15123A] px-3.5 py-2.5 pr-10 text-sm text-white outline-none focus:border-[#7C83FF]"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label="Toggle password visibility"
                  className="absolute right-3 top-2.5 text-[#8F8CB8]"
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {mode === "SIGNUP" && password.length > 0 && (
                <div className="mt-1.5 flex items-center gap-1.5">
                  <div className={`h-1 flex-1 rounded-full ${strength >= 1 ? "bg-[#EF4444]" : "bg-white/10"}`} />
                  <div className={`h-1 flex-1 rounded-full ${strength >= 2 ? "bg-[#FFC933]" : "bg-white/10"}`} />
                  <div className={`h-1 flex-1 rounded-full ${strength >= 3 ? "bg-[#22C55E]" : "bg-white/10"}`} />
                  <span className="text-[10px] text-[#8F8CB8]">
                    {strength === 3 ? "Strong" : strength === 2 ? "Good" : "Weak"}
                  </span>
                </div>
              )}
            </label>

            {mode === "SIGNUP" && (
              <>
                <label className="block text-xs text-[#8F8CB8]">
                  Referral Code (Optional)
                  <div className="relative mt-1">
                    <input
                      value={referralCode}
                      onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                      placeholder="ARXXXX"
                      className="w-full rounded-xl border border-white/10 bg-[#15123A] px-3.5 py-2.5 pr-9 text-sm uppercase text-white outline-none focus:border-[#7C83FF]"
                    />
                    {refValid === true && (
                      <CheckCircle2 className="absolute right-3 top-2.5 h-4 w-4 text-[#22C55E]" />
                    )}
                    {refValid === false && (
                      <XCircle className="absolute right-3 top-2.5 h-4 w-4 text-[#EF4444]" />
                    )}
                  </div>
                </label>

                <label className="flex items-start gap-2.5 text-xs text-[#8F8CB8] cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={ageDeclared}
                    onChange={(e) => setAgeDeclared(e.target.checked)}
                    className="mt-0.5 accent-[#7C83FF]"
                  />
                  <span>I confirm I am 18+ years old and reside where esports rewards are permitted.</span>
                </label>
                <label className="flex items-start gap-2.5 text-xs text-[#8F8CB8] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={tcAccepted}
                    onChange={(e) => setTcAccepted(e.target.checked)}
                    className="mt-0.5 accent-[#7C83FF]"
                  />
                  <span>I agree to Arenora Bet&apos;s Terms of Service &amp; Fair Play Policy.</span>
                </label>
              </>
            )}

            <SliderPuzzleCaptcha
              verified={captchaVerified}
              onVerifyChange={setCaptchaVerified}
              resetSignal={captchaReset}
            />

            {isRateLimited && (
              <div className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/15 px-3 py-2 text-center text-xs font-bold text-[#FCA5A5]">
                Too many failed attempts. Retry in {rateLimitSec}s.
              </div>
            )}

            <button
              disabled={busy || !captchaVerified || isRateLimited}
              className="touch-target w-full rounded-2xl bg-gradient-to-r from-[#7C83FF] to-[#A855F7] py-3 font-display text-sm font-extrabold text-white disabled:opacity-50 gaming-glow-btn"
            >
              {busy
                ? "Please wait..."
                : isRateLimited
                  ? `Locked (${rateLimitSec}s)`
                  : mode === "LOGIN"
                    ? "Sign In to Arena"
                    : "Create Account & Enter"}
            </button>

            {mode === "LOGIN" && (
              <button
                type="button"
                onClick={async () => {
                  try {
                    await sendResetPassword(identifier);
                    notify("Password reset link sent to your linked email.");
                  } catch (err) {
                    notify((err as Error).message, true);
                  }
                }}
                className="flex w-full items-center justify-center gap-1.5 pt-1 text-xs font-semibold text-[#7C83FF] hover:underline"
              >
                <KeyRound className="h-3.5 w-3.5" /> Forgot Password?
              </button>
            )}
          </form>

          <div className="space-y-1.5 text-center text-[11px] text-[#8F8CB8] pt-2 border-t border-white/[0.06]">
            <div className="flex items-center justify-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-[#22C55E]" />
              <span>18+ Only &bull; Manual UPI QR &amp; Crypto INR Wallet</span>
            </div>
            <div className="flex items-center justify-center gap-3 text-[10px]">
              <a
                href="/privacy"
                onClick={(e) => {
                  e.preventDefault();
                  window.history.pushState({}, "", "/privacy");
                  window.dispatchEvent(new PopStateEvent("popstate"));
                }}
                className="text-[#7C83FF] hover:underline"
              >
                Privacy Policy
              </a>
              <span>&bull;</span>
              <a
                href="/terms"
                onClick={(e) => {
                  e.preventDefault();
                  window.history.pushState({}, "", "/terms");
                  window.dispatchEvent(new PopStateEvent("popstate"));
                }}
                className="text-[#7C83FF] hover:underline"
              >
                Terms &amp; Fair Play
              </a>
            </div>
            <div className="text-[10px] opacity-80">Not affiliated with Garena Free Fire.</div>
          </div>
        </div>
      </div>
    </div>
  );
}
