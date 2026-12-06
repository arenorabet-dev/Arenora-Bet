import { useState } from "react";
import { AlertTriangle, Gift, History, ImageOff, KeyRound, Lock, ShieldBan, Trash2, Unlock, Wallet } from "lucide-react";
import { UserProfile, WalletTransaction, formatInr, formatTs } from "../types";
import {
  adminBlockUser,
  adminChangeUserPassword,
  adminDeleteUser,
  adminGrantBonus,
  adminResetUserAvatar,
  adminSetUserBalances,
  adminUnlockAndEditProfile,
  adminUpdateTransactionStatus,
  loadUserTransactionsAdmin
} from "../services/adminFirestore";

interface Props {
  users: UserProfile[];
  notify: (msg: string, isError?: boolean) => void;
}

export function UserDataTab({ users, notify }: Props) {
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);

  const [balTarget, setBalTarget] = useState<UserProfile | null>(null);
  const [depVal, setDepVal] = useState("0");
  const [winVal, setWinVal] = useState("0");
  const [bonVal, setBonVal] = useState("0");
  const [balReason, setBalReason] = useState("");

  const [bonusTarget, setBonusTarget] = useState<UserProfile | null>(null);
  const [bonusAmt, setBonusAmt] = useState("100");
  const [bonusNote, setBonusNote] = useState("Special Admin Bonus");

  const [passTarget, setPassTarget] = useState<UserProfile | null>(null);
  const [newPass, setNewPass] = useState("");

  const [deleteTarget, setDeleteTarget] = useState<UserProfile | null>(null);
  const [inspectAvatar, setInspectAvatar] = useState<UserProfile | null>(null);

  const [editTarget, setEditTarget] = useState<UserProfile | null>(null);
  const [editName, setEditName] = useState("");
  const [editIgn, setEditIgn] = useState("");
  const [editUid, setEditUid] = useState("");
  const [editLocked, setEditLocked] = useState(false);

  const [historyTarget, setHistoryTarget] = useState<UserProfile | null>(null);
  const [historyTx, setHistoryTx] = useState<WalletTransaction[]>([]);
  const [historyFilter, setHistoryFilter] = useState<"ALL" | "DEPOSIT" | "WITHDRAWAL" | "GAME">("ALL");

  async function openHistory(u: UserProfile) {
    const uid = u.userId || u.id;
    setHistoryTarget(u);
    try {
      const list = (await loadUserTransactionsAdmin(uid)) as WalletTransaction[];
      list.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      setHistoryTx(list);
    } catch (err) {
      notify((err as Error).message, true);
    }
  }

  const filtered = users.filter(
    (u) =>
      !search.trim() ||
      u.name.toLowerCase().includes(search.toLowerCase()) ||
      (u.publicId || "").toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase()) ||
      u.phone.toLowerCase().includes(search.toLowerCase()) ||
      u.referralCode.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold text-white">User Data &amp; Account Controls ({users.length})</h2>
      </div>

      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search players by name, ARN ID, email, phone, or referral code..."
        className="w-full rounded-xl border border-slate-700 bg-slatecard px-3.5 py-2.5 text-sm text-white outline-none focus:border-amber-500"
      />

      <div className="space-y-3">
        {filtered.map((u) => {
          const uid = u.userId || u.id;
          const isBanned = u.accountStatus === "BANNED";
          const isLocked = Boolean(u.profileLocked);
          const strikes = u.wrongClaims || 0;
          const initial = (u.name || "P").trim().charAt(0).toUpperCase();
          return (
            <div key={uid} className="rounded-2xl border border-slate-800 bg-slatecard p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => u.avatarUrl && setInspectAvatar(u)}
                    title={u.avatarUrl ? "Inspect profile photo" : "No custom avatar"}
                    className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-700 bg-obsidian-deep text-sm font-black text-amber-300"
                  >
                    {u.avatarUrl ? (
                      <img src={u.avatarUrl} alt={u.name} className="h-full w-full object-cover" />
                    ) : (
                      <span>{initial}</span>
                    )}
                  </button>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-white text-base">{u.name}</span>
                      {u.publicId && (
                        <span className="rounded-md bg-indigo-500/20 border border-indigo-400/30 px-2 py-0.5 text-[10px] font-bold text-indigo-200">
                          {u.publicId}
                        </span>
                      )}
                      {isLocked && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 border border-amber-400/40 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                          <Lock className="h-2.5 w-2.5" /> Identity Locked
                        </span>
                      )}
                      {strikes > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-red-500/20 border border-red-400/40 px-2 py-0.5 text-[10px] font-bold text-red-300">
                          <AlertTriangle className="h-2.5 w-2.5" /> Strikes: {strikes}/3
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-300">
                      {u.email} &bull; {u.phone || "No phone"}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Ref Code: <span className="text-sky-300 font-semibold">{u.referralCode}</span>
                      {u.ffIgn ? ` • IGN: ${u.ffIgn} (${u.ffUid || "—"})` : ""}
                      {u.savedUpiId ? ` • UPI: ${u.savedUpiId}` : ""}
                      {u.savedBankAccount ? ` • Bank: ${u.savedBankAccount} (${u.savedBankIfsc || ""})` : ""}
                      {" • "}Joined {formatTs(u.createdAt)}
                    </div>
                  </div>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                    isBanned ? "bg-red-500/20 text-red-300 border border-red-500/40" : "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                  }`}
                >
                  {u.accountStatus}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-800 bg-obsidian-deep p-2.5 text-xs">
                <div>
                  <div className="text-slate-400">Deposit</div>
                  <div className="font-bold tabular-nums text-white">{formatInr(u.depositBalance)}</div>
                </div>
                <div>
                  <div className="text-slate-400">Winning</div>
                  <div className="font-bold tabular-nums text-emerald-300">{formatInr(u.winningBalance)}</div>
                </div>
                <div>
                  <div className="text-slate-400">Bonus</div>
                  <div className="font-bold tabular-nums text-amber-300">{formatInr(u.bonusBalance)}</div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => {
                    setEditTarget(u);
                    setEditName(u.name || "");
                    setEditIgn(u.ffIgn || "");
                    setEditUid(u.ffUid || "");
                    setEditLocked(isLocked);
                  }}
                  className="inline-flex items-center gap-1 rounded-xl bg-amber-500/15 border border-amber-500/40 px-3 py-1.5 text-xs font-bold text-amber-300"
                >
                  {isLocked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />} Profile Lock / Edit
                </button>
                <button
                  onClick={() => {
                    setBonusTarget(u);
                    setBonusAmt("100");
                    setBonusNote("Special Admin Bonus");
                  }}
                  className="inline-flex items-center gap-1 rounded-xl bg-emerald-500/15 border border-emerald-500/40 px-3 py-1.5 text-xs font-bold text-emerald-300"
                >
                  <Gift className="h-3.5 w-3.5" /> Grant Bonus
                </button>
                <button
                  onClick={() => {
                    setBalTarget(u);
                    setDepVal(String(Math.round(u.depositBalance || 0)));
                    setWinVal(String(Math.round(u.winningBalance || 0)));
                    setBonVal(String(Math.round(u.bonusBalance || 0)));
                    setBalReason("");
                  }}
                  className="inline-flex items-center gap-1 rounded-xl bg-sky-500/15 border border-sky-500/40 px-3 py-1.5 text-xs font-bold text-sky-300"
                >
                  <Wallet className="h-3.5 w-3.5" /> Edit Balances
                </button>
                <button
                  onClick={() => openHistory(u)}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-200"
                >
                  <History className="h-3.5 w-3.5 text-sky-400" /> Payment History
                </button>
                <button
                  onClick={() => {
                    setPassTarget(u);
                    setNewPass("");
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-200"
                >
                  <KeyRound className="h-3.5 w-3.5 text-amber-400" /> Password
                </button>
                <button
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await adminBlockUser(uid, !isBanned);
                      notify(isBanned ? "User unblocked." : "User blocked.");
                    } catch (err) {
                      notify((err as Error).message, true);
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold ${
                    isBanned
                      ? "bg-emerald-500 text-slate-950"
                      : "bg-amber-500/15 text-amber-300 border border-amber-500/40"
                  }`}
                >
                  <ShieldBan className="h-3.5 w-3.5" /> {isBanned ? "Unblock" : "Block"}
                </button>
                {u.avatarUrl && (
                  <button
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await adminResetUserAvatar(uid);
                        notify("Player avatar reset.");
                      } catch (err) {
                        notify((err as Error).message, true);
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-200"
                  >
                    <ImageOff className="h-3.5 w-3.5 text-amber-300" /> Reset Avatar
                  </button>
                )}
                <button
                  disabled={busy}
                  onClick={() => setDeleteTarget(u)}
                  className="inline-flex items-center gap-1 rounded-xl bg-red-500/15 border border-red-500/40 px-3 py-1.5 text-xs font-bold text-red-300"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Edit Balances Modal */}
      {balTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slatecard p-5 space-y-3">
            <h3 className="text-base font-bold text-white">Set Balances: {balTarget.name}</h3>
            <div className="grid grid-cols-3 gap-2">
              <label className="text-xs text-slate-400">
                Deposit ₹
                <input type="number" value={depVal} onChange={(e) => setDepVal(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white" />
              </label>
              <label className="text-xs text-slate-400">
                Winning ₹
                <input type="number" value={winVal} onChange={(e) => setWinVal(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white" />
              </label>
              <label className="text-xs text-slate-400">
                Bonus ₹
                <input type="number" value={bonVal} onChange={(e) => setBonVal(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white" />
              </label>
            </div>
            <input
              value={balReason}
              onChange={(e) => setBalReason(e.target.value)}
              placeholder="Audit reason (optional)"
              className="w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white"
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setBalTarget(null)} className="rounded-xl px-4 py-2 text-sm text-slate-300">Cancel</button>
              <button
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await adminSetUserBalances(
                      balTarget.userId || balTarget.id,
                      Number(depVal) || 0,
                      Number(winVal) || 0,
                      Number(bonVal) || 0,
                      balReason
                    );
                    setBalTarget(null);
                    notify("Balances updated.");
                  } catch (err) {
                    notify((err as Error).message, true);
                  } finally {
                    setBusy(false);
                  }
                }}
                className="rounded-xl bg-sky-500 px-4 py-2 text-sm font-bold text-slate-950"
              >
                Save Balances
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Grant Bonus Modal */}
      {bonusTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slatecard p-5 space-y-3">
            <h3 className="text-base font-bold text-white">Grant Bonus: {bonusTarget.name}</h3>
            <input type="number" value={bonusAmt} onChange={(e) => setBonusAmt(e.target.value)} placeholder="Bonus Amount INR" className="w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white" />
            <input value={bonusNote} onChange={(e) => setBonusNote(e.target.value)} placeholder="Bonus Description" className="w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white" />
            <div className="flex justify-end gap-2">
              <button onClick={() => setBonusTarget(null)} className="rounded-xl px-4 py-2 text-sm text-slate-300">Cancel</button>
              <button
                disabled={busy || Number(bonusAmt) <= 0}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await adminGrantBonus(bonusTarget.userId || bonusTarget.id, Number(bonusAmt), bonusNote);
                    setBonusTarget(null);
                    notify("Bonus credited.");
                  } catch (err) {
                    notify((err as Error).message, true);
                  } finally {
                    setBusy(false);
                  }
                }}
                className="rounded-xl bg-emerald-500 px-4 py-2 text-sm font-bold text-slate-950"
              >
                Credit Bonus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Change Password Modal */}
      {passTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slatecard p-5 space-y-3">
            <h3 className="text-base font-bold text-white">Change Password: {passTarget.email}</h3>
            <input
              type="text"
              value={newPass}
              onChange={(e) => setNewPass(e.target.value)}
              placeholder="New password (min 8 chars)"
              className="w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white"
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setPassTarget(null)} className="rounded-xl px-4 py-2 text-sm text-slate-300">Cancel</button>
              <button
                disabled={busy || newPass.length < 8}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await adminChangeUserPassword(passTarget.userId || passTarget.id, newPass);
                    setPassTarget(null);
                    notify("Password updated.");
                  } catch (err) {
                    notify((err as Error).message, true);
                  } finally {
                    setBusy(false);
                  }
                }}
                className="rounded-xl bg-amber-500 px-4 py-2 text-sm font-bold text-slate-950 disabled:opacity-40"
              >
                Update Password
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete User Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-2xl border border-red-500/50 bg-slatecard p-5 space-y-3">
            <h3 className="text-base font-bold text-red-300">Delete Account Permanently?</h3>
            <p className="text-xs text-slate-300">
              This will permanently remove <strong>{deleteTarget.name}</strong> ({deleteTarget.email}) from Firebase Auth and Firestore.
            </p>
            <div className="flex justify-end gap-2">
              <button onClick={() => setDeleteTarget(null)} className="rounded-xl px-4 py-2 text-sm text-slate-300">Cancel</button>
              <button
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await adminDeleteUser(deleteTarget.userId || deleteTarget.id);
                    setDeleteTarget(null);
                    notify("User account deleted.");
                  } catch (err) {
                    notify((err as Error).message, true);
                  } finally {
                    setBusy(false);
                  }
                }}
                className="rounded-xl bg-red-500 px-4 py-2 text-sm font-bold text-white"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Inspect Avatar Modal */}
      {inspectAvatar && inspectAvatar.avatarUrl && (
        <div
          onClick={() => setInspectAvatar(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-slate-700 bg-slatecard p-5 space-y-3 text-center"
          >
            <h3 className="text-base font-bold text-white">
              {inspectAvatar.name} {inspectAvatar.publicId ? `(${inspectAvatar.publicId})` : ""}
            </h3>
            <img
              src={inspectAvatar.avatarUrl}
              alt={inspectAvatar.name}
              className="mx-auto h-64 w-64 rounded-2xl object-cover border border-slate-700 bg-obsidian-deep"
            />
            <div className="flex justify-center gap-2 pt-1">
              <button
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await adminResetUserAvatar(inspectAvatar.userId || inspectAvatar.id);
                    setInspectAvatar(null);
                    notify("Player avatar reset.");
                  } catch (err) {
                    notify((err as Error).message, true);
                  } finally {
                    setBusy(false);
                  }
                }}
                className="rounded-xl bg-red-500/20 border border-red-500/40 px-4 py-2 text-xs font-bold text-red-200"
              >
                Reset Avatar
              </button>
              <button
                onClick={() => setInspectAvatar(null)}
                className="rounded-xl bg-slate-800 px-4 py-2 text-xs font-bold text-white"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Profile Lock & Identity Edit Modal */}
      {editTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slatecard p-5 space-y-3">
            <h3 className="text-base font-bold text-white">
              Gaming Identity: {editTarget.name}
            </h3>
            <label className="block text-xs text-slate-400">
              Display Name
              <input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white"
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block text-xs text-slate-400">
                Free Fire IGN
                <input
                  value={editIgn}
                  onChange={(e) => setEditIgn(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white"
                />
              </label>
              <label className="block text-xs text-slate-400">
                Free Fire UID
                <input
                  value={editUid}
                  onChange={(e) => setEditUid(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-sm text-white"
                />
              </label>
            </div>
            <label className="flex items-center justify-between rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2.5 text-xs text-white cursor-pointer">
              <span>Lock Gaming Identity (prevent user edits)</span>
              <input
                type="checkbox"
                checked={editLocked}
                onChange={(e) => setEditLocked(e.target.checked)}
                className="h-4 w-4 accent-amber-400"
              />
            </label>
            <div className="flex justify-end gap-2 pt-1">
              <button
                onClick={() => setEditTarget(null)}
                className="rounded-xl px-4 py-2 text-sm text-slate-300"
              >
                Cancel
              </button>
              <button
                disabled={busy || editName.trim().length < 2}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await adminUnlockAndEditProfile({
                      targetUserId: editTarget.userId || editTarget.id,
                      profileLocked: editLocked,
                      name: editName,
                      ffIgn: editIgn,
                      ffUid: editUid
                    });
                    setEditTarget(null);
                    notify(editLocked ? "Profile locked & updated." : "Profile unlocked & updated.");
                  } catch (err) {
                    notify((err as Error).message, true);
                  } finally {
                    setBusy(false);
                  }
                }}
                className="rounded-xl bg-amber-500 px-4 py-2 text-sm font-bold text-slate-950 disabled:opacity-40"
              >
                Save Identity
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Manageable Payment History Modal */}
      {historyTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-700 bg-slatecard p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">
                Payment History: {historyTarget.name}
              </h3>
              <button
                onClick={() => setHistoryTarget(null)}
                className="rounded-lg bg-slate-800 px-3 py-1 text-xs font-bold text-slate-200"
              >
                Close
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: "ALL", label: "All" },
                  { id: "DEPOSIT", label: "Deposits" },
                  { id: "WITHDRAWAL", label: "Withdrawals" },
                  { id: "GAME", label: "Games & Tourneys" }
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setHistoryFilter(f.id)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                    historyFilter === f.id
                      ? "bg-sky-500 text-slate-950"
                      : "bg-obsidian-deep text-slate-300 border border-slate-700"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="space-y-2 max-h-80 overflow-y-auto">
              {historyTx
                .filter((tx) => {
                  if (historyFilter === "ALL") return true;
                  if (historyFilter === "DEPOSIT") return tx.type.includes("DEPOSIT") || tx.type.includes("PROMO") || tx.type.includes("BONUS");
                  if (historyFilter === "WITHDRAWAL") return tx.type.includes("WITHDRAWAL");
                  return tx.type.includes("GAME") || tx.type.includes("TOURNAMENT");
                })
                .slice(0, 40)
                .map((tx) => (
                  <div
                    key={tx.id}
                    className="rounded-xl border border-slate-800 bg-obsidian-deep px-3 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-white truncate">{tx.description}</div>
                      <div className="text-[10px] text-slate-400">
                        {tx.type} &bull; {tx.status} &bull; {formatTs(tx.createdAt)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-bold text-amber-300">
                        {formatInr(tx.netAmount || tx.amount)}
                      </span>
                      {tx.status !== "REVOKED" && (
                        <button
                          disabled={busy}
                          onClick={async () => {
                            setBusy(true);
                            try {
                              await adminUpdateTransactionStatus(
                                tx.id,
                                historyTarget.userId || historyTarget.id,
                                "REVOKED",
                                "Cleared in User Data payment history"
                              );
                              setHistoryTx((prev) =>
                                prev.map((item) => (item.id === tx.id ? { ...item, status: "REVOKED" } : item))
                              );
                              notify("Entry marked REVOKED.");
                            } catch (err) {
                              notify((err as Error).message, true);
                            } finally {
                              setBusy(false);
                            }
                          }}
                          className="rounded-lg bg-red-500/15 border border-red-500/40 px-2 py-1 text-[10px] font-bold text-red-300"
                        >
                          Revoke
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              {historyTx.length === 0 && (
                <p className="text-xs text-slate-400 py-4 text-center">No transactions found.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
