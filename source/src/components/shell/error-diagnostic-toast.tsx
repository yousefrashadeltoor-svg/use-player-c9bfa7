"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { AlertTriangle, Check, ChevronDown, ChevronUp, Copy, RefreshCw, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { useMediaStore } from "@/store/use-media-store";

export function ErrorDiagnosticBanner() {
  const { activeDiagnostic, dismissDiagnostic, explainDiagnosticInAi, playback, setActiveTab } = useMediaStore();
  const isAr = playback.language === "ar";
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    if (!activeDiagnostic) return;
    void navigator.clipboard?.writeText(activeDiagnostic.code);
    setCopied(true);
    toast.success(isAr ? `تم نسخ رقم الخطأ ${activeDiagnostic.code}` : `Copied error code ${activeDiagnostic.code}`);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <AnimatePresence>
      {activeDiagnostic && (
        <motion.div
          initial={{ opacity: 0, y: 24, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 24, scale: 0.96 }}
          className="fixed bottom-24 start-3 end-3 sm:end-auto sm:w-[420px] z-[95] rounded-2xl border border-rose-500/35 bg-[#160f12]/95 backdrop-blur-2xl shadow-[0_20px_60px_rgba(0,0,0,0.75)] p-4 text-white"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm font-bold tracking-wider text-rose-300 bg-rose-500/15 border border-rose-500/30 px-2 py-0.5 rounded-lg">
                    #{activeDiagnostic.code}
                  </span>
                  <span className="text-[11px] uppercase text-white/45">{activeDiagnostic.moduleArea}</span>
                </div>
                <button
                  type="button"
                  onClick={dismissDiagnostic}
                  className="rounded-lg p-1 text-white/50 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-1.5 text-sm leading-relaxed text-white/90">
                {isAr ? activeDiagnostic.summaryAr : activeDiagnostic.summaryEn}
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void explainDiagnosticInAi(activeDiagnostic.code)}
                  className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 px-3 py-1.5 text-xs font-semibold text-white shadow hover:brightness-110 transition"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {isAr ? "اشرح الخطأ" : "Explain Error"}
                </button>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="flex items-center gap-1 rounded-xl border border-white/12 bg-white/5 px-2.5 py-1.5 text-xs text-white/80 hover:bg-white/10"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  {isAr ? "نسخ الرقم" : "Copy"}
                </button>
                {activeDiagnostic.code === "104203" || activeDiagnostic.code === "104204" ? (
                  <button
                    type="button"
                    onClick={() => {
                      dismissDiagnostic();
                      setActiveTab("storage");
                    }}
                    className="flex items-center gap-1 rounded-xl border border-amber-400/30 bg-amber-500/15 px-2.5 py-1.5 text-xs text-amber-200 hover:bg-amber-500/25"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    {isAr ? "إعادة ربط" : "Relink"}
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setExpanded((v) => !v)}
                  className="flex items-center gap-1 rounded-xl px-2 py-1.5 text-xs text-white/60 hover:text-white"
                >
                  {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                  {isAr ? "التفاصيل" : "Details"}
                </button>
              </div>

              {expanded && (
                <div className="mt-3 rounded-xl border border-white/10 bg-black/40 p-2.5 text-[11px] text-white/70 space-y-1">
                  <div>
                    <span className="text-white/45">{isAr ? "العملية: " : "Op: "}</span>
                    <span className="font-mono">{activeDiagnostic.operation}</span> · {activeDiagnostic.stage}
                  </div>
                  {activeDiagnostic.technicalReason && (
                    <div className="font-mono text-rose-200/80 break-all">{activeDiagnostic.technicalReason}</div>
                  )}
                  <div className="text-white/50">
                    {isAr
                      ? "يمكنك لصق الرقم في مساعد Polar AI في أي وقت لشرح الحادثة."
                      : "Paste this code in Polar AI anytime for a full incident breakdown."}
                  </div>
                </div>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
