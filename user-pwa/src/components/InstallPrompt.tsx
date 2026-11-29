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
      <div className="mb-3 flex items-center justify-between gap-3 rounded-2xl border border-emerald-500/40 bg-emerald-950/60 px-4 py-3 text-sm">
        <div className="flex items-center gap-2 text-emerald-200">
          <RefreshCw className="h-4 w-4 text-emerald-400" />
          <span>App update ready!</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => updateServiceWorker(true)}
            className="rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950"
          >
            Reload
          </button>
          <button onClick={() => setNeedRefresh(false)} className="text-slate-400">
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  if (isStandalone || dismissed) return null;

  if (deferredPrompt) {
    return (
      <div className="mb-3 flex items-center justify-between gap-3 rounded-2xl border border-amber-500/40 bg-slatecard px-4 py-3 text-sm">
        <div className="flex items-center gap-2.5">
          <Download className="h-4 w-4 text-amber-400 shrink-0" />
          <span className="text-slate-200">
            Install <strong>Arenora Bet</strong> app on your device
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={async () => {
              await deferredPrompt.prompt();
              await deferredPrompt.userChoice;
              setDeferredPrompt(null);
            }}
            className="rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950"
          >
            Install App
          </button>
          <button onClick={() => setDismissed(true)} className="text-slate-400">
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  if (isIos) {
    return (
      <div className="mb-3 rounded-2xl border border-sky-500/40 bg-sky-950/35 px-4 py-3 text-sm">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Smartphone className="h-4 w-4 text-sky-300 shrink-0" />
            <span className="text-slate-200">
              iPhone / iPad: Install <strong>Arenora Bet</strong> on Home Screen
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setShowIosGuide((v) => !v)}
              className="rounded-xl bg-sky-500 px-3 py-1.5 text-xs font-bold text-slate-950"
            >
              {showIosGuide ? "Hide" : "Install iOS"}
            </button>
            <button onClick={() => setDismissed(true)} className="text-slate-400">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
        {showIosGuide && (
          <div className="mt-2.5 space-y-1.5 rounded-xl bg-obsidian-deep/90 p-3 text-xs text-slate-300 border border-slate-800">
            <div className="flex items-center gap-2">
              <Share className="h-4 w-4 text-sky-400 shrink-0" />
              <span>1) Tap the <strong>Share</strong> icon in Safari&apos;s bottom bar.</span>
            </div>
            <div className="flex items-center gap-2">
              <PlusSquare className="h-4 w-4 text-amber-400 shrink-0" />
              <span>2) Scroll &amp; tap <strong>Add to Home Screen</strong>, then launch Arenora Bet!</span>
            </div>
          </div>
        )}
      </div>
    );
  }

  return null;
}
