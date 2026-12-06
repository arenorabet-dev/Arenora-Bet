import { useEffect, useState } from "react";
import {
  Crown,
  Gamepad2,
  Home,
  LifeBuoy,
  LogOut,
  Menu,
  ShieldCheck,
  Trophy,
  User as UserIcon,
  Wallet
} from "lucide-react";
import { Modal } from "./Modal";

export type MainNavTab =
  | "HOME"
  | "TOURNAMENTS"
  | "GAMES"
  | "RANK"
  | "WALLET"
  | "PROFILE"
  | "SUPPORT";

interface BottomNavProps {
  activeTab: MainNavTab;
  onSelectTab: (t: MainNavTab) => void;
  menuOpen: boolean;
  onSetMenuOpen: (open: boolean) => void;
  isAdmin: boolean;
  onOpenAdmin: () => void;
  onSignOut: () => void;
}

type BottomBarSlot = "MENU" | "TOURNAMENTS" | "HOME" | "GAMES" | "RANK";

export function BottomNav({
  activeTab,
  onSelectTab,
  menuOpen,
  onSetMenuOpen,
  isAdmin,
  onOpenAdmin,
  onSignOut
}: BottomNavProps) {
  const [rippleKey, setRippleKey] = useState(0);

  const activeSlot: BottomBarSlot = menuOpen
    ? "MENU"
    : activeTab === "HOME"
      ? "HOME"
      : activeTab === "TOURNAMENTS"
        ? "TOURNAMENTS"
        : activeTab === "GAMES"
          ? "GAMES"
          : activeTab === "RANK"
            ? "RANK"
            : "MENU";

  useEffect(() => {
    setRippleKey((k) => k + 1);
  }, [activeSlot]);

  function handleSlotPress(slot: BottomBarSlot) {
    try {
      navigator.vibrate?.(10);
    } catch {
      // Ignore on unsupported browsers
    }
    if (slot === "MENU") {
      onSetMenuOpen(true);
      return;
    }
    onSelectTab(slot);
  }

  const navItems: {
    slot: BottomBarSlot;
    label: string;
    renderIcon: (active: boolean) => React.ReactNode;
  }[] = [
    {
      slot: "MENU",
      label: "Menu",
      renderIcon: (active) => (
        <Menu className="h-5 w-5" strokeWidth={active ? 2.6 : 1.8} />
      )
    },
    {
      slot: "TOURNAMENTS",
      label: "Tournaments",
      renderIcon: (active) => (
        <Trophy
          className={`h-5 w-5 ${active ? "fill-white/20" : ""}`}
          strokeWidth={active ? 2.5 : 1.8}
        />
      )
    },
    {
      slot: "HOME",
      label: "Home",
      renderIcon: (active) => (
        <Home
          className={`h-5 w-5 ${active ? "fill-white/25" : ""}`}
          strokeWidth={active ? 2.5 : 1.8}
        />
      )
    },
    {
      slot: "GAMES",
      label: "Games",
      renderIcon: (active) => (
        <Gamepad2
          className={`h-5 w-5 ${active ? "fill-white/25" : ""}`}
          strokeWidth={active ? 2.5 : 1.8}
        />
      )
    },
    {
      slot: "RANK",
      label: "Rank",
      renderIcon: (active) => (
        <Crown
          className={`h-5 w-5 ${active ? "fill-[#FFC933]/30" : ""}`}
          strokeWidth={active ? 2.5 : 1.8}
        />
      )
    }
  ];

  return (
    <>
      <nav
        aria-label="Primary navigation"
        className="fixed bottom-0 inset-x-0 z-40 border-t border-[#7C83FF]/25 bg-[#15123A]/90 backdrop-blur-xl shadow-[0_-8px_32px_rgba(6,4,24,0.65)] safe-bottom lg:hidden"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-6 top-0 h-[1px] bg-gradient-to-r from-transparent via-[#FFC933]/55 to-transparent"
        />
        <div className="mx-auto max-w-md grid grid-cols-5 items-end px-1.5 pb-1.5 pt-1">
          {navItems.map((item) => {
            const isActive = activeSlot === item.slot;
            return (
              <button
                key={item.slot}
                type="button"
                aria-label={item.label}
                aria-current={isActive ? "page" : undefined}
                onClick={() => handleSlotPress(item.slot)}
                className="touch-target relative flex flex-col items-center justify-end py-1 select-none transition-all duration-300"
              >
                <div
                  key={isActive ? `${item.slot}-${rippleKey}` : item.slot}
                  className={`relative flex items-center justify-center transition-all duration-300 ease-out ${
                    isActive
                      ? "nav-active-orb h-12 w-12 rounded-full border-2 border-[#FFC933]/70 bg-gradient-to-br from-[#7C83FF] via-[#A855F7] to-[#FFC933] text-white shadow-[0_8px_24px_rgba(168,85,247,0.6)]"
                      : "h-9 w-9 rounded-full text-[#8F8CB8] hover:text-white translate-y-0"
                  }`}
                >
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="nav-active-ripple pointer-events-none absolute inset-0 rounded-full bg-[#FFC933]/35"
                    />
                  )}
                  <span className="relative z-10">{item.renderIcon(isActive)}</span>
                </div>
                <span
                  className={`mt-0.5 text-[10px] leading-tight transition-all duration-200 ${
                    isActive
                      ? "nav-active-label font-extrabold text-[#FFC933]"
                      : "font-semibold text-[#8F8CB8]"
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Menu Quick Drawer Modal */}
      <Modal
        open={menuOpen}
        onClose={() => onSetMenuOpen(false)}
        title="ARENORA MENU"
        subtitle="Quick access to INR wallet, rank & support"
      >
        <div className="grid grid-cols-2 gap-2.5">
          {[
            {
              id: "WALLET" as MainNavTab,
              label: "INR Wallet",
              icon: <Wallet className="h-4 w-4 text-[#FFC933]" />
            },
            {
              id: "PROFILE" as MainNavTab,
              label: "My Profile",
              icon: <UserIcon className="h-4 w-4 text-[#7C83FF]" />
            },
            {
              id: "RANK" as MainNavTab,
              label: "Rank & Stats",
              icon: <Crown className="h-4 w-4 text-[#FFC933]" />
            },
            {
              id: "SUPPORT" as MainNavTab,
              label: "Player Support",
              icon: <LifeBuoy className="h-4 w-4 text-[#22C55E]" />
            }
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectTab(item.id);
                onSetMenuOpen(false);
              }}
              className="touch-target flex items-center gap-2.5 rounded-2xl border border-white/[0.06] bg-[#15123A] p-3.5 text-left text-xs font-semibold text-white hover:border-[#7C83FF]/50 transition"
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={() => {
              onSetMenuOpen(false);
              onOpenAdmin();
            }}
            className="mt-3 touch-target flex w-full items-center justify-center gap-2 rounded-2xl border border-[#FFC933]/40 bg-[#FFC933]/15 py-3 text-xs font-bold text-[#FFC933] hover:bg-[#FFC933]/25 transition"
          >
            <ShieldCheck className="h-4 w-4" /> Open Admin Console (/admin)
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            onSetMenuOpen(false);
            onSignOut();
          }}
          className="mt-3 touch-target flex w-full items-center justify-center gap-2 rounded-2xl border border-[#EF4444]/35 bg-[#EF4444]/10 py-3 text-xs font-bold text-[#EF4444] hover:bg-[#EF4444]/20 transition"
        >
          <LogOut className="h-4 w-4" /> Sign Out
        </button>

        <div className="mt-4 pt-3 border-t border-white/[0.06] text-center space-y-1 text-[11px] text-[#8F8CB8]">
          <div>18+ Only &bull; Manual UPI QR &amp; Crypto INR Wallet</div>
          <div className="flex items-center justify-center gap-3 text-[10px]">
            <button
              type="button"
              onClick={() => {
                onSetMenuOpen(false);
                window.history.pushState({}, "", "/privacy");
                window.dispatchEvent(new PopStateEvent("popstate"));
              }}
              className="text-[#7C83FF] hover:underline"
            >
              Privacy Policy
            </button>
            <span>&bull;</span>
            <button
              type="button"
              onClick={() => {
                onSetMenuOpen(false);
                window.history.pushState({}, "", "/terms");
                window.dispatchEvent(new PopStateEvent("popstate"));
              }}
              className="text-[#7C83FF] hover:underline"
            >
              Terms &amp; Fair Play
            </button>
          </div>
          <div className="text-[10px] opacity-80">Not affiliated with Garena Free Fire.</div>
        </div>
      </Modal>
    </>
  );
}
