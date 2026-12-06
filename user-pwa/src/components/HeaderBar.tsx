import { useState } from "react";
import { Bell, CheckCheck, Trophy, Sparkles, AlertTriangle, Megaphone } from "lucide-react";
import { AppNotification, UserProfile, formatTs } from "../types";
import { AvatarDisplay } from "./ui/AvatarDisplay";
import { CoinPill } from "./ui/CoinPill";
import { Modal } from "./ui/Modal";

interface HeaderBarProps {
  profile: UserProfile;
  notifications?: AppNotification[];
  onMarkNotificationRead?: (id: string) => void;
  onOpenHome: () => void;
  onOpenWallet: () => void;
  onOpenProfile: () => void;
  onClaimDaily: () => void;
}

export function HeaderBar({
  profile,
  notifications = [],
  onMarkNotificationRead,
  onOpenHome,
  onOpenWallet,
  onOpenProfile,
  onClaimDaily
}: HeaderBarProps) {
  const [notifOpen, setNotifOpen] = useState(false);
  const unreadCount = notifications.filter((n) => !n.read).length;

  function renderIcon(type: string) {
    if (type === "TOURNAMENT_WIN") return <Trophy className="h-4 w-4 text-[#FFC933] shrink-0" />;
    if (type === "GAME_WIN") return <Sparkles className="h-4 w-4 text-[#22C55E] shrink-0" />;
    if (type === "STRIKE") return <AlertTriangle className="h-4 w-4 text-[#EF4444] shrink-0" />;
    return <Megaphone className="h-4 w-4 text-[#7C83FF] shrink-0" />;
  }

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-[#0D0B24]/90 backdrop-blur-md safe-top">
        <div className="mx-auto max-w-2xl lg:max-w-5xl px-4 py-2.5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onOpenHome}
            className="flex items-center gap-2.5 text-left min-w-0"
          >
            <img
              src="/logo.webp"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src = "/logo.png";
              }}
              alt="Arenora Bet"
              className="h-9 w-9 rounded-xl border border-[#7C83FF]/40 bg-[#1B1744] object-contain p-0.5 shadow-[0_0_16px_rgba(124,131,255,0.28)] shrink-0"
            />
            <div className="leading-tight min-w-0">
              <div className="font-display text-sm font-black tracking-wider text-white">
                ARENORA
              </div>
              <div className="flex items-center gap-1.5 text-[10px] font-medium text-[#8F8CB8] truncate">
                <span className="truncate max-w-[74px]">{profile.name}</span>
                {profile.publicId && (
                  <span className="rounded bg-[#241F57] px-1.5 py-0.5 font-numbers text-[9px] font-bold text-[#FFC933]">
                    {profile.publicId}
                  </span>
                )}
              </div>
            </div>
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            <CoinPill
              profile={profile}
              onOpenWallet={onOpenWallet}
              onClaimDaily={onClaimDaily}
            />

            <button
              type="button"
              onClick={() => setNotifOpen(true)}
              aria-label="Open notifications"
              className="touch-target relative flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-[#1B1744] text-white hover:border-[#7C83FF] transition"
            >
              <Bell className="h-4 w-4 text-[#FFC933]" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#EF4444] px-1 font-numbers text-[9px] font-black text-white shadow">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenProfile}
              aria-label="Open player profile"
              className="touch-target rounded-xl border border-[#A855F7]/60 hover:border-[#FFC933] transition shadow-md"
            >
              <AvatarDisplay
                name={profile.name}
                avatarUrl={profile.avatarUrl}
                sizeClass="h-9 w-9"
                textSizeClass="text-xs"
                roundedClass="rounded-xl"
              />
            </button>
          </div>
        </div>
      </header>

      <Modal
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        title="Arena Alerts & Notifications"
        subtitle={unreadCount > 0 ? `${unreadCount} unread update(s)` : "All caught up"}
      >
        <div className="space-y-2.5 max-h-[65vh] overflow-y-auto">
          {unreadCount > 0 && onMarkNotificationRead && (
            <button
              type="button"
              onClick={() => {
                notifications.filter((n) => !n.read).forEach((n) => onMarkNotificationRead(n.id));
              }}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#241F57] py-2 text-xs font-bold text-[#7C83FF] hover:text-white"
            >
              <CheckCheck className="h-3.5 w-3.5" /> Mark All Read
            </button>
          )}

          {notifications.length === 0 ? (
            <div className="rounded-2xl bg-[#15123A] p-5 text-center text-xs text-[#8F8CB8]">
              No notifications yet. Tournament wins, round payouts &amp; arena announcements appear here.
            </div>
          ) : (
            notifications.slice(0, 30).map((n) => (
              <div
                key={n.id}
                onClick={() => {
                  if (!n.read && onMarkNotificationRead) {
                    onMarkNotificationRead(n.id);
                  }
                }}
                className={`rounded-2xl border p-3 space-y-1 transition ${
                  n.read
                    ? "border-white/[0.06] bg-[#15123A]/70 opacity-80"
                    : "border-[#FFC933]/40 bg-[#15123A] cursor-pointer"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 font-display text-xs font-bold text-white">
                    {renderIcon(n.type)}
                    <span>{n.title}</span>
                  </div>
                  {!n.read && (
                    <span className="h-2 w-2 rounded-full bg-[#FFC933] shrink-0 mt-1" />
                  )}
                </div>
                <p className="text-xs text-[#8F8CB8]">{n.body}</p>
                <div className="text-[10px] text-[#8F8CB8]/70">{formatTs(n.createdAt)}</div>
              </div>
            ))
          )}
        </div>
      </Modal>
    </>
  );
}
