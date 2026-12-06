import { useEffect, useState } from "react";
import { Bell, KeyRound, RotateCcw, Save, Smartphone, Sparkles } from "lucide-react";
import { PlatformConfig, UserProfile } from "../types";
import {
  savePlatformConfig,
  sendAdminNotification,
  updateAdminCredentials
} from "../services/adminFirestore";

const FESTIVAL_OPTIONS = [
  { id: "DEFAULT", label: "Arenora Signature (Default)" },
  { id: "NEW_YEAR", label: "New Year Fireworks" },
  { id: "REPUBLIC_DAY", label: "Republic Day Tricolor" },
  { id: "VALENTINE", label: "Valentine Rose Arena" },
  { id: "HOLI", label: "Holi Festival of Colors" },
  { id: "EID", label: "Eid Mubarak Crescent Gold" },
  { id: "RAM_NAVAMI", label: "Ram Navami Saffron" },
  { id: "EASTER", label: "Easter Spring Glow" },
  { id: "BAISAKHI", label: "Baisakhi Harvest Gold" },
  { id: "INDEPENDENCE_DAY", label: "Independence Day 15 Aug" },
  { id: "RAKSHA_BANDHAN", label: "Raksha Bandhan Festive" },
  { id: "JANMASHTAMI", label: "Janmashtami Peacock Blue" },
  { id: "GANESH_CHATURTHI", label: "Ganesh Chaturthi Vermilion" },
  { id: "ONAM", label: "Onam Pookalam Emerald" },
  { id: "NAVRATRI", label: "Navratri Garba Neon" },
  { id: "DUSSEHRA", label: "Dussehra Victory Blaze" },
  { id: "DIWALI", label: "Diwali Festival of Lights" },
  { id: "HALLOWEEN", label: "Halloween Midnight Pumpkin" },
  { id: "CHRISTMAS", label: "Christmas Winter Snow" }
];

interface Props {
  platformConfig: PlatformConfig | null;
  users: UserProfile[];
  notify: (msg: string, isError?: boolean) => void;
}

