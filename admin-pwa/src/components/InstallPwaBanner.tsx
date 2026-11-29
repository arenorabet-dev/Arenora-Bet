import { useEffect, useState } from "react";
import { Download, RefreshCw, Share, Smartphone, X } from "lucide-react";
import { useRegisterSW } from "virtual:pwa-register/react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function InstallPwaBanner() {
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

  const isIosSafari =
    typeof navigator !== "undefined" &&
    /iPad|iPhone|iPod/.test(navigator.userAgent) &&
    !/CriOS|FxiOS|EdgiOS/.test(navigator.userAgent);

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
          <span>New Admin PWA version ready.</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => updateServiceWorker(true)}
            className="rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950"
          >
            Update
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
      <div className="mb-3 flex items-center justify-between gap-3 rounded-2xl border border-amber-500/40 bg-amber-950/40 px-4 py-3 text-sm">
        <div className="flex items-center gap-2.5">
          <Download className="h-4 w-4 text-amber-400 shrink-0" />
          <span className="text-slate-200">Install <strong>Arenora Admin</strong> as an app on this device.</span>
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

  if (isIosSafari) {
    return (
      <div className="mb-3 rounded-2xl border border-purple-500/40 bg-purple-950/40 px-4 py-3 text-sm">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Smartphone className="h-4 w-4 text-purple-300 shrink-0" />
            <span className="text-slate-200">
              iPhone / iPad: Install <strong>Arenora Admin</strong> on Home Screen
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setShowIosGuide((v) => !v)}
              className="rounded-xl bg-purple-500 px-3 py-1.5 text-xs font-bold text-white"
            >
              {showIosGuide ? "Hide" : "How to Install"}
            </button>
            <button onClick={() => setDismissed(true)} className="text-slate-400">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
        {showIosGuide && (
          <div className="mt-2.5 flex items-center gap-2 rounded-xl bg-slate-900/80 p-2.5 text-xs text-slate-300">
            <Share className="h-4 w-4 text-sky-400 shrink-0" />
            <span>
              1) Tap Safari&apos;s <strong>Share</strong> icon &bull; 2) Select{" "}
              <strong>Add to Home Screen</strong> &bull; 3) Open from your iPhone Home Screen.
            </span>
          </div>
        )}
      </div>
    );
  }

  return null;
}
