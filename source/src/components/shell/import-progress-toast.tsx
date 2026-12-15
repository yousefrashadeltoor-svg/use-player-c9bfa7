"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, CircleDashed, Loader2, XCircle } from "lucide-react";
import { useMediaStore } from "@/store/use-media-store";
import { formatBytes } from "@/lib/utils";

export function ImportProgressOverlay() {
  const { importProgress, importQueue, cancelImport, playback } = useMediaStore();
  const isAr = playback.language === "ar";
  const done = importQueue.filter((q) => q.status === "done").length;
  const failed = importQueue.filter((q) => q.status === "error").length;
  const remaining = Math.max(0, importQueue.length - done - failed);

  return (
    <AnimatePresence>
      {importProgress.active && (
        <motion.div
          initial={{ opacity: 0, y: 24, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 24, scale: 0.96 }}
          className="fixed bottom-24 end-3 z-[92] flex max-h-[60vh] w-[calc(100vw-24px)] flex-col overflow-hidden rounded-2xl border border-sky-400/30 bg-[#0d1420]/96 p-4 text-white shadow-[0_18px_50px_rgba(0,0,0,0.75)] backdrop-blur-2xl sm:w-[400px]"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-500/20 text-sky-300">
                <Loader2 className="h-4 w-4 animate-spin" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold">{importProgress.stage || (isAr ? "جاري الاستيراد..." : "Importing...")}</p>
                <p className="mt-0.5 truncate text-[11px] text-white/55" dir="auto">{importProgress.currentFile}</p>
              </div>
            </div>
            <button type="button" onClick={cancelImport} title={isAr ? "إلغاء" : "Cancel"} className="rounded-lg p-1 text-white/50 transition hover:bg-rose-500/20 hover:text-rose-300">
              <XCircle className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3 flex items-end justify-between">
            <span className="text-2xl font-black tabular-nums text-sky-200">{importProgress.percent}%</span>
            <span className="font-mono text-[11px] text-white/60">{formatBytes(importProgress.bytesLoaded)} / {formatBytes(importProgress.bytesTotal)}</span>
          </div>
          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white/10" dir="ltr">
            <motion.div className="h-full rounded-full bg-gradient-to-r from-sky-400 via-indigo-400 to-cyan-300" animate={{ width: `${Math.max(2, importProgress.percent)}%` }} transition={{ duration: 0.2 }} />
          </div>

          <div className="mt-2.5 grid grid-cols-4 gap-1.5 text-center text-[10px]">
            <Stat label={isAr ? "مكتمل" : "Done"} value={`${done}/${importQueue.length}`} />
            <Stat label={isAr ? "متبقٍ" : "Left"} value={String(remaining)} />
            <Stat label={isAr ? "سرعة" : "Speed"} value={importProgress.speedBps > 0 ? `${formatBytes(importProgress.speedBps)}/s` : "—"} />
            <Stat label={isAr ? "الوقت" : "ETA"} value={importProgress.etaSec !== null && importProgress.etaSec > 0 ? `${importProgress.etaSec}s` : "—"} />
          </div>

          <div className="mt-2.5 min-h-0 flex-1 space-y-1 overflow-y-auto rounded-xl border border-white/10 bg-black/30 p-1.5">
            {importQueue.map((q, i) => (
              <div key={`${q.name}-${i}`} className="flex items-center gap-2 rounded-lg px-2 py-1 text-[11px] hover:bg-white/5">
                {q.status === "done" ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" /> : q.status === "error" ? <XCircle className="h-3.5 w-3.5 shrink-0 text-rose-400" /> : q.status === "active" ? <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-sky-300" /> : <CircleDashed className="h-3.5 w-3.5 shrink-0 text-white/35" />}
                <span className="min-w-0 flex-1 truncate" dir="auto">{q.name}</span>
                <span className="shrink-0 font-mono text-white/45">{formatBytes(q.size)}</span>
              </div>
            ))}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.04] px-1 py-1.5">
      <div className="font-bold tabular-nums text-white">{value}</div>
      <div className="text-white/45">{label}</div>
    </div>
  );
}
