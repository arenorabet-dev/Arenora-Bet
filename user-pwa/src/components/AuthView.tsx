import { useEffect, useState } from "react";
import { CheckCircle2, Eye, EyeOff, KeyRound, ShieldCheck, XCircle } from "lucide-react";
import {
  createPlayerAccount,
  sendResetPassword,
  signInPlayer,
  validateReferralCode
} from "../services/playerFirestore";
import { InstallPrompt } from "./InstallPrompt";

interface Props {
  notify: (msg: string, isError?: boolean) => void;
}

export function AuthView({ notify }: Props) {
  const [mode, setMode] = useState<"LOGIN" | "SIGNUP">("LOGIN");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [referralCode, setReferralCode] = useState("");
  const [refValid, setRefValid] = useState<boolean | null>(null);
  const [ageDeclared, setAgeDeclared] = useState(false);
  const [tcAccepted, setTcAccepted] = useState(false);
  const [busy, setBusy] = useState(false);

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
    setBusy(true);
    try {
      if (mode === "LOGIN") {
        await signInPlayer(email, password);
      } else {
        await createPlayerAccount({
          name,
          email,
          password,
          phone,
          referralCodeInput: referralCode,
          ageAndStateDeclared: ageDeclared,
          tcAccepted
        });
        notify("Welcome to Arenora Bet! Account ready.");
      }
    } catch (err) {
      notify((err as Error).message, true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-obsidian px-4 py-6 safe-top safe-bottom flex flex-col items-center justify-center">
      <div className="w-full max-w-md space-y-4">
        <InstallPrompt />

        <div className="rounded-3xl border border-slate-800 bg-slatecard p-6 shadow-2xl space-y-5">
          {/* Pro-Developer Dark Header + Logo */}
          <div className="flex flex-col items-center text-center space-y-2">
            <img
              src="/arenora-logo.png"
              alt="Arenora Bet Logo"
              className="h-24 w-24 rounded-2xl border border-amber-500/40 bg-obsidian-deep object-contain p-1 shadow-lg"
            />
            <div>
              <h1 className="text-2xl font-black tracking-tight text-white">ARENORA BET</h1>
              <p className="text-xs font-semibold text-amber-400">
                Free Fire Custom Rooms &bull; Real INR Rewards
              </p>
            </div>
          </div>

          {/* Mode Switcher */}
          <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-slate-800 bg-obsidian-deep p-1">
            <button
              type="button"
              onClick={() => setMode("LOGIN")}
              className={`rounded-xl py-2.5 text-xs font-bold transition ${
                mode === "LOGIN" ? "bg-amber-500 text-slate-950" : "text-slate-300"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setMode("SIGNUP")}
              className={`rounded-xl py-2.5 text-xs font-bold transition ${
                mode === "SIGNUP" ? "bg-amber-500 text-slate-950" : "text-slate-300"
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            {mode === "SIGNUP" && (
              <>
                <label className="block text-xs text-slate-400">
                  Full Name
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your full name"
                    className="mt-1 w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3.5 py-2.5 text-sm text-white outline-none focus:border-amber-500"
                  />
                </label>
                <label className="block text-xs text-slate-400">
                  Mobile Number (+91)
                  <input
                    required
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="10-digit Indian mobile"
                    className="mt-1 w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3.5 py-2.5 text-sm text-white outline-none focus:border-amber-500"
                  />
                </label>
              </>
            )}

            <label className="block text-xs text-slate-400">
              Email Address
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1 w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3.5 py-2.5 text-sm text-white outline-none focus:border-amber-500"
              />
            </label>

            <label className="block text-xs text-slate-400">
              Password
              <div className="relative mt-1">
                <input
                  required
                  type={showPass ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 8 characters"
                  className="w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3.5 py-2.5 pr-10 text-sm text-white outline-none focus:border-amber-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label="Toggle password visibility"
                  className="absolute right-3 top-2.5 text-slate-400"
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {mode === "SIGNUP" && password.length > 0 && (
                <div className="mt-1.5 flex items-center gap-1.5">
                  <div className={`h-1 flex-1 rounded-full ${strength >= 1 ? "bg-red-400" : "bg-slate-800"}`} />
                  <div className={`h-1 flex-1 rounded-full ${strength >= 2 ? "bg-amber-400" : "bg-slate-800"}`} />
                  <div className={`h-1 flex-1 rounded-full ${strength >= 3 ? "bg-emerald-400" : "bg-slate-800"}`} />
                  <span className="text-[10px] text-slate-400">
                    {strength === 3 ? "Strong" : strength === 2 ? "Good" : "Weak"}
                  </span>
                </div>
              )}
            </label>

            {mode === "SIGNUP" && (
              <>
                <label className="block text-xs text-slate-400">
                  Referral Code (Optional)
                  <div className="relative mt-1">
                    <input
                      value={referralCode}
                      onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                      placeholder="ARXXXX"
                      className="w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3.5 py-2.5 pr-9 text-sm uppercase text-white outline-none focus:border-amber-500"
                    />
                    {refValid === true && (
                      <CheckCircle2 className="absolute right-3 top-2.5 h-4 w-4 text-emerald-400" />
                    )}
                    {refValid === false && (
                      <XCircle className="absolute right-3 top-2.5 h-4 w-4 text-red-400" />
                    )}
                  </div>
                </label>

                <label className="flex items-start gap-2.5 text-xs text-slate-300 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={ageDeclared}
                    onChange={(e) => setAgeDeclared(e.target.checked)}
                    className="mt-0.5 accent-amber-500"
                  />
                  <span>I am 18+ years old and do not reside in a restricted Indian state (AP, AS, NL, OR, SK, TG, TN).</span>
                </label>
                <label className="flex items-start gap-2.5 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={tcAccepted}
                    onChange={(e) => setTcAccepted(e.target.checked)}
                    className="mt-0.5 accent-amber-500"
                  />
                  <span>I agree to Arenora Bet&apos;s Terms of Service &amp; Fair Play Policy.</span>
                </label>
              </>
            )}

            <button
              disabled={busy}
              className="w-full rounded-xl bg-amber-500 py-3 text-sm font-extrabold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
            >
              {busy ? "Please wait..." : mode === "LOGIN" ? "Sign In to Arena" : "Create Account & Enter"}
            </button>

            {mode === "LOGIN" && (
              <button
                type="button"
                onClick={async () => {
                  try {
                    await sendResetPassword(email);
                    notify("Password reset link sent to your email.");
                  } catch (err) {
                    notify((err as Error).message, true);
                  }
                }}
                className="flex w-full items-center justify-center gap-1.5 pt-1 text-xs font-semibold text-sky-400 hover:underline"
              >
                <KeyRound className="h-3.5 w-3.5" /> Forgot Password?
              </button>
            )}
          </form>

          <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500 pt-1 border-t border-slate-800/80">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            <span>Encrypted Real-INR Wallet &bull; Instant Lobby Settlement</span>
          </div>
        </div>
      </div>
    </div>
  );
}
