"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Download,
  ExternalLink,
  Globe,
  Link2,
  Loader2,
  Play,
  Plus,
  ShieldAlert,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useMediaStore } from "@/store/use-media-store";
import type { ExternalMediaInfo } from "@/lib/external-media";
import { formatBytes } from "@/lib/utils";

function PlatformLogo({ platform }: { platform: string }) {
  switch (platform) {
    case "youtube":
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5 fill-[#FF0000]">
          <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31.3 31.3 0 0 0 0 12a31.3 31.3 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31.3 31.3 0 0 0 24 12a31.3 31.3 0 0 0-.5-5.8ZM9.6 15.6V8.4l6.3 3.6-6.3 3.6Z" />
        </svg>
      );
    case "spotify":
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5 fill-[#1DB954]">
          <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.52 17.34c-.24.36-.66.48-1.02.24-2.82-1.74-6.36-2.1-10.56-1.14-.42.12-.78-.18-.9-.54-.12-.42.18-.78.54-.9 4.56-1.02 8.52-.6 11.64 1.32.42.18.48.66.3 1.02zm1.44-3.3c-.3.42-.84.6-1.26.3-3.24-1.98-8.16-2.58-11.94-1.38-.48.12-.99-.12-1.11-.6-.12-.48.12-.99.6-1.11 4.38-1.32 9.78-.66 13.5 1.62.36.24.54.78.21 1.17zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.3c-.6.18-1.2-.18-1.38-.72-.18-.6.18-1.2.72-1.38 4.26-1.26 11.28-1.02 15.72 1.62.54.3.72 1.02.42 1.56-.3.42-1.02.6-1.56.3z" />
        </svg>
      );
    case "soundcloud":
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5 fill-[#FF5500]">
          <path d="M11.56 8.87V17h8.76c1.5 0 2.68-1.2 2.68-2.66 0-1.4-1.08-2.55-2.46-2.65a3.7 3.7 0 0 0-3.65-3.04c-.98 0-1.87.38-2.53 1a4.2 4.2 0 0 0-2.8-1.04zm-2 1.1v7h1.2v-7.5a5 5 0 0 0-1.2.5zm-2 1.6V17h1.2v-6.1a3.6 3.6 0 0 0-1.2.67zm-2 1.2V17h1.2v-4.4a3 3 0 0 0-1.2.17zm-2 .65V17h1.2v-3.55a2.1 2.1 0 0 0-1.2-.03zm-2 1.25V17h1.2v-2.15a1.8 1.8 0 0 0-1.2-.18z" />
        </svg>
      );
    case "vimeo":
      return (
        <svg viewBox="0 0 24 24" className="h-5 w-5 fill-[#1AB7EA]">
          <path d="M23.98 6.42c-.11 2.34-1.74 5.55-4.9 9.61-3.26 4.23-6.02 6.35-8.28 6.35-1.4 0-2.58-1.29-3.55-3.87l-1.94-7.1c-.72-2.58-1.49-3.87-2.31-3.87-.18 0-.81.38-1.89 1.13L0 7.21c1.19-1.05 2.37-2.1 3.53-3.15 1.59-1.37 2.79-2.1 3.58-2.17 1.88-.18 3.04 1.11 3.47 3.86.47 2.97.8 4.82.97 5.54.54 2.45 1.13 3.68 1.79 3.68.5 0 1.26-.8 2.27-2.39 1.01-1.59 1.55-2.81 1.62-3.64.15-1.38-.4-2.07-1.62-2.07-.58 0-1.17.13-1.79.4 1.19-3.89 3.46-5.78 6.81-5.67 2.48.07 3.65 1.68 3.5 4.82z" />
        </svg>
      );
    default:
      return <Globe className="h-5 w-5 text-sky-400" />;
  }
}

