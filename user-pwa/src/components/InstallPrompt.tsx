import { useEffect, useState } from "react";
import { Download, PlusSquare, RefreshCw, Share, Smartphone, X } from "lucide-react";
import { useRegisterSW } from "virtual:pwa-register/react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function InstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker
  } = useRegisterSW();

  const isStandalone =
    typeof window !== "undefined" &&
    (window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true);

  const isIos =
    typeof navigator !== "undefined" && /iPad|iPhone|iPod/.test(navigator.userAgent);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  if (needRefresh) {
    return (
      <div className="mb-3 flex items-center justify-between gap-3 rounded-2xl border border-[#22C55E]/40 bg-[#1B1744] px-4 py-3 text-xs shadow-lg">
        <div className="flex items-center gap-2 text-white">
          <RefreshCw className="h-4 w-4 text-[#22C55E]" />
          <span>New Arenora update ready!</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => updateServiceWorker(true)}
            className="rounded-xl bg-[#22C55E] px-3 py-1.5 text-xs font-bold text-[#0D0B24]"
          >
            Reload
          </button>
          <button
            type="button"
            onClick={() => setNeedRefresh(false)}
            aria-label="Dismiss update prompt"
            className="text-[#8F8CB8] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  if (isStandalone || dismissed) return null;

  if (deferredPrompt) {
    return (
      <div className="mb-3 flex items-center justify-between gap-3 rounded-2xl border border-[#7C83FF]/40 bg-[#1B1744] px-4 py-3 text-xs shadow-lg">
        <div className="flex items-center gap-2.5">
          <Download className="h-4 w-4 text-[#FFC933] shrink-0" />
          <span className="text-white">
            Install <strong>Arenora Bet</strong> app on your device
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={async () => {
              await deferredPrompt.prompt();
              await deferredPrompt.userChoice;
              setDeferredPrompt(null);
            }}
            className="rounded-xl bg-gradient-to-r from-[#7C83FF] to-[#A855F7] px-3 py-1.5 text-xs font-bold text-white"
          >
            Install App
          </button>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Dismiss install banner"
            className="text-[#8F8CB8] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  if (isIos) {
    return (
      <div className="mb-3 rounded-2xl border border-[#7C83FF]/35 bg-[#1B1744] px-4 py-3 text-xs shadow-lg">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Smartphone className="h-4 w-4 text-[#7C83FF] shrink-0" />
            <span className="text-white">
              iPhone / iPad: Install <strong>Arenora Bet</strong> on Home Screen
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowIosGuide((v) => !v)}
              className="rounded-xl bg-[#7C83FF] px-3 py-1.5 text-xs font-bold text-white"
            >
              {showIosGuide ? "Hide" : "Install iOS"}
            </button>
            <button
              type="button"
              onClick={() => setDismissed(true)}
              aria-label="Dismiss iOS install banner"
              className="text-[#8F8CB8] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
        {showIosGuide && (
          <div className="mt-2.5 space-y-1.5 rounded-xl bg-[#15123A] p-3 text-xs text-[#8F8CB8] border border-white/[0.06]">
            <div className="flex items-center gap-2">
              <Share className="h-4 w-4 text-[#7C83FF] shrink-0" />
              <span>
                1) Tap the <strong className="text-white">Share</strong> icon in Safari&apos;s bottom bar.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <PlusSquare className="h-4 w-4 text-[#FFC933] shrink-0" />
              <span>
                2) Scroll &amp; tap <strong className="text-white">Add to Home Screen</strong>, then launch Arenora Bet!
              </span>
            </div>
          </div>
        )}
      </div>
    );
  }

  return null;
}
