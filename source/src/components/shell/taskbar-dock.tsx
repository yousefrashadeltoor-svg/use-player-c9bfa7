"use client";

import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  Music2,
  RotateCcw,
  RotateCw,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
} from "lucide-react";
import { useMediaStore } from "@/store/use-media-store";
import { formatDuration } from "@/lib/utils";

/**
 * Bottom bar: ONLY media transport controls (audio / video / images).
 * Navigation lives in the hidden side drawer.
 */
export function TaskbarDock() {
  const {
    media,
    playback,
    liveTimeSec,
    liveDurationSec,
    togglePlayPause,
    playNext,
    playPrev,
    cycleRepeatMode,
    toggleShuffle,
    updatePlayback,
    requestSeek,
    lightboxMediaId,
    setLightboxMediaId,
    activeAudioUrl,
  } = useMediaStore();

  const isAr = playback.language === "ar";
  const activeTrack = media.find((m) => !m.isTrashed && m.id === playback.activeMediaId) || null;
  const activeVideo = media.find((m) => !m.isTrashed && m.id === playback.activeVideoId) || null;
  const duration = liveDurationSec || activeTrack?.durationSec || 0;
  const pct = duration > 0 ? Math.min(100, (liveTimeSec / duration) * 100) : 0;
  const images = media.filter((m) => !m.isTrashed && m.category === "image");
  const imageIndex = lightboxMediaId ? images.findIndex((m) => m.id === lightboxMediaId) : -1;
  const showImageControls = images.length > 0 && (imageIndex >= 0 || playback.activeTab === "images");
  const showVideoControls = Boolean(activeVideo) && playback.activeTab !== "player";

  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const sendVideo = (cmd: string, sec?: number) =>
    window.dispatchEvent(new CustomEvent("use-player:video-cmd", { detail: { cmd, sec } }));

  return (
    <footer className="pointer-events-none fixed inset-x-0 bottom-0 z-[70] px-2 pb-2.5 sm:px-4 sm:pb-3">
      <motion.div
        initial={{ y: 60, opacity: 0 }}
        animate={{ y: mounted ? 0 : 60, opacity: mounted ? 1 : 0 }}
        transition={{ type: "spring", stiffness: 240, damping: 26 }}
        className="pointer-events-auto relative mx-auto max-w-5xl overflow-hidden rounded-2xl border border-white/14 bg-[#161619]/90 shadow-[0_12px_40px_rgba(0,0,0,0.65)] backdrop-blur-2xl"
      >
        <div className="absolute inset-x-0 top-0 h-[3px] bg-white/10" dir="ltr">
          <div className="h-full bg-gradient-to-r from-sky-400 via-indigo-400 to-cyan-300 transition-[width] duration-150" style={{ width: `${pct}%` }} />
        </div>

        <div className="flex items-center justify-between gap-2 px-3 py-2.5 sm:px-4">
          {/* Now playing (audio / video) */}
          <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:max-w-[260px]">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/12 bg-black/50">
              {(activeTrack?.coverUrl || activeVideo?.coverUrl) ? (
                <img src={(activeTrack?.coverUrl || activeVideo?.coverUrl) as string} alt="" className="h-full w-full object-cover" />
              ) : (
                <Music2 className="h-4 w-4 text-white/55" />
              )}
            </div>
            <div className="hidden min-w-0 sm:block">
              <p className="truncate text-xs font-semibold text-white">{(activeTrack || activeVideo)?.title || "USE PLAYER"}</p>
              <p className="truncate font-mono text-[10px] text-white/55">
                {activeTrack || activeVideo ? `${formatDuration(liveTimeSec)} / ${formatDuration(duration)}` : isAr ? "جاهز للتشغيل" : "Ready"}
              </p>
            </div>
          </div>

          {/* Transport */}
          <div className="flex items-center gap-1" dir="ltr">
            <IconBtn label={isAr ? "السابق" : "Previous"} onClick={() => void playPrev()}><SkipBack className="h-4 w-4" /></IconBtn>
            {showVideoControls && <IconBtn label="-10s" onClick={() => sendVideo("skip", -10)}><RotateCcw className="h-3.5 w-3.5" /></IconBtn>}
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              whileHover={{ scale: 1.06 }}
              onClick={() => (showVideoControls && playback.activeTab === "videos" ? sendVideo("toggle") : togglePlayPause())}
              aria-label="Play or Pause"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-black shadow-lg"
            >
              {playback.isPlaying ? <Pause className="h-4 w-4" /> : <Play className="ms-0.5 h-4 w-4" />}
            </motion.button>
            {showVideoControls && <IconBtn label="+10s" onClick={() => sendVideo("skip", 10)}><RotateCw className="h-3.5 w-3.5" /></IconBtn>}
            <IconBtn label={isAr ? "التالي" : "Next"} onClick={() => void playNext()}><SkipForward className="h-4 w-4" /></IconBtn>
            <IconBtn label={isAr ? "تكرار" : "Repeat"} active={playback.repeatMode !== "off"} onClick={cycleRepeatMode}>
              {playback.repeatMode === "one" ? <Repeat1 className="h-3.5 w-3.5" /> : <Repeat className="h-3.5 w-3.5" />}
            </IconBtn>
            <IconBtn label={isAr ? "عشوائي" : "Shuffle"} active={playback.shuffle} onClick={() => toggleShuffle()}>
              <Shuffle className="h-3.5 w-3.5" />
            </IconBtn>
          </div>

          {/* Volume (music) & video volume, image nav */}
          <div className="flex flex-1 items-center justify-end gap-2 sm:max-w-[280px]">
            {showImageControls && (
              <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-white/5 p-0.5" dir="ltr">
                <IconBtn label={isAr ? "الصورة السابقة" : "Prev image"} onClick={() => imageIndex > 0 && setLightboxMediaId(images[imageIndex - 1].id)}><ChevronLeft className="h-3.5 w-3.5" /></IconBtn>
                <span className="flex items-center gap-1 px-1 font-mono text-[10px] text-white/60"><ImageIcon className="h-3 w-3" />{imageIndex >= 0 ? imageIndex + 1 : 0}/{images.length}</span>
                <IconBtn label={isAr ? "الصورة التالية" : "Next image"} onClick={() => {
                  const next = imageIndex >= 0 ? images[imageIndex + 1] : images[0];
                  if (next) setLightboxMediaId(next.id);
                }}><ChevronRight className="h-3.5 w-3.5" /></IconBtn>
              </div>
            )}
            <AnimatePresence>
              {(activeTrack || activeVideo) && (
                <motion.div
                  initial={{ opacity: 0, width: 0 }}
                  animate={{ opacity: 1, width: "auto" }}
                  exit={{ opacity: 0, width: 0 }}
                  className="flex items-center gap-1.5"
                  dir="ltr"
                >
                  <button type="button" onClick={() => updatePlayback({ isMuted: !playback.isMuted }, true)} className="rounded-lg p-1.5 text-white/75 hover:bg-white/10" aria-label="Mute">
                    {playback.isMuted || playback.volume === 0 ? <VolumeX className="h-4 w-4 text-rose-300" /> : <Volume2 className="h-4 w-4" />}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={playback.isMuted ? 0 : playback.volume}
                    onChange={(e) => updatePlayback({ volume: Number(e.target.value), isMuted: false })}
                    className="hidden w-24 accent-sky-400 sm:block"
                    aria-label="Music volume"
                    title={isAr ? "صوت الموسيقى" : "Music volume"}
                  />
                </motion.div>
              )}
            </AnimatePresence>
            {activeAudioUrl && (
              <button type="button" onClick={() => requestSeek(Math.max(0, liveTimeSec - 10))} className="hidden rounded-lg p-1 text-[10px] font-mono text-white/50 hover:text-white md:block">-10</button>
            )}
          </div>
        </div>
      </motion.div>
    </footer>
  );
}

function IconBtn({ children, label, onClick, active }: { children: React.ReactNode; label: string; onClick: () => void; active?: boolean }) {
  return (
    <motion.button
      type="button"
      whileHover={{ scale: 1.08 }}
      whileTap={{ scale: 0.9 }}
      onClick={onClick}
      aria-label={label}
      title={label}
      className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors ${active ? "bg-sky-500/25 text-sky-200" : "text-white/75 hover:bg-white/10 hover:text-white"}`}
    >
      {children}
    </motion.button>
  );
}