export function PlatformTab({ platformConfig, users, notify }: Props) {
  const [festivalTheme, setFestivalTheme] = useState(platformConfig?.festivalTheme || "DEFAULT");
  const [festivalStartAt, setFestivalStartAt] = useState(platformConfig?.festivalStartAt || "");
  const [festivalEndAt, setFestivalEndAt] = useState(platformConfig?.festivalEndAt || "");
  const [festivalBannerText, setFestivalBannerText] = useState(
    platformConfig?.festivalBannerText || ""
  );

  const [apkUrl, setApkUrl] = useState(platformConfig?.apkUrl || "");
  const [apkVersion, setApkVersion] = useState(platformConfig?.apkVersion || "1.0.0");
  const [apkReleaseNotes, setApkReleaseNotes] = useState(platformConfig?.apkReleaseNotes || "");

  const [notifTarget, setNotifTarget] = useState("ALL");
  const [notifTitle, setNotifTitle] = useState("");
  const [notifBody, setNotifBody] = useState("");

  const [curPass, setCurPass] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPass, setNewPass] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!platformConfig) return;
    setFestivalTheme(platformConfig.festivalTheme || "DEFAULT");
    setFestivalStartAt(platformConfig.festivalStartAt || "");
    setFestivalEndAt(platformConfig.festivalEndAt || "");
    setFestivalBannerText(platformConfig.festivalBannerText || "");
    setApkUrl(platformConfig.apkUrl || "");
    setApkVersion(platformConfig.apkVersion || "1.0.0");
    setApkReleaseNotes(platformConfig.apkReleaseNotes || "");
  }, [platformConfig]);

  async function handleSavePlatform(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await savePlatformConfig({
        festivalTheme,
        festivalStartAt,
        festivalEndAt,
        festivalBannerText,
        apkUrl,
        apkVersion,
        apkReleaseNotes
      });
      notify("Festival theme & APK settings saved.");
    } catch (err) {
      notify((err as Error).message, true);
    } finally {
      setBusy(false);
    }
  }

  async function handleResetTheme() {
    setBusy(true);
    try {
      setFestivalTheme("DEFAULT");
      setFestivalStartAt("");
      setFestivalEndAt("");
      setFestivalBannerText("");
      await savePlatformConfig({
        festivalTheme: "DEFAULT",
        festivalStartAt: "",
        festivalEndAt: "",
        festivalBannerText: "",
        apkUrl,
        apkVersion,
        apkReleaseNotes
      });
      notify("Theme reset to Arenora Default.");
    } catch (err) {
      notify((err as Error).message, true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <form onSubmit={handleSavePlatform} className="rounded-2xl border border-slate-800 bg-slatecard p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-base font-bold text-amber-300">
            <Sparkles className="h-5 w-5" />
            <span>Festival Theme Manager (18 Festivals)</span>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={handleResetTheme}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-1.5 text-xs font-bold text-slate-300 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset to Default
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block text-xs text-slate-400">
            Active Festival Theme
            <select
              value={festivalTheme}
              onChange={(e) => setFestivalTheme(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2.5 text-xs text-white"
            >
              {FESTIVAL_OPTIONS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs text-slate-400">
            Start Date (Optional)
            <input
              type="date"
              value={festivalStartAt}
              onChange={(e) => setFestivalStartAt(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2.5 text-xs text-white"
            />
          </label>
          <label className="block text-xs text-slate-400">
            End Date (Optional)
            <input
              type="date"
              value={festivalEndAt}
              onChange={(e) => setFestivalEndAt(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2.5 text-xs text-white"
            />
          </label>
        </div>

        <label className="block text-xs text-slate-400">
          Festive Banner Strip Message (Optional override)
          <input
            value={festivalBannerText}
            onChange={(e) => setFestivalBannerText(e.target.value)}
            placeholder="Custom festival greeting displayed to players"
            className="mt-1 w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2.5 text-xs text-white"
          />
        </label>

        <div className="pt-3 border-t border-slate-800 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-sky-300">
            <Smartphone className="h-4 w-4" />
            <span>Android APK Download Link</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block text-xs text-slate-400 sm:col-span-2">
              Direct APK URL
              <input
                type="url"
                value={apkUrl}
                onChange={(e) => setApkUrl(e.target.value)}
                placeholder="https://.../arenora-bet-v1.0.0.apk"
                className="mt-1 w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2.5 text-xs text-white"
              />
            </label>
            <label className="block text-xs text-slate-400">
              APK Version
              <input
                value={apkVersion}
                onChange={(e) => setApkVersion(e.target.value)}
                placeholder="1.0.0"
                className="mt-1 w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2.5 text-xs text-white"
              />
            </label>
          </div>
          <label className="block text-xs text-slate-400">
            APK Release Notes
            <input
              value={apkReleaseNotes}
              onChange={(e) => setApkReleaseNotes(e.target.value)}
              placeholder="Changelog shown on user Download App section"
              className="mt-1 w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2.5 text-xs text-white"
            />
          </label>
        </div>

        <button
          disabled={busy}
          className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-xs font-extrabold text-slate-950"
        >
          <Save className="h-4 w-4" /> Save Platform Config
        </button>
      </form>

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (notifTitle.trim().length < 2 || notifBody.trim().length < 3) return;
          setBusy(true);
          try {
            await sendAdminNotification({
              userId: notifTarget,
              title: notifTitle,
              body: notifBody,
              type: "ANNOUNCEMENT"
            });
            setNotifTitle("");
            setNotifBody("");
            notify("Notification dispatched.");
          } catch (err) {
            notify((err as Error).message, true);
          } finally {
            setBusy(false);
          }
        }}
        className="rounded-2xl border border-slate-800 bg-slatecard p-5 space-y-3"
      >
        <div className="flex items-center gap-2 text-sm font-bold text-white">
          <Bell className="h-4 w-4 text-amber-400" />
          <span>Push Notification Dispatcher</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <select
            value={notifTarget}
            onChange={(e) => setNotifTarget(e.target.value)}
            className="rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2.5 text-xs text-white"
          >
            <option value="ALL">All Players (Broadcast)</option>
            {users.slice(0, 120).map((u) => (
              <option key={u.userId || u.id} value={u.userId || u.id}>
                {u.name} ({u.publicId || u.email})
              </option>
            ))}
          </select>
          <input
            required
            value={notifTitle}
            onChange={(e) => setNotifTitle(e.target.value)}
            placeholder="Notification Title"
            className="sm:col-span-2 rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2.5 text-xs text-white"
          />
        </div>
        <textarea
          required
          rows={2}
          value={notifBody}
          onChange={(e) => setNotifBody(e.target.value)}
          placeholder="Message delivered to player notification bell & browser push..."
          className="w-full rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2 text-xs text-white"
        />
        <button
          disabled={busy || notifTitle.trim().length < 2 || notifBody.trim().length < 3}
          className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-extrabold text-slate-950 disabled:opacity-40"
        >
          Send Notification
        </button>
      </form>

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!curPass) return notify("Enter current password.", true);
          if (!newEmail.trim() && newPass.trim().length < 8) {
            return notify("Enter new email or new password (min 8 chars).", true);
          }
          setBusy(true);
          try {
            await updateAdminCredentials({
              currentPassword: curPass,
              newEmail: newEmail.trim() || undefined,
              newPassword: newPass.trim() || undefined
            });
            setCurPass("");
            setNewPass("");
            notify("Admin login credentials updated.");
          } catch (err) {
            notify((err as Error).message, true);
          } finally {
            setBusy(false);
          }
        }}
        className="rounded-2xl border border-red-500/35 bg-slatecard p-5 space-y-3"
      >
        <div className="flex items-center gap-2 text-sm font-bold text-red-300">
          <KeyRound className="h-4 w-4" />
          <span>Rotate Admin Email &amp; Password</span>
        </div>
        <p className="text-xs text-slate-400">
          Updates Firebase Auth credentials and <code>/admins/primary</code> cleanly.
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          <input
            type="password"
            required
            value={curPass}
            onChange={(e) => setCurPass(e.target.value)}
            placeholder="Current Password (Required)"
            className="rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2.5 text-xs text-white"
          />
          <input
            type="email"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            placeholder="New Admin Email (Optional)"
            className="rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2.5 text-xs text-white"
          />
          <input
            type="password"
            value={newPass}
            onChange={(e) => setNewPass(e.target.value)}
            placeholder="New Password min 8 chars (Optional)"
            className="rounded-xl border border-slate-700 bg-obsidian-deep px-3 py-2.5 text-xs text-white"
          />
        </div>
        <button
          disabled={busy || !curPass}
          className="rounded-xl bg-red-500/20 border border-red-500/40 px-4 py-2 text-xs font-bold text-red-200 disabled:opacity-40"
        >
          Update Admin Credentials
        </button>
      </form>
    </div>
  );
}
