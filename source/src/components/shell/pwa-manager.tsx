"use client";

import { useEffect, useState } from "react";
import { Wifi, WifiOff, Download } from "lucide-react";
import { toast } from "sonner";
import { useMediaStore } from "@/store/use-media-store";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function PwaManager() {
  const { playback } = useMediaStore();
  const isAr = playback.language === "ar";
  const [online, setOnline] = useState(true);
  const [swReady, setSwReady] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    setOnline(navigator.onLine);
    const onOnline = () => {
      setOnline(true);
      toast.success(isAr ? "عاد الاتصال بالإنترنت" : "Back online");
    };
    const onOffline = () => {
      setOnline(false);
      toast.info(isAr ? "تعمل الآن في وضع عدم الاتصال — المكتبة المحلية متاحة!" : "Offline mode — local library stays available!");
    };
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    const onInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onInstall);

    if ("serviceWorker" in navigator && window.location.protocol !== "file:") {
      navigator.serviceWorker
        .register("/sw.js")
        .then(() => setSwReady(true))
        .catch(() => setSwReady(false));
    }

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("beforeinstallprompt", onInstall);
    };
  }, [isAr]);

  return (
    <div className="fixed top-2.5 end-3 z-[60] flex items-center gap-1.5 pointer-events-auto">
      {installPrompt && (
        <button
          type="button"
          onClick={async () => {
            await installPrompt.prompt();
            setInstallPrompt(null);
          }}
          className="hidden sm:flex items-center gap-1.5 rounded-full border border-sky-400/35 bg-sky-500/20 px-2.5 py-1 text-[11px] font-medium text-sky-200 backdrop-blur-md hover:bg-sky-500/30 transition"
        >
          <Download className="h-3 w-3" />
          {isAr ? "تثبيت التطبيق" : "Install App"}
        </button>
      )}
      <div
        title={
          online
            ? swReady
              ? isAr ? "متصل · جاهز للعمل دون اتصال (PWA)" : "Online · Offline-ready (PWA)"
              : isAr ? "متصل بالإنترنت" : "Online"
            : isAr ? "وضع عدم الاتصال (Offline)" : "Offline Mode"
        }
        className={`flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-medium backdrop-blur-md ${
          online
            ? swReady
              ? "border-emerald-400/30 bg-emerald-500/15 text-emerald-200"
              : "border-white/15 bg-black/40 text-white/75"
            : "border-amber-400/35 bg-amber-500/20 text-amber-200"
        }`}
      >
        {online ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
        <span className="hidden md:inline">
          {online ? (swReady ? (isAr ? "جاهز أوفلاين" : "Offline Ready") : isAr ? "متصل" : "Online") : isAr ? "أوفلاين" : "Offline"}
        </span>
      </div>
    </div>
  );
}
