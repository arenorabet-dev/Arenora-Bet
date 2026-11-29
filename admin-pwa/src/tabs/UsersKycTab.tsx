import { useState } from "react";
import { UserProfile, formatInr } from "../types";
import { adjustUserWallet, reviewKyc, toggleBanUser } from "../services/adminFirestore";

interface Props {
  users: UserProfile[];
  notify: (msg: string, isError?: boolean) => void;
}

export function UsersKycTab({ users, notify }: Props) {
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [adjustTarget, setAdjustTarget] = useState<UserProfile | null>(null);
  const [bucket, setBucket] = useState<"DEPOSIT" | "WINNING" | "BONUS">("DEPOSIT");
  const [delta, setDelta] = useState("100");
  const [reason, setReason] = useState("");

  const pendingKyc = users.filter((u) => u.kycStatus === "PENDING");
  const filtered = users.filter(
    (u) =>
      !search.trim() ||
      u.name.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase()) ||
      u.phone.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-5">
      <div className="space-y-2.5">
        <h3 className="text-base font-bold text-white">Pending KYC Submissions ({pendingKyc.length})</h3>
        {pendingKyc.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 bg-slatecard p-4 text-sm text-slate-400">No pending KYC requests.</div>
        ) : (
          pendingKyc.map((u) => (
            <div key={u.id} className="rounded-2xl border border-amber-500/40 bg-slatecard p-4 space-y-2.5">
              <div className="font-bold text-white">{u.name} ({u.email})</div>
              <div className="text-xs text-amber-300">PAN: {u.kycPanNumber} | Govt ID: {u.kycGovIdNumber}</div>
              {u.kycImageBase64 && (
                <img
                  src={`data:image/jpeg;base64,${u.kycImageBase64}`}
                  alt="KYC document"
                  className="max-h-48 w-full rounded-xl object-contain bg-obsidian-deep"
                />
              )}
              <div className="grid grid-cols-2 gap-2">
                <button
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await reviewKyc(u.userId || u.id, true);
                      notify("KYC verified.");
                    } catch (err) {
                      notify((err as Error).message, true);
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="rounded-xl bg-emerald-500 py-2 text-sm font-bold text-slate-950"
                >
                  Verify KYC
                </button>
                <button
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await reviewKyc(u.userId || u.id, false);
                      notify("KYC rejected.");
                    } catch (err) {
                      notify((err as Error).message, true);
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="rounded-xl bg-red-500/20 py-2 text-sm font-bold text-red-300 border border-red-500/40"
                >
                  Reject
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search players by name, email, or phone..."
        className="w-full rounded-xl border border-slate-700 bg-slatecard px-3.5 py-2.5 text-sm text-white"
      />

      <div className="space-y-2.5">
        {filtered.map((u) => {
          const uid = u.userId || u.id;
          return (
            <div key={uid} className="rounded-2xl border border-slate-800 bg-slatecard p-4 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-bold text-white">{u.name}</div>
                  <div className="text-xs text-slate-400">{u.email} &bull; {u.phone}</div>
                  <div className="text-xs text-emerald-300 tabular-nums mt-0.5">
                    Dep: {formatInr(u.depositBalance)} | Win: {formatInr(u.winningBalance)} | Bon: {formatInr(u.bonusBalance)}
                  </div>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                    u.accountStatus === "BANNED" ? "bg-red-500/20 text-red-300" : "bg-emerald-500/20 text-emerald-300"
                  }`}
                >
                  {u.accountStatus}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setAdjustTarget(u)}
                  className="rounded-xl border border-slate-700 py-2 text-xs font-semibold text-white"
                >
                  Adjust Wallet
                </button>
                <button
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await toggleBanUser(uid, u.accountStatus !== "BANNED");
                      notify(u.accountStatus === "BANNED" ? "User unbanned." : "User banned.");
                    } catch (err) {
                      notify((err as Error).message, true);
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className={`rounded-xl py-2 text-xs font-bold ${
                    u.accountStatus === "BANNED"
                      ? "bg-emerald-500 text-slate-950"
                      : "bg-red-500/20 text-red-300 border border-red-500/40"
                  }`}
                >
                  {u.accountStatus === "BANNED" ? "Unban" : "Ban User"}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {adjustTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slatecard p-5 space-y-3">
            <h3 className="text-base font-bold text-white">Adjust Wallet: {adjustTarget.name}</h3>
            <div className="grid grid-cols-3 gap-2">
              {(["DEPOSIT", "WINNING", "BONUS"] as const).map((b) => (
                <button
                  key={b}
                  onClick={() => setBucket(b)}
                  className={`rounded-xl py-2 text-xs font-bold ${
                    bucket === b ? "bg-amber-500 text-slate-950" : "bg-obsidian-deep text-slate-300"
                  }`}
                >
                  {b}
                </button>
              ))}
            </div>
            <input type="number" value={delta} onChange={(e) => setDelta(e.target.value)} placeholder="Amount (negative to deduct)" className="w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white" />
            <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Mandatory Audit Reason" className="w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white" />
            <div className="flex justify-end gap-2">
              <button onClick={() => setAdjustTarget(null)} className="rounded-xl px-4 py-2 text-sm text-slate-300">Cancel</button>
              <button
                disabled={busy || reason.trim().length < 3 || !Number(delta)}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await adjustUserWallet(adjustTarget.userId || adjustTarget.id, bucket, Number(delta), reason);
                    setAdjustTarget(null);
                    setReason("");
                    notify("Wallet adjusted & audit logged.");
                  } catch (err) {
                    notify((err as Error).message, true);
                  } finally {
                    setBusy(false);
                  }
                }}
                className="rounded-xl bg-emerald-500 px-4 py-2 text-sm font-bold text-slate-950 disabled:opacity-40"
              >
                Apply
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