export function ExternalUrlModal() {
  const { externalUrlModalOpen, setExternalUrlModalOpen, playback, addStreamUrl, triggerDiagnostic, loadLibrary } = useMediaStore();
  const isAr = playback.language === "ar";
  const [urlInput, setUrlInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [info, setInfo] = useState<ExternalMediaInfo | null>(null);
  const [showEmbed, setShowEmbed] = useState(false);

  const handleAnalyze = async () => {
    const clean = urlInput.trim();
    if (!clean) return;
    setLoading(true);
    setInfo(null);
    setShowEmbed(false);
    try {
      const res = await fetch("/api/external/resolve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: clean }),
      });
      if (!res.ok) throw new Error("Could not resolve URL");
      const data = await res.json();
      setInfo(data.info as ExternalMediaInfo);
    } catch (e) {
      await triggerDiagnostic("108502", {
        stage: "external_resolve",
        operation: "analyzeUrl",
        technicalReason: e instanceof Error ? e.message : String(e),
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSaveToLibrary = async () => {
    if (!info) return;
    const cat = info.contentType === "audio" ? "audio" : "video";
    await addStreamUrl(info.title, info.embedUrl || info.originalUrl, cat);
    await loadLibrary(true);
    toast.success(isAr ? `تم حفظ رابط ${info.platformName} في مكتبتك!` : `Saved ${info.platformName} link to library!`);
    setExternalUrlModalOpen(false);
  };

  return (
    <AnimatePresence>
      {externalUrlModalOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 backdrop-blur-xl p-3 sm:p-6"
          onClick={() => setExternalUrlModalOpen(false)}
        >
          <motion.div
            initial={{ scale: 0.94, opacity: 0, y: 16 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.94, opacity: 0, y: 16 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-3xl border border-white/15 bg-[#10131b]/95 p-5 sm:p-6 text-white shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-sky-500/15 border border-sky-400/30 text-sky-300">
                  <Link2 className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold">{isAr ? "تشغيل وتحليل الروابط والمنصات" : "External URL & Platform Resolver"}</h2>
                  <p className="text-[11px] text-white/50">
                    YouTube · Spotify · SoundCloud · Vimeo · Twitch · HLS (.m3u8) · DASH (.mpd) · MP4/MP3/PDF
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setExternalUrlModalOpen(false)}
                className="rounded-xl p-2 text-white/50 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex gap-2">
              <input
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && void handleAnalyze()}
                placeholder={isAr ? "الصق رابط فيديو أو أغنية أو بث مباشر أو قائمة تشغيل..." : "Paste video, track, stream, or playlist URL..."}
                className="flex-1 rounded-2xl border border-white/15 bg-black/50 px-4 py-2.5 text-sm text-white outline-none focus:border-sky-400"
                dir="ltr"
              />
              <button
                type="button"
                onClick={() => void handleAnalyze()}
                disabled={loading || !urlInput.trim()}
                className="shrink-0 rounded-2xl bg-sky-500 px-5 py-2.5 text-xs font-bold text-white hover:bg-sky-400 transition disabled:opacity-45 flex items-center gap-1.5"
              >
                {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {isAr ? "تحليل" : "Analyze"}
              </button>
            </div>

            {info && (
              <div className="rounded-2xl border border-white/12 bg-white/[0.04] p-4 space-y-4">
                <div className="flex flex-col sm:flex-row gap-4">
                  <div className="w-full sm:w-44 aspect-video rounded-xl overflow-hidden bg-black/60 shrink-0 flex items-center justify-center border border-white/10">
                    {info.thumbnailUrl ? (
                      <img src={info.thumbnailUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <PlatformLogo platform={info.platform} />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center gap-2">
                      <PlatformLogo platform={info.platform} />
                      <span
                        className="rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
                        style={{ backgroundColor: `${info.brandColor}33`, border: `1px solid ${info.brandColor}66` }}
                      >
                        {info.platformName}
                      </span>
                      {info.isPlaylist && (
                        <span className="rounded-full bg-indigo-500/20 border border-indigo-400/40 px-2 py-0.5 text-[10px] text-indigo-200">
                          {isAr ? "قائمة تشغيل" : "Playlist"}
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm font-bold text-white line-clamp-2">{info.title}</h3>
                    <p className="text-xs text-white/55">{info.author}</p>

                    <div className="flex flex-wrap gap-2 pt-2">
                      {info.embedUrl && (
                        <button
                          type="button"
                          onClick={() => setShowEmbed(true)}
                          className="flex items-center gap-1.5 rounded-xl bg-white text-black px-3.5 py-1.5 text-xs font-bold hover:opacity-90"
                        >
                          <Play className="h-3.5 w-3.5 fill-black" />
                          {isAr ? "تشغيل الآن" : "Play Now"}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleSaveToLibrary()}
                        className="flex items-center gap-1.5 rounded-xl border border-sky-400/35 bg-sky-500/20 px-3.5 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/30"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        {isAr ? "حفظ في المكتبة" : "Save to Library"}
                      </button>
                      <a
                        href={info.originalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1 rounded-xl border border-white/12 bg-white/5 px-3 py-1.5 text-xs text-white/75 hover:bg-white/10"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        {isAr ? "المصدر" : "Source"}
                      </a>
                    </div>
                  </div>
                </div>

                {/* Official Embed Player */}
                {showEmbed && info.embedUrl && (
                  <div className="overflow-hidden rounded-2xl border border-white/12 bg-black aspect-video">
                    <iframe
                      src={info.embedUrl}
                      title={info.title}
                      className="h-full w-full"
                      allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                      allowFullScreen
                    />
                  </div>
                )}

                {/* Honest Formats & Download Options */}
                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-white/80">
                    {isAr ? "الصيغ والجودات المتاحة فعليًا من المصدر:" : "Actually available source formats:"}
                  </h4>
                  {info.formats.map((fmt) => (
                    <div
                      key={fmt.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/35 px-3.5 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 font-semibold text-white">
                          <span>{fmt.format}</span>
                          <span className="text-white/45">·</span>
                          <span className="text-sky-300">{fmt.quality}</span>
                          {fmt.codec && <span className="text-[10px] font-mono text-white/45">{fmt.codec}</span>}
                        </div>
                        <p className="text-[10px] text-white/50 mt-0.5">
                          {fmt.sizeBytes ? formatBytes(fmt.sizeBytes) : isAr ? "الحجم غير متاح من المصدر" : "Size unavailable"}
                          {fmt.note ? ` · ${fmt.note}` : ""}
                        </p>
                      </div>
                      {fmt.downloadable && fmt.directUrl ? (
                        <a
                          href={fmt.directUrl}
                          download
                          target="_blank"
                          rel="noopener noreferrer"
                          className="shrink-0 flex items-center gap-1 rounded-xl bg-emerald-500/20 border border-emerald-400/35 px-3 py-1.5 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/30"
                        >
                          <Download className="h-3.5 w-3.5" />
                          {isAr ? "تحميل" : "Download"}
                        </a>
                      ) : (
                        <span className="shrink-0 flex items-center gap-1 text-[10px] text-amber-300/80">
                          <ShieldAlert className="h-3.5 w-3.5" />
                          {isAr ? "تشغيل رسمي فقط" : "Embed/Stream only"}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
