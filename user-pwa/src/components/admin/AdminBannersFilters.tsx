import { useEffect, useState } from "react";
import { Filter, Image as ImageIcon, Megaphone, Plus, Tag, Trash2 } from "lucide-react";
import {
  Announcement,
  ArenaConfig,
  DEFAULT_GAME_FILTERS,
  GameFilterItem,
  PromoCode,
  formatCoins
} from "../../types";
import {
  createAnnouncement,
  createPromoCode,
  deleteAnnouncement,
  deletePromoCode,
  saveArenaConfig,
  toggleAnnouncement,
  togglePromoCode
} from "./adminService";

interface Props {
  announcements: Announcement[];
  promoCodes: PromoCode[];
  arenaConfig: ArenaConfig | null;
  notify: (msg: string, isError?: boolean) => void;
}

export function AdminBannersFilters({ announcements, promoCodes, arenaConfig, notify }: Props) {
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [bannerType, setBannerType] = useState("OFFER");
  const [imageB64, setImageB64] = useState("");

  const [filters, setFilters] = useState<GameFilterItem[]>(
    arenaConfig?.gameFilters?.length ? arenaConfig.gameFilters : DEFAULT_GAME_FILTERS
  );
  const [newFilterName, setNewFilterName] = useState("");
  const [newFilterBadge, setNewFilterBadge] = useState("");

  const [promoCode, setPromoCode] = useState("");
  const [promoDesc, setPromoDesc] = useState("");
  const [promoCoins, setPromoCoins] = useState("100");
  const [promoMaxUses, setPromoMaxUses] = useState("100");

  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (arenaConfig?.gameFilters?.length) {
      setFilters(arenaConfig.gameFilters);
    }
  }, [arenaConfig]);

  function handleBannerImage(e: React.ChangeEvent<HTMLInputElement>) {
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
        const pure = compressed.includes(",") ? compressed.split(",")[1] : compressed;
        if (pure.length > 280000) {
          notify("Banner still exceeds 200 KB after resize. Try a simpler 1200×500 image.", true);
          return;
        }
        setImageB64(pure);
        notify("Banner resized & attached (1200×500 optimized).");
      };
      img.onerror = () => {
        const pure = dataUrl.includes(",") ? dataUrl.split(",")[1] : dataUrl;
        if (pure.length > 280000) {
          notify("Banner image must be under 200 KB.", true);
          return;
        }
        setImageB64(pure);
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  }

  async function handleCreateBanner(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await createAnnouncement(title, message, bannerType, imageB64);
      setTitle("");
      setMessage("");
      setImageB64("");
      notify("Hero banner published!");
    } catch (err) {
      notify((err as Error).message, true);
    } finally {
      setBusy(false);
    }
  }

  async function persistFilters(next: GameFilterItem[]) {
    setFilters(next);
    try {
      await saveArenaConfig({
        gameFilters: next,
        dailyRewardCoins: arenaConfig?.dailyRewardCoins || 100,
        spinEnabled: arenaConfig?.spinEnabled ?? true,
        quizEnabled: arenaConfig?.quizEnabled ?? true,
        miniGames: arenaConfig?.miniGames
      });
      notify("Game filter list updated!");
    } catch (err) {
      notify((err as Error).message, true);
    }
  }

  async function handleCreatePromo(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await createPromoCode({
        code: promoCode,
        description: promoDesc,
        bonusValue: Number(promoCoins) || 50,
        maxUses: Number(promoMaxUses) || 50
      });
      setPromoCode("");
      setPromoDesc("");
      notify("Promo code created!");
    } catch (err) {
      notify((err as Error).message, true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Hero Banners / Announcements */}
      <form onSubmit={handleCreateBanner} className="gaming-card p-5 space-y-3">
        <div className="flex items-center gap-2 font-display text-sm font-bold text-white">
          <Megaphone className="h-4 w-4 text-[#A855F7]" />
          <span>Hero Carousel Banners</span>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Banner Title (e.g. Weekend Free Fire Cup)"
            className="sm:col-span-2 rounded-xl border border-white/10 bg-[#15123A] px-3 py-2 text-sm text-white"
          />
          <select
            value={bannerType}
            onChange={(e) => setBannerType(e.target.value)}
            className="rounded-xl border border-white/10 bg-[#15123A] px-3 py-2 text-sm text-white"
          >
            <option value="OFFER">OFFER / BONUS</option>
            <option value="TOURNAMENT">TOURNAMENT</option>
            <option value="WALLET">WALLET / DEPOSIT</option>
            <option value="REFER">REFER &amp; EARN</option>
          </select>
        </div>

        <textarea
          required
          rows={2}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Short promotional callout shown on player Home carousel..."
          className="w-full rounded-xl border border-white/10 bg-[#15123A] px-3 py-2 text-xs text-white"
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-1">
            <label className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#15123A] px-3 py-2 text-xs text-[#8F8CB8] cursor-pointer">
              <ImageIcon className="h-4 w-4 text-[#7C83FF]" />
              <span>{imageB64 ? "Banner Image Attached" : "Upload Banner Art (Optional)"}</span>
              <input type="file" accept="image/*" onChange={handleBannerImage} className="hidden" />
            </label>
            <div className="text-[10px] text-[#8F8CB8]">
              Recommended: <strong>1200 × 500 px</strong> JPEG/PNG/WebP (auto-compressed under 200 KB)
            </div>
          </div>
          <button
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7C83FF] to-[#A855F7] px-4 py-2 font-display text-xs font-extrabold text-white"
          >
            <Plus className="h-4 w-4" /> Publish Banner
          </button>
        </div>

        {announcements.length > 0 && (
          <div className="pt-2 space-y-2">
            {announcements.map((a) => (
              <div
                key={a.id}
                className="flex items-center justify-between gap-2 rounded-xl bg-[#15123A] px-3 py-2.5 text-xs border border-white/[0.05]"
              >
                <div className="min-w-0">
                  <div className="font-bold text-white truncate">
                    [{a.bannerType || "OFFER"}] {a.title}
                  </div>
                  <div className="text-[11px] text-[#8F8CB8] truncate">{a.message}</div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      toggleAnnouncement(a.id, !a.active)
                        .then(() => notify(a.active ? "Banner paused" : "Banner activated"))
                        .catch((e) => notify((e as Error).message, true))
                    }
                    className={`rounded-lg px-2.5 py-1 text-[10px] font-bold ${
                      a.active ? "bg-[#22C55E]/20 text-[#22C55E]" : "bg-[#241F57] text-[#8F8CB8]"
                    }`}
                  >
                    {a.active ? "Active" : "Paused"}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      deleteAnnouncement(a.id)
                        .then(() => notify("Banner removed"))
                        .catch((e) => notify((e as Error).message, true))
                    }
                    className="rounded-lg bg-[#EF4444]/15 p-1.5 text-[#EF4444]"
                    aria-label="Delete banner"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </form>

      {/* Game Filter Chips Manager */}
      <div className="gaming-card p-5 space-y-3">
        <div className="flex items-center gap-2 font-display text-sm font-bold text-white">
          <Filter className="h-4 w-4 text-[#7C83FF]" />
          <span>Tournament Game Filters</span>
        </div>
        <p className="text-xs text-[#8F8CB8]">
          Add or toggle games shown in Home filter chips and the Select Games modal.
        </p>

        <div className="flex flex-wrap gap-2">
          <input
            value={newFilterName}
            onChange={(e) => setNewFilterName(e.target.value)}
            placeholder="Game Name (e.g. Valorant)"
            className="flex-1 min-w-[160px] rounded-xl border border-white/10 bg-[#15123A] px-3 py-2 text-xs text-white"
          />
          <input
            value={newFilterBadge}
            onChange={(e) => setNewFilterBadge(e.target.value)}
            placeholder="Short Tag (e.g. VAL)"
            className="w-28 rounded-xl border border-white/10 bg-[#15123A] px-3 py-2 text-xs text-white uppercase"
          />
          <button
            type="button"
            onClick={() => {
              const name = newFilterName.trim();
              if (!name) return;
              const id = name.toLowerCase().replace(/[^a-z0-9]+/g, "_");
              if (filters.some((f) => f.id === id)) return notify("Filter already exists.", true);
              persistFilters([
                ...filters,
                {
                  id,
                  name,
                  badge: (newFilterBadge.trim() || name.slice(0, 3)).toUpperCase(),
                  active: true
                }
              ]);
              setNewFilterName("");
              setNewFilterBadge("");
            }}
            className="rounded-xl bg-[#7C83FF] px-4 py-2 text-xs font-bold text-white"
          >
            Add Game
          </button>
        </div>

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {filters.map((f) => (
            <div
              key={f.id}
              className="flex items-center justify-between rounded-xl bg-[#15123A] px-3 py-2 text-xs border border-white/[0.06]"
            >
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-[#241F57] px-2 py-0.5 font-display text-[10px] font-bold text-[#FFC933]">
                  {f.badge || f.name.slice(0, 2).toUpperCase()}
                </span>
                <span className="font-semibold text-white">{f.name}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    persistFilters(
                      filters.map((x) => (x.id === f.id ? { ...x, active: !x.active } : x))
                    )
                  }
                  className={`rounded-lg px-2 py-0.5 text-[10px] font-bold ${
                    f.active ? "bg-[#22C55E]/20 text-[#22C55E]" : "bg-[#241F57] text-[#8F8CB8]"
                  }`}
                >
                  {f.active ? "Shown" : "Hidden"}
                </button>
                <button
                  type="button"
                  onClick={() => persistFilters(filters.filter((x) => x.id !== f.id))}
                  className="rounded-lg bg-[#EF4444]/15 p-1 text-[#EF4444]"
                  aria-label="Remove game filter"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Promo Codes */}
      <form onSubmit={handleCreatePromo} className="gaming-card p-5 space-y-3">
        <div className="flex items-center gap-2 font-display text-sm font-bold text-white">
          <Tag className="h-4 w-4 text-[#FFC933]" />
          <span>INR Bonus Promo Codes</span>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-4">
          <input
            required
            value={promoCode}
            onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
            placeholder="CODE (e.g. BOOYAH100)"
            className="rounded-xl border border-white/10 bg-[#15123A] px-3 py-2 text-xs text-white uppercase"
          />
          <input
            value={promoDesc}
            onChange={(e) => setPromoDesc(e.target.value)}
            placeholder="Description"
            className="rounded-xl border border-white/10 bg-[#15123A] px-3 py-2 text-xs text-white"
          />
          <input
            type="number"
            min={10}
            max={1000}
            value={promoCoins}
            onChange={(e) => setPromoCoins(e.target.value)}
            placeholder="Bonus INR (10-1000)"
            className="rounded-xl border border-white/10 bg-[#15123A] px-3 py-2 text-xs text-white"
          />
          <input
            type="number"
            min={1}
            value={promoMaxUses}
            onChange={(e) => setPromoMaxUses(e.target.value)}
            placeholder="Max Uses"
            className="rounded-xl border border-white/10 bg-[#15123A] px-3 py-2 text-xs text-white"
          />
        </div>

        <button
          disabled={busy}
          className="rounded-xl bg-[#FFC933] px-4 py-2 font-display text-xs font-extrabold text-[#0D0B24]"
        >
          Create Promo Code
        </button>

        {promoCodes.length > 0 && (
          <div className="grid gap-2 sm:grid-cols-2 pt-2">
            {promoCodes.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded-xl bg-[#15123A] px-3 py-2 text-xs"
              >
                <div>
                  <div className="font-display font-bold text-[#FFC933]">{p.code}</div>
                  <div className="text-[11px] text-[#8F8CB8]">
                    +{formatCoins(p.bonusValue)} Bonus &bull; {p.usedCount}/{p.maxUses} used
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      togglePromoCode(p.code, !p.active)
                        .then(() => notify(p.active ? "Promo paused" : "Promo activated"))
                        .catch((e) => notify((e as Error).message, true))
                    }
                    className={`rounded-lg px-2 py-0.5 text-[10px] font-bold ${
                      p.active ? "bg-[#22C55E]/20 text-[#22C55E]" : "bg-[#241F57] text-[#8F8CB8]"
                    }`}
                  >
                    {p.active ? "Active" : "Paused"}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      deletePromoCode(p.code)
                        .then(() => notify("Promo deleted"))
                        .catch((e) => notify((e as Error).message, true))
                    }
                    className="rounded-lg bg-[#EF4444]/15 p-1 text-[#EF4444]"
                    aria-label="Delete promo code"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </form>
    </div>
  );
}
