import { useState } from "react";
import { Megaphone, Users, Wallet, Trophy, Ticket, Coins, Trash2, Upload, Image as ImageIcon } from "lucide-react";
import { Announcement, DepositRequest, SupportTicket, Tournament, UserProfile, WithdrawalRequest, formatInr } from "../types";
import { createAnnouncement, deleteAnnouncement, toggleAnnouncement } from "../services/adminFirestore";

interface Props {
  users: UserProfile[];
  deposits: DepositRequest[];
  withdrawals: WithdrawalRequest[];
  tournaments: Tournament[];
  announcements: Announcement[];
  tickets: SupportTicket[];
  notify: (msg: string, isError?: boolean) => void;
}

export function OverviewTab({
  users,
  deposits,
  withdrawals,
  tournaments,
  announcements,
  tickets,
  notify
}: Props) {
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [bannerType, setBannerType] = useState<"OFFER" | "ANNOUNCEMENT" | "PROMO">("OFFER");
  const [imageBase64, setImageBase64] = useState("");
  const [busy, setBusy] = useState(false);

  const pendingDep = deposits.filter((d) => d.status === "PENDING");
  const pendingWd = withdrawals.filter((w) => w.status === "PENDING");
  const activeUsers = users.filter((u) => u.accountStatus !== "BANNED").length;
  const openTickets = tickets.filter((t) => t.status !== "CLOSED").length;
  const totalUserBal = users.reduce(
    (sum, u) => sum + (u.depositBalance || 0) + (u.winningBalance || 0) + (u.bonusBalance || 0),
    0
  );

  function handleBannerImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const targetW = Math.min(1200, img.width || 1200);
        const scale = targetW / Math.max(1, img.width);
        const targetH = Math.min(500, Math.round((img.height || 500) * scale));
        canvas.width = targetW;
        canvas.height = Math.max(120, targetH);
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressed = canvas.toDataURL("image/jpeg", 0.8);
        const pureB64 = compressed.includes(",") ? compressed.split(",")[1] : compressed;
        if (pureB64.length > 280000) {
          notify("Banner image still exceeds ~200 KB after resize. Try a lighter 1200×500 file.", true);
          return;
        }
        setImageBase64(pureB64);
        notify("Banner image resized & loaded (1200×500 optimized).");
      };
      img.onerror = () => {
        const pureB64 = dataUrl.includes(",") ? dataUrl.split(",")[1] : dataUrl;
        if (pureB64.length > 280000) {
          notify("Banner image is too large (keep under ~200 KB).", true);
          return;
        }
        setImageBase64(pureB64);
        notify("Banner image loaded.");
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  }

  async function handlePublish(e: React.FormEvent) {
    e.preventDefault();
    if (title.trim().length < 2 || message.trim().length < 2) return;
    setBusy(true);
    try {
      await createAnnouncement(title, message, bannerType, imageBase64);
      setTitle("");
      setMessage("");
      setImageBase64("");
      notify("Live offer banner published to player dashboard.");
    } catch (err) {
      notify((err as Error).message, true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-800 bg-slatecard p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Players</span>
            <Users className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-1 text-2xl font-extrabold tabular-nums text-white">{users.length}</div>
          <div className="text-xs text-emerald-400">{activeUsers} active accounts</div>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slatecard p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Pending Cashflow</span>
            <Wallet className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-1 text-2xl font-extrabold tabular-nums text-emerald-300">
            {pendingDep.length} / {pendingWd.length}
          </div>
          <div className="text-xs text-slate-400">Dep / Withdraw queue</div>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slatecard p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>User Float</span>
            <Coins className="h-4 w-4 text-sky-400" />
          </div>
          <div className="mt-1 text-xl font-extrabold tabular-nums text-white">{formatInr(totalUserBal)}</div>
          <div className="text-xs text-slate-400">Total wallet balances</div>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slatecard p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Arena &amp; Support</span>
            <Trophy className="h-4 w-4 text-sky-400" />
          </div>
          <div className="mt-1 text-2xl font-extrabold tabular-nums text-white">{tournaments.length}</div>
          <div className="flex items-center gap-1 text-xs text-slate-400">
            <Ticket className="h-3 w-3" /> {openTickets} open tickets
          </div>
        </div>
      </div>

      <form onSubmit={handlePublish} className="rounded-2xl border border-amber-500/35 bg-slatecard p-4 space-y-3">
        <div className="flex items-center gap-2 text-base font-bold text-amber-300">
          <Megaphone className="h-5 w-5" />
          <span>Publish Dashboard Offer / Announcement Banner</span>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value.slice(0, 120))}
            placeholder="Banner Title (e.g. Weekend 20% Deposit Offer)"
            className="sm:col-span-2 w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3.5 py-2.5 text-sm text-white outline-none focus:border-amber-500"
          />
          <select
            value={bannerType}
            onChange={(e) => setBannerType(e.target.value as "OFFER" | "ANNOUNCEMENT" | "PROMO")}
            className="w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2.5 text-sm text-white outline-none focus:border-amber-500"
          >
            <option value="OFFER">OFFER BANNER</option>
            <option value="PROMO">PROMO ALERT</option>
            <option value="ANNOUNCEMENT">ANNOUNCEMENT</option>
          </select>
        </div>

        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value.slice(0, 1000))}
          placeholder="Broadcast offer or match update shown on the player Home dashboard..."
          rows={2}
          className="w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3.5 py-2.5 text-sm text-white outline-none focus:border-amber-500"
        />

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-xs font-semibold text-slate-200 hover:border-amber-400">
            <Upload className="h-4 w-4 text-amber-400" />
            <span>{imageBase64 ? "Replace Banner Image" : "Attach Banner Image (Optional)"}</span>
            <input type="file" accept="image/*" onChange={handleBannerImageUpload} className="hidden" />
          </label>
          <span className="text-[11px] text-slate-400">
            Recommended: <strong className="text-slate-200">1200 × 500 px</strong> JPEG/PNG/WebP
          </span>
          {imageBase64 && (
            <button
              type="button"
              onClick={() => setImageBase64("")}
              className="text-xs font-semibold text-red-400 hover:underline"
            >
              Remove Image
            </button>
          )}
        </div>

        {imageBase64 && (
          <img
            src={`data:image/jpeg;base64,${imageBase64}`}
            alt="Banner preview"
            className="max-h-40 w-full rounded-xl object-cover border border-slate-800"
          />
        )}

        <button
          disabled={busy || title.trim().length < 2 || message.trim().length < 2}
          className="w-full rounded-xl bg-amber-500 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-amber-400 disabled:opacity-50"
        >
          Publish Banner
        </button>
      </form>

      <div className="space-y-2.5">
        <h3 className="text-sm font-semibold text-slate-300">Live &amp; Saved Banners ({announcements.length})</h3>
        {announcements.map((a) => (
          <div key={a.id} className="rounded-2xl border border-slate-800 bg-slatecard p-3.5 space-y-2.5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-300 border border-sky-500/30">
                    {a.bannerType || "OFFER"}
                  </span>
                  {a.imageBase64 && <ImageIcon className="h-3.5 w-3.5 text-amber-400" />}
                  <span className="font-semibold text-white truncate">{a.title}</span>
                </div>
                <div className="mt-1 text-xs text-slate-400">{a.message}</div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={async () => {
                    try {
                      await toggleAnnouncement(a.id, !a.active);
                      notify(`Banner ${!a.active ? "activated" : "paused"}.`);
                    } catch (err) {
                      notify((err as Error).message, true);
                    }
                  }}
                  className={`rounded-full px-3 py-1 text-xs font-bold ${
                    a.active ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40" : "bg-slate-800 text-slate-400"
                  }`}
                >
                  {a.active ? "LIVE" : "HIDDEN"}
                </button>
                <button
                  onClick={async () => {
                    try {
                      await deleteAnnouncement(a.id);
                      notify("Banner deleted.");
                    } catch (err) {
                      notify((err as Error).message, true);
                    }
                  }}
                  aria-label="Delete banner"
                  className="rounded-lg border border-red-500/30 bg-red-500/10 p-1.5 text-red-300 hover:bg-red-500/20"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
            {a.imageBase64 && (
              <img
                src={`data:image/jpeg;base64,${a.imageBase64}`}
                alt={a.title}
                className="max-h-36 w-full rounded-xl object-cover border border-slate-800"
              />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
