import { useEffect, useState } from "react";
import { Bell, KeyRound, RotateCcw, Save, Smartphone, Sparkles } from "lucide-react";
import { PlatformConfig, UserProfile } from "../../types";
import { FESTIVAL_THEMES } from "../../utils/festivalThemes";
import {
  savePlatformConfig,
  sendAdminNotification,
  updateAdminCredentials
} from "./adminService";

interface Props {
  platformConfig: PlatformConfig | null;
  users: UserProfile[];
  notify: (msg: string, isError?: boolean) => void;
}

export function AdminPlatformPanel({ platformConfig, users, notify }: Props) {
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
      notify("Festival theme & APK settings saved!");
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

  async function handleSendNotif(e: React.FormEvent) {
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
      notify(notifTarget === "ALL" ? "Broadcast notification sent!" : "Player notification sent!");
    } catch (err) {
      notify((err as Error).message, true);
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdateCreds(e: React.FormEvent) {
    e.preventDefault();
    if (!curPass) return notify("Enter your current admin password.", true);
    if (!newEmail.trim() && newPass.trim().length < 8) {
      return notify("Enter a new email or a new password (min 8 chars).", true);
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
      notify("Admin login credentials updated!");
    } catch (err) {
      notify((err as Error).message, true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Festival Theme & APK Download Form */}
      <form onSubmit={handleSavePlatform} className="gaming-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-display text-sm font-bold text-white">
            <Sparkles className="h-4 w-4 text-[#FFC933]" />
            <span>Festival Themes (18 Presets) &amp; App Styling</span>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={handleResetTheme}
            className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-[#15123A] px-3 py-1.5 text-xs font-bold text-[#8F8CB8] hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset to Default
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block text-xs text-[#8F8CB8] sm:col-span-1">
            Active Theme
            <select
              value={festivalTheme}
              onChange={(e) => setFestivalTheme(e.target.value)}
              className="mt-1 w-full rounded-xl border border-white/10 bg-[#15123A] px-3 py-2.5 text-xs text-white"
            >
              {FESTIVAL_THEMES.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs text-[#8F8CB8]">
            Start Date (Optional)
            <input
              type="date"
              value={festivalStartAt}
              onChange={(e) => setFestivalStartAt(e.target.value)}
              className="mt-1 w-full rounded-xl border border-white/10 bg-[#15123A] px-3 py-2.5 text-xs text-white"
            />
          </label>
          <label className="block text-xs text-[#8F8CB8]">
            End Date (Optional)
            <input
              type="date"
              value={festivalEndAt}
              onChange={(e) => setFestivalEndAt(e.target.value)}
              className="mt-1 w-full rounded-xl border border-white/10 bg-[#15123A] px-3 py-2.5 text-xs text-white"
            />
          </label>
        </div>

        <label className="block text-xs text-[#8F8CB8]">
          Festive Greeting Banner Text (Optional override)
          <input
            value={festivalBannerText}
            onChange={(e) => setFestivalBannerText(e.target.value)}
            placeholder="e.g. Happy Diwali! Double Kill Rewards Live Tonight"
            className="mt-1 w-full rounded-xl border border-white/10 bg-[#15123A] px-3 py-2.5 text-xs text-white"
          />
        </label>

        <div className="pt-2 border-t border-white/[0.06] space-y-3">
          <div className="flex items-center gap-2 font-display text-sm font-bold text-white">
            <Smartphone className="h-4 w-4 text-[#7C83FF]" />
            <span>Android APK Download Link Manager</span>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block text-xs text-[#8F8CB8] sm:col-span-2">
              Direct APK Download URL
              <input
                type="url"
                value={apkUrl}
                onChange={(e) => setApkUrl(e.target.value)}
                placeholder="https://.../arenora-bet-v1.0.0.apk"
                className="mt-1 w-full rounded-xl border border-white/10 bg-[#15123A] px-3 py-2.5 text-xs text-white"
              />
            </label>
            <label className="block text-xs text-[#8F8CB8]">
              APK Version
              <input
                value={apkVersion}
                onChange={(e) => setApkVersion(e.target.value)}
                placeholder="1.0.0"
                className="mt-1 w-full rounded-xl border border-white/10 bg-[#15123A] px-3 py-2.5 text-xs text-white"
              />
            </label>
          </div>

          <label className="block text-xs text-[#8F8CB8]">
            Release Notes
            <input
              value={apkReleaseNotes}
              onChange={(e) => setApkReleaseNotes(e.target.value)}
              placeholder="What's new in this APK release..."
              className="mt-1 w-full rounded-xl border border-white/10 bg-[#15123A] px-3 py-2.5 text-xs text-white"
            />
          </label>
        </div>

        <button
          disabled={busy}
          className="touch-target inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7C83FF] to-[#A855F7] px-5 py-2.5 font-display text-xs font-extrabold text-white"
        >
          <Save className="h-4 w-4" /> Save Festival &amp; APK Config
        </button>
      </form>

      {/* Push Notification Dispatcher */}
      <form onSubmit={handleSendNotif} className="gaming-card p-5 space-y-3">
        <div className="flex items-center gap-2 font-display text-sm font-bold text-white">
          <Bell className="h-4 w-4 text-[#FFC933]" />
          <span>Send Push &amp; In-App Notification</span>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <select
            value={notifTarget}
            onChange={(e) => setNotifTarget(e.target.value)}
            className="rounded-xl border border-white/10 bg-[#15123A] px-3 py-2.5 text-xs text-white"
          >
            <option value="ALL">All Players (Broadcast)</option>
            {users.slice(0, 120).map((u) => (
              <option key={u.userId} value={u.userId}>
                {u.name} ({u.publicId || u.email})
              </option>
            ))}
          </select>
          <input
            required
            value={notifTitle}
            onChange={(e) => setNotifTitle(e.target.value)}
            placeholder="Notification Title"
            className="sm:col-span-2 rounded-xl border border-white/10 bg-[#15123A] px-3 py-2.5 text-xs text-white"
          />
        </div>

        <textarea
          required
          rows={2}
          value={notifBody}
          onChange={(e) => setNotifBody(e.target.value)}
          placeholder="Message shown in player Notification Bell & System Push..."
          className="w-full rounded-xl border border-white/10 bg-[#15123A] px-3 py-2 text-xs text-white"
        />

        <button
          disabled={busy || notifTitle.trim().length < 2 || notifBody.trim().length < 3}
          className="rounded-xl bg-[#FFC933] px-4 py-2 font-display text-xs font-extrabold text-[#0D0B24] disabled:opacity-40"
        >
          Dispatch Notification
        </button>
      </form>

      {/* Admin Login Credentials */}
      <form onSubmit={handleUpdateCreds} className="gaming-card p-5 space-y-3 border-[#EF4444]/30">
        <div className="flex items-center gap-2 font-display text-sm font-bold text-white">
          <KeyRound className="h-4 w-4 text-[#EF4444]" />
          <span>Admin Login Credentials</span>
        </div>
        <p className="text-[11px] text-[#8F8CB8]">
          Rotate your Admin email or password safely. Email changes also update <code>/admins/primary</code> so login stays recognized without exposing your email to players.
        </p>

        <div className="grid gap-3 sm:grid-cols-3">
          <input
            type="password"
            required
            value={curPass}
            onChange={(e) => setCurPass(e.target.value)}
            placeholder="Current Password (Required)"
            className="rounded-xl border border-white/10 bg-[#15123A] px-3 py-2.5 text-xs text-white"
          />
          <input
            type="email"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            placeholder="New Admin Email (Optional)"
            className="rounded-xl border border-white/10 bg-[#15123A] px-3 py-2.5 text-xs text-white"
          />
          <input
            type="password"
            value={newPass}
            onChange={(e) => setNewPass(e.target.value)}
            placeholder="New Password min 8 chars (Optional)"
            className="rounded-xl border border-white/10 bg-[#15123A] px-3 py-2.5 text-xs text-white"
          />
        </div>

        <button
          disabled={busy || !curPass}
          className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/15 px-4 py-2 font-display text-xs font-extrabold text-[#EF4444] disabled:opacity-40"
        >
          Update Admin Credentials
        </button>
      </form>
    </div>
  );
}
