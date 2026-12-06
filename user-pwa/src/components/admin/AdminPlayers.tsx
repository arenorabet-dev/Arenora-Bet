import { useState } from "react";
import { AlertTriangle, Ban, CheckCircle2, History, Lock, RotateCcw, Search, Unlock, Wallet } from "lucide-react";
import { UserProfile, WalletTransaction, formatInr, formatTs } from "../../types";
import { AvatarDisplay } from "../ui/AvatarDisplay";
import { Modal } from "../ui/Modal";
import {
  adminAdjustUserCoins,
  adminResetUserAvatar,
  adminToggleBan,
  adminUnlockAndEditProfile,
  adminUpdateTransactionStatus,
  loadUserTransactionsAdmin
} from "./adminService";

interface AdminPlayersProps {
  users: UserProfile[];
  notify: (msg: string, isError?: boolean) => void;
}

const PAGE_SIZE = 10;

export function AdminPlayers({ users, notify }: AdminPlayersProps) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const [adjustTarget, setAdjustTarget] = useState<UserProfile | null>(null);
  const [deltaInr, setDeltaInr] = useState("100");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const [historyTarget, setHistoryTarget] = useState<UserProfile | null>(null);
  const [historyTx, setHistoryTx] = useState<WalletTransaction[]>([]);
  const [historyFilter, setHistoryFilter] = useState<"ALL" | "DEPOSIT" | "WITHDRAWAL" | "GAME">("ALL");
  const [avatarTarget, setAvatarTarget] = useState<UserProfile | null>(null);

  const [editTarget, setEditTarget] = useState<UserProfile | null>(null);
  const [editName, setEditName] = useState("");
  const [editIgn, setEditIgn] = useState("");
  const [editUid, setEditUid] = useState("");
  const [editLocked, setEditLocked] = useState(false);

  const filtered = users.filter((u) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      (u.publicId || "").toLowerCase().includes(q) ||
      (u.phone || "").toLowerCase().includes(q) ||
      (u.ffIgn || "").toLowerCase().includes(q)
    );
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const slice = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  async function openHistory(u: UserProfile) {
    setHistoryTarget(u);
    try {
      const list = (await loadUserTransactionsAdmin(u.userId)) as WalletTransaction[];
      list.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
      setHistoryTx(list);
    } catch (err) {
      notify((err as Error).message, true);
    }
  }

  function openProfileModal(u: UserProfile) {
    setEditTarget(u);
    setEditName(u.name || "");
    setEditIgn(u.ffIgn || "");
    setEditUid(u.ffUid || "");
    setEditLocked(Boolean(u.profileLocked));
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-3 h-4 w-4 text-[#8F8CB8]" />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search name, ARN ID, phone, email, or IGN..."
            className="w-full rounded-xl border border-white/10 bg-[#1B1744] pl-9 pr-3.5 py-2.5 text-sm text-white outline-none focus:border-[#7C83FF]"
          />
        </div>
        <span className="text-xs font-bold text-[#8F8CB8]">{filtered.length} Players</span>
      </div>

      {/* Desktop Striped Table */}
      <div className="hidden md:block gaming-card overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#15123A] text-[#8F8CB8] uppercase text-[10px]">
            <tr>
              <th className="px-4 py-3">Player</th>
              <th className="px-4 py-3">IGN / UID</th>
              <th className="px-4 py-3">INR Wallet</th>
              <th className="px-4 py-3">Status &amp; Lock</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {slice.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-[#8F8CB8]">
                  No players match your search.
                </td>
              </tr>
            ) : (
              slice.map((u, idx) => {
                const total =
                  (u.depositBalance || 0) + (u.winningBalance || 0) + (u.bonusBalance || 0);
                const banned = u.accountStatus === "BANNED";
                const locked = Boolean(u.profileLocked);
                const strikes = u.wrongClaims || 0;
                return (
                  <tr key={u.id} className={idx % 2 === 0 ? "bg-[#1B1744]" : "bg-[#15123A]/70"}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => setAvatarTarget(u)}
                          title="Inspect profile avatar"
                          className="shrink-0 rounded-xl border border-white/10 hover:border-[#FFC933]"
                        >
                          <AvatarDisplay
                            name={u.name}
                            avatarUrl={u.avatarUrl}
                            sizeClass="h-9 w-9"
                            textSizeClass="text-xs"
                            roundedClass="rounded-xl"
                          />
                        </button>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-white">{u.name}</span>
                            {u.publicId && (
                              <span className="rounded bg-[#241F57] px-1.5 py-0.5 font-numbers text-[10px] font-bold text-[#FFC933]">
                                {u.publicId}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[#8F8CB8]">
                            {u.email} &bull; {u.phone || "No phone"}
                          </div>
                          <div className="text-[10px] text-[#8F8CB8]/80">
                            Joined {formatTs(u.createdAt)}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[#8F8CB8]">
                      {u.ffIgn ? `${u.ffIgn} (${u.ffUid || "—"})` : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-numbers font-bold text-[#FFC933]">
                        {formatInr(total)}
                      </div>
                      <div className="text-[10px] text-[#8F8CB8]">
                        D: ₹{Math.round(u.depositBalance || 0)} &bull; W: ₹
                        {Math.round(u.winningBalance || 0)}
                      </div>
                    </td>
                    <td className="px-4 py-3 space-y-1">
                      <div className="flex flex-wrap items-center gap-1">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            banned ? "bg-[#EF4444]/20 text-[#EF4444]" : "bg-[#22C55E]/20 text-[#22C55E]"
                          }`}
                        >
                          {u.accountStatus}
                        </span>
                        <span
                          className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            locked ? "bg-[#FFC933]/15 text-[#FFC933]" : "bg-[#241F57] text-[#8F8CB8]"
                          }`}
                        >
                          {locked ? <Lock className="h-2.5 w-2.5" /> : <Unlock className="h-2.5 w-2.5" />}
                          {locked ? "Locked" : "Open"}
                        </span>
                      </div>
                      {strikes > 0 && (
                        <div className="inline-flex items-center gap-1 rounded bg-[#EF4444]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#EF4444]">
                          <AlertTriangle className="h-2.5 w-2.5" /> {strikes}/3 Strikes
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openProfileModal(u)}
                        className="rounded-lg bg-[#FFC933]/15 border border-[#FFC933]/40 px-2.5 py-1.5 text-[11px] font-bold text-[#FFC933]"
                      >
                        Lock / Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => openHistory(u)}
                        className="rounded-lg bg-[#241F57] px-2.5 py-1.5 text-[11px] font-bold text-white"
                      >
                        History
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAdjustTarget(u);
                          setDeltaInr("100");
                          setReason("");
                        }}
                        className="rounded-lg bg-[#7C83FF] px-2.5 py-1.5 text-[11px] font-bold text-white"
                      >
                        INR ₹
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          adminToggleBan(u.userId, !banned)
                            .then(() => notify(banned ? "Player unbanned" : "Player banned"))
                            .catch((e) => notify((e as Error).message, true))
                        }
                        className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold ${
                          banned ? "bg-[#22C55E]/20 text-[#22C55E]" : "bg-[#EF4444]/20 text-[#EF4444]"
                        }`}
                      >
                        {banned ? "Unban" : "Ban"}
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile Cards */}
      <div className="md:hidden space-y-2.5">
        {slice.map((u) => {
          const total =
            (u.depositBalance || 0) + (u.winningBalance || 0) + (u.bonusBalance || 0);
          const banned = u.accountStatus === "BANNED";
          const locked = Boolean(u.profileLocked);
          const strikes = u.wrongClaims || 0;
          return (
            <div key={u.id} className="gaming-card p-3.5 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => setAvatarTarget(u)}
                    className="shrink-0 rounded-xl border border-white/10"
                  >
                    <AvatarDisplay
                      name={u.name}
                      avatarUrl={u.avatarUrl}
                      sizeClass="h-10 w-10"
                      roundedClass="rounded-xl"
                    />
                  </button>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-bold text-sm text-white truncate">{u.name}</span>
                      {u.publicId && (
                        <span className="rounded bg-[#241F57] px-1.5 py-0.5 font-numbers text-[9px] font-bold text-[#FFC933]">
                          {u.publicId}
                        </span>
                      )}
                      {locked && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-[#FFC933]/15 px-1.5 py-0.5 text-[9px] font-bold text-[#FFC933]">
                          <Lock className="h-2.5 w-2.5" /> Locked
                        </span>
                      )}
                      {strikes > 0 && (
                        <span className="rounded bg-[#EF4444]/20 px-1.5 py-0.5 text-[9px] font-bold text-[#EF4444]">
                          {strikes}/3 Strikes
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[#8F8CB8] truncate">{u.email}</div>
                    <div className="text-[10px] text-[#8F8CB8]">
                      {u.phone || "No phone"} {u.ffIgn ? `• IGN: ${u.ffIgn}` : ""}
                    </div>
                  </div>
                </div>
                <span className="font-numbers text-sm font-black text-[#FFC933] shrink-0">
                  {formatInr(total)}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => openProfileModal(u)}
                  className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#FFC933]/40 bg-[#FFC933]/15 py-2 text-xs font-bold text-[#FFC933]"
                >
                  {locked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
                  Lock / Edit
                </button>
                <button
                  type="button"
                  onClick={() => openHistory(u)}
                  className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#15123A] py-2 text-xs font-bold text-white"
                >
                  <History className="h-3.5 w-3.5" /> History
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAdjustTarget(u);
                    setDeltaInr("100");
                    setReason("");
                  }}
                  className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#7C83FF] py-2 text-xs font-bold text-white"
                >
                  <Wallet className="h-3.5 w-3.5" /> INR ₹
                </button>
                <button
                  type="button"
                  onClick={() =>
                    adminToggleBan(u.userId, !banned)
                      .then(() => notify(banned ? "Unbanned" : "Banned"))
                      .catch((e) => notify((e as Error).message, true))
                  }
                  className={`inline-flex items-center justify-center gap-1 rounded-xl py-2 text-xs font-bold ${
                    banned ? "bg-[#22C55E]/20 text-[#22C55E]" : "bg-[#EF4444]/20 text-[#EF4444]"
                  }`}
                >
                  {banned ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Ban className="h-3.5 w-3.5" />}
                  {banned ? "Unban" : "Ban"}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 text-xs">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="rounded-xl bg-[#1B1744] px-3 py-1.5 font-bold text-white disabled:opacity-40"
          >
            Prev
          </button>
          <span className="text-[#8F8CB8]">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-xl bg-[#1B1744] px-3 py-1.5 font-bold text-white disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}

      {/* Full-Size Avatar Inspect & Reset Modal */}
      <Modal
        open={Boolean(avatarTarget)}
        onClose={() => setAvatarTarget(null)}
        title={`Player Avatar: ${avatarTarget?.name || ""}`}
        subtitle={avatarTarget?.publicId || avatarTarget?.email || ""}
      >
        {avatarTarget && (
          <div className="space-y-4 text-center">
            <div className="flex justify-center">
              <AvatarDisplay
                name={avatarTarget.name}
                avatarUrl={avatarTarget.avatarUrl}
                sizeClass="h-44 w-44"
                textSizeClass="text-4xl"
                roundedClass="rounded-3xl"
                className="border-2 border-[#7C83FF]/60 shadow-xl"
              />
            </div>
            <button
              type="button"
              disabled={busy || !avatarTarget.avatarUrl}
              onClick={async () => {
                setBusy(true);
                try {
                  await adminResetUserAvatar(avatarTarget.userId);
                  notify("Player avatar reset to default.");
                  setAvatarTarget(null);
                } catch (err) {
                  notify((err as Error).message, true);
                } finally {
                  setBusy(false);
                }
              }}
              className="touch-target inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/15 py-2.5 text-xs font-bold text-[#EF4444] disabled:opacity-40"
            >
              <RotateCcw className="h-4 w-4" /> Reset Avatar to Default
            </button>
          </div>
        )}
      </Modal>

      {/* Add/Deduct INR Modal */}
      <Modal
        open={Boolean(adjustTarget)}
        onClose={() => setAdjustTarget(null)}
        title={`Adjust INR Balance: ${adjustTarget?.name || ""}`}
        subtitle="Positive adds Bonus INR; negative deducts INR"
      >
        <div className="space-y-3">
          <input
            type="number"
            value={deltaInr}
            onChange={(e) => setDeltaInr(e.target.value)}
            placeholder="e.g. 250 or -100"
            className="w-full rounded-xl border border-white/10 bg-[#15123A] px-3.5 py-2.5 text-sm text-white"
          />
          <input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Mandatory reason (logged to Audit Logs)"
            className="w-full rounded-xl border border-white/10 bg-[#15123A] px-3.5 py-2.5 text-sm text-white"
          />
          <button
            type="button"
            disabled={busy || !adjustTarget || reason.trim().length < 3}
            onClick={async () => {
              if (!adjustTarget) return;
              setBusy(true);
              try {
                await adminAdjustUserCoins(adjustTarget.userId, Number(deltaInr) || 0, reason);
                notify("Player INR balance updated & logged!");
                setAdjustTarget(null);
              } catch (err) {
                notify((err as Error).message, true);
              } finally {
                setBusy(false);
              }
            }}
            className="touch-target w-full rounded-xl bg-gradient-to-r from-[#7C83FF] to-[#A855F7] py-3 font-display text-xs font-extrabold text-white disabled:opacity-40"
          >
            Apply INR Adjustment
          </button>
        </div>
      </Modal>

      {/* Transaction History Modal */}
      <Modal
        open={Boolean(historyTarget)}
        onClose={() => setHistoryTarget(null)}
        title={`Payment History: ${historyTarget?.name || ""}`}
        subtitle="Filter & manage wallet passbook entries"
      >
        <div className="space-y-3">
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
                  historyFilter === f.id ? "bg-[#7C83FF] text-white" : "bg-[#15123A] text-[#8F8CB8]"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {historyTx.filter((tx) => {
            if (historyFilter === "ALL") return true;
            if (historyFilter === "DEPOSIT") return tx.type.includes("DEPOSIT") || tx.type.includes("PROMO") || tx.type.includes("BONUS");
            if (historyFilter === "WITHDRAWAL") return tx.type.includes("WITHDRAWAL");
            return tx.type.includes("GAME") || tx.type.includes("TOURNAMENT");
          }).length === 0 ? (
            <p className="text-xs text-[#8F8CB8]">No matching payment history entries.</p>
          ) : (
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
                    className="rounded-xl bg-[#15123A] px-3 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0 pr-2">
                      <div className="font-semibold text-white truncate">{tx.description}</div>
                      <div className="text-[10px] text-[#8F8CB8]">
                        {tx.type} &bull; {tx.status} &bull; {formatTs(tx.createdAt)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-numbers font-bold text-[#FFC933]">
                        {formatInr(tx.netAmount || tx.amount)}
                      </span>
                      {historyTarget && tx.status !== "REVOKED" && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            setBusy(true);
                            try {
                              await adminUpdateTransactionStatus(
                                tx.id,
                                historyTarget.userId,
                                "REVOKED",
                                "Cleared by admin in payment history"
                              );
                              setHistoryTx((prev) =>
                                prev.map((item) => (item.id === tx.id ? { ...item, status: "REVOKED" } : item))
                              );
                              notify("Payment log marked REVOKED.");
                            } catch (err) {
                              notify((err as Error).message, true);
                            } finally {
                              setBusy(false);
                            }
                          }}
                          className="rounded-lg bg-[#EF4444]/15 border border-[#EF4444]/35 px-2 py-1 text-[10px] font-bold text-[#EF4444]"
                        >
                          Revoke
                        </button>
                      )}
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>
      </Modal>

      {/* Profile Lock & Identity Edit Modal */}
      <Modal
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title={`Gaming Identity: ${editTarget?.name || ""}`}
        subtitle={editTarget?.publicId || editTarget?.email || ""}
      >
        {editTarget && (
          <div className="space-y-3">
            <label className="block text-xs text-[#8F8CB8]">
              Display Name
              <input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/10 bg-[#15123A] px-3 py-2 text-sm text-white"
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block text-xs text-[#8F8CB8]">
                Free Fire IGN
                <input
                  value={editIgn}
                  onChange={(e) => setEditIgn(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/10 bg-[#15123A] px-3 py-2 text-sm text-white"
                />
              </label>
              <label className="block text-xs text-[#8F8CB8]">
                Free Fire UID
                <input
                  value={editUid}
                  onChange={(e) => setEditUid(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/10 bg-[#15123A] px-3 py-2 text-sm text-white"
                />
              </label>
            </div>
            <label className="flex items-center justify-between rounded-xl border border-white/10 bg-[#15123A] px-3 py-2.5 text-xs text-white cursor-pointer">
              <span>Lock Gaming Identity (prevent user edits)</span>
              <input
                type="checkbox"
                checked={editLocked}
                onChange={(e) => setEditLocked(e.target.checked)}
                className="h-4 w-4 accent-[#FFC933]"
              />
            </label>
            <button
              type="button"
              disabled={busy || editName.trim().length < 2}
              onClick={async () => {
                setBusy(true);
                try {
                  await adminUnlockAndEditProfile({
                    targetUserId: editTarget.userId,
                    profileLocked: editLocked,
                    name: editName,
                    ffIgn: editIgn,
                    ffUid: editUid
                  });
                  notify(editLocked ? "Profile updated & locked." : "Profile unlocked & updated.");
                  setEditTarget(null);
                } catch (err) {
                  notify((err as Error).message, true);
                } finally {
                  setBusy(false);
                }
              }}
              className="touch-target w-full rounded-xl bg-gradient-to-r from-[#7C83FF] to-[#A855F7] py-3 font-display text-xs font-extrabold text-white disabled:opacity-40"
            >
              Save Identity &amp; Lock State
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
}
