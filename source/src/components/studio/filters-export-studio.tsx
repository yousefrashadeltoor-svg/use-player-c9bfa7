"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Columns2,
  Download,
  Film,
  Image as ImageIcon,
  Redo2,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Sparkles,
  Undo2,
  Wand2,
} from "lucide-react";
import { toast } from "sonner";
import {
  composeCssFilter,
  DEFAULT_ADJUSTMENTS,
  FILTER_CATEGORIES,
  MEDIA_FILTERS,
  type FilterAdjustments,
  type FilterCategoryId,
} from "@/lib/filters-catalog";
import { useMediaStore } from "@/store/use-media-store";

interface HistoryEntry {
  presetId: string;
  intensity: number;
  adj: FilterAdjustments;
}

interface CustomPreset extends HistoryEntry {
  id: string;
  name: string;
}

export function FiltersExportStudio() {
  const { media, playback, studioMediaId, setStudioMediaId, resolveMediaUrl, triggerDiagnostic } = useMediaStore();
  const isAr = playback.language === "ar";

  const visualMedia = useMemo(
    () => media.filter((m) => !m.isTrashed && (m.category === "image" || m.category === "video")),
    [media]
  );

  const activeItem =
    visualMedia.find((m) => m.id === studioMediaId) ||
    visualMedia.find((m) => m.id === playback.activeVideoId) ||
    visualMedia[0] ||
    null;

  const [sourceUrl, setSourceUrl] = useState<string>("/images/player-bg.jpg");
  const [category, setCategory] = useState<FilterCategoryId>("all");
  const [presetId, setPresetId] = useState<string>("none");
  const [intensity, setIntensity] = useState<number>(1);
  const [adj, setAdj] = useState<FilterAdjustments>(DEFAULT_ADJUSTMENTS);
  const [compareMode, setCompareMode] = useState(false);
  const [comparePos, setComparePos] = useState(50);
  const [exportFormat, setExportFormat] = useState<"image/jpeg" | "image/png" | "image/webp">("image/jpeg");
  const [exportQuality, setExportQuality] = useState<number>(0.92);
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [customName, setCustomName] = useState("");
  const [customPresets, setCustomPresets] = useState<CustomPreset[]>([]);

  // Undo / Redo stacks
  const [undoStack, setUndoStack] = useState<HistoryEntry[]>([]);
  const [redoStack, setRedoStack] = useState<HistoryEntry[]>([]);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [videoFrameThumb, setVideoFrameThumb] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("use_player_filter_presets") || "[]") as CustomPreset[];
      setCustomPresets(saved);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    let active = true;
    setVideoFrameThumb(null);
    if (!activeItem) {
      setSourceUrl("/images/player-bg.jpg");
      return;
    }
    void resolveMediaUrl(activeItem).then((u) => {
      if (active && u) setSourceUrl(u);
    });
    return () => {
      active = false;
    };
  }, [activeItem, resolveMediaUrl]);

  const activePreset = useMemo(() => MEDIA_FILTERS.find((f) => f.id === presetId) || MEDIA_FILTERS[0], [presetId]);
  const liveFilter = useMemo(() => composeCssFilter(activePreset, intensity, adj), [activePreset, intensity, adj]);
  const previewThumb = activeItem?.category === "video" ? videoFrameThumb || activeItem.coverUrl || "/images/player-bg.jpg" : sourceUrl;

  const filteredPresets = useMemo(
    () => (category === "all" ? MEDIA_FILTERS : MEDIA_FILTERS.filter((f) => f.category === category)),
    [category]
  );

  const pushHistory = () => {
    setUndoStack((s) => [...s.slice(-24), { presetId, intensity, adj }]);
    setRedoStack([]);
  };

  const applyPreset = (id: string) => {
    pushHistory();
    setPresetId(id);
    const p = MEDIA_FILTERS.find((f) => f.id === id);
    if (p?.vignette !== undefined) setAdj((a) => ({ ...a, vignette: p.vignette || 0 }));
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setRedoStack((r) => [...r, { presetId, intensity, adj }]);
    setUndoStack((s) => s.slice(0, -1));
    setPresetId(prev.presetId);
    setIntensity(prev.intensity);
    setAdj(prev.adj);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setUndoStack((s) => [...s, { presetId, intensity, adj }]);
    setRedoStack((r) => r.slice(0, -1));
    setPresetId(next.presetId);
    setIntensity(next.intensity);
    setAdj(next.adj);
  };

  const resetAll = () => {
    pushHistory();
    setPresetId("none");
    setIntensity(1);
    setAdj(DEFAULT_ADJUSTMENTS);
  };

  const saveCustomPreset = () => {
    const label = customName.trim() || `${isAr ? "فلتر مخصص" : "Custom"} ${customPresets.length + 1}`;
    const item: CustomPreset = { id: `cp_${Date.now()}`, name: label, presetId, intensity, adj };
    const next = [item, ...customPresets].slice(0, 20);
    setCustomPresets(next);
    setCustomName("");
    try {
      localStorage.setItem("use_player_filter_presets", JSON.stringify(next));
    } catch {
      // ignore
    }
    toast.success(isAr ? `تم حفظ الإعداد «${label}»` : `Saved preset "${label}"`);
  };

  const captureVideoThumb = () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    try {
      const c = document.createElement("canvas");
      c.width = 240;
      c.height = Math.round((v.videoHeight / v.videoWidth) * 240) || 135;
      const ctx = c.getContext("2d");
      ctx?.drawImage(v, 0, 0, c.width, c.height);
      setVideoFrameThumb(c.toDataURL("image/jpeg", 0.75));
    } catch {
      // CORS restricted video
    }
  };

  const handleExport = async () => {
    setExporting(true);
    setExportProgress(10);
    try {
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas context unavailable");

      if (activeItem?.category === "video" && videoRef.current && videoRef.current.videoWidth > 0) {
        const v = videoRef.current;
        canvas.width = v.videoWidth;
        canvas.height = v.videoHeight;
        setExportProgress(45);
        ctx.filter = liveFilter;
        ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
      } else {
        const img = new Image();
        img.crossOrigin = "anonymous";
        await new Promise<void>((resolve, reject) => {
          img.onload = () => resolve();
          img.onerror = () => reject(new Error("Image load failed (check CORS or relink file)"));
          img.src = sourceUrl;
        });
        canvas.width = img.naturalWidth || img.width;
        canvas.height = img.naturalHeight || img.height;
        setExportProgress(55);
        ctx.filter = liveFilter;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      }

      // Draw Vignette overlay if active
      if (adj.vignette > 0) {
        ctx.filter = "none";
        const grad = ctx.createRadialGradient(
          canvas.width / 2,
          canvas.height / 2,
          Math.min(canvas.width, canvas.height) * 0.25,
          canvas.width / 2,
          canvas.height / 2,
          Math.max(canvas.width, canvas.height) * 0.75
        );
        grad.addColorStop(0, "rgba(0,0,0,0)");
        grad.addColorStop(1, `rgba(0,0,0,${(adj.vignette / 100) * 0.72})`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }

      setExportProgress(85);
      const ext = exportFormat === "image/png" ? "png" : exportFormat === "image/webp" ? "webp" : "jpg";
      const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, exportFormat, exportQuality));
      if (!blob) throw new Error("Failed to encode image");

      const a = document.createElement("a");
      const dlUrl = URL.createObjectURL(blob);
      const baseName = activeItem?.title?.replace(/\.[^.]+$/, "") || "use-player-edit";
      a.href = dlUrl;
      a.download = `${baseName}_${activePreset.id}.${ext}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(dlUrl), 3000);
      setExportProgress(100);
      toast.success(
        isAr
          ? `تم تصدير الملف المعدل بنجاح (${(blob.size / 1024).toFixed(0)} KB)`
          : `Exported edited file (${(blob.size / 1024).toFixed(0)} KB)`
      );
    } catch (e) {
      await triggerDiagnostic("109601", {
        stage: "canvas_export",
        operation: "handleExport",
        technicalReason: e instanceof Error ? e.message : String(e),
      });
    } finally {
      setTimeout(() => {
        setExporting(false);
        setExportProgress(0);
      }, 400);
    }
  };

  return (
    <div className="space-y-5 pb-10">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
            <Wand2 className="h-5 w-5 text-sky-400" />
            {isAr ? "استوديو الفلاتر والتعديلات والتصدير" : "Filters, Adjustments & Export Studio"}
          </h2>
          <p className="text-xs text-white/55 mt-0.5">
            {isAr
              ? `${MEDIA_FILTERS.length} فلتر احترافي بمعاينة حية من ملفك الحقيقي + مقارنة قبل/بعد + تصدير فعلي.`
              : `${MEDIA_FILTERS.length} curated filters with real live miniature previews, before/after comparison, and real export.`}
          </p>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={handleUndo}
            disabled={undoStack.length === 0}
            className="rounded-xl border border-white/12 bg-white/5 p-2 text-white/80 hover:bg-white/10 disabled:opacity-35"
            title={isAr ? "تراجع" : "Undo"}
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={redoStack.length === 0}
            className="rounded-xl border border-white/12 bg-white/5 p-2 text-white/80 hover:bg-white/10 disabled:opacity-35"
            title={isAr ? "إعادة" : "Redo"}
          >
            <Redo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setCompareMode((v) => !v)}
            className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
              compareMode
                ? "border-sky-400/45 bg-sky-500/20 text-sky-200"
                : "border-white/12 bg-white/5 text-white/80 hover:bg-white/10"
            }`}
          >
            <Columns2 className="h-3.5 w-3.5" />
            {isAr ? "قبل / بعد" : "Before / After"}
          </button>
          <button
            type="button"
            onClick={resetAll}
            className="flex items-center gap-1 rounded-xl border border-white/12 bg-white/5 px-3 py-2 text-xs text-white/75 hover:bg-white/10"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {isAr ? "إعادة ضبط" : "Reset"}
          </button>
        </div>
      </div>

      {/* Media Selector Strip */}
      {visualMedia.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          {visualMedia.slice(0, 18).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setStudioMediaId(m.id)}
              className={`flex items-center gap-2 shrink-0 rounded-xl border p-1.5 pe-3 text-xs transition ${
                activeItem?.id === m.id
                  ? "border-sky-400 bg-sky-500/15 text-white"
                  : "border-white/10 bg-white/[0.03] text-white/65 hover:bg-white/10"
              }`}
            >
              <div className="h-7 w-7 rounded-lg overflow-hidden bg-black/50 flex items-center justify-center shrink-0">
                {m.coverUrl ? (
                  <img src={m.coverUrl} alt="" className="h-full w-full object-cover" />
                ) : m.category === "video" ? (
                  <Film className="h-3.5 w-3.5 text-purple-300" />
                ) : (
                  <ImageIcon className="h-3.5 w-3.5 text-amber-300" />
                )}
              </div>
              <span className="max-w-[120px] truncate">{m.title}</span>
            </button>
          ))}
        </div>
      )}

      {/* Main Split: Preview Canvas + Adjustment Sliders */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 space-y-3">
          <div className="relative overflow-hidden rounded-3xl border border-white/12 bg-black/70 aspect-video flex items-center justify-center select-none">
            {activeItem?.category === "video" ? (
              <video
                ref={videoRef}
                src={sourceUrl}
                controls
                crossOrigin="anonymous"
                onLoadedData={captureVideoThumb}
                onSeeked={captureVideoThumb}
                className="max-h-full max-w-full object-contain"
                style={{ filter: liveFilter }}
              />
            ) : (
              <>
                <img
                  src={sourceUrl}
                  alt={activeItem?.title || "Studio Preview"}
                  className="max-h-full max-w-full object-contain"
                  style={{ filter: liveFilter }}
                />
                {compareMode && (
                  <div
                    className="absolute inset-0 overflow-hidden pointer-events-none"
                    style={{ clipPath: `inset(0 ${100 - comparePos}% 0 0)` }}
                  >
                    <img
                      src={sourceUrl}
                      alt="Original"
                      className="h-full w-full object-contain"
                    />
                  </div>
                )}
              </>
            )}

            {adj.vignette > 0 && (
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  background: `radial-gradient(circle, transparent 42%, rgba(0,0,0,${(adj.vignette / 100) * 0.72}) 100%)`,
                }}
              />
            )}

            {compareMode && activeItem?.category !== "video" && (
              <>
                <div
                  className="absolute inset-y-0 w-0.5 bg-white shadow-[0_0_12px_rgba(255,255,255,0.9)] pointer-events-none"
                  style={{ left: `${comparePos}%` }}
                />
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={comparePos}
                  onChange={(e) => setComparePos(Number(e.target.value))}
                  aria-label="Before and after split"
                  className="absolute inset-0 opacity-0 cursor-ew-resize w-full h-full"
                />
                <span className="absolute top-3 start-3 rounded-full bg-black/65 px-2.5 py-0.5 text-[10px] font-semibold text-white">
                  {isAr ? "الأصلي" : "Before"}
                </span>
                <span className="absolute top-3 end-3 rounded-full bg-sky-500/80 px-2.5 py-0.5 text-[10px] font-semibold text-white">
                  {isAr ? activePreset.nameAr : activePreset.nameEn}
                </span>
              </>
            )}
          </div>

          {/* Filter Category Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
            {FILTER_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-medium transition ${
                  category === cat.id
                    ? "bg-white text-black"
                    : "border border-white/10 bg-white/5 text-white/70 hover:bg-white/10"
                }`}
              >
                {isAr ? cat.nameAr : cat.nameEn}
              </button>
            ))}
          </div>

          {/* REAL Miniature Filter Previews */}
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2.5 max-h-[280px] overflow-y-auto pe-1">
            {filteredPresets.map((f) => {
              const selected = presetId === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => applyPreset(f.id)}
                  className={`group rounded-2xl border p-1.5 text-center transition ${
                    selected
                      ? "border-sky-400 bg-sky-500/15 ring-1 ring-sky-400/50"
                      : "border-white/10 bg-white/[0.03] hover:border-white/25"
                  }`}
                >
                  <div className="aspect-[4/3] w-full overflow-hidden rounded-xl bg-black/50 mb-1.5">
                    <img
                      src={previewThumb}
                      alt={f.nameEn}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      style={{ filter: f.cssFilter }}
                    />
                  </div>
                  <p className="text-[10px] font-medium text-white/85 truncate">{isAr ? f.nameAr : f.nameEn}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Panel: Fine Adjustments & Export */}
        <div className="lg:col-span-4 space-y-4">
          <div className="rounded-3xl border border-white/12 bg-white/[0.04] p-4 space-y-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-sky-400" />
              {isAr ? "ضبط الشدة والألوان" : "Intensity & Fine Tuning"}
            </h3>

            <SliderRow
              label={isAr ? "شدة الفلتر" : "Filter Intensity"}
              value={Math.round(intensity * 100)}
              min={0}
              max={100}
              unit="%"
              onChange={(v) => setIntensity(v / 100)}
            />
            <SliderRow label={isAr ? "السطوع" : "Brightness"} value={adj.brightness} min={30} max={180} unit="%" onChange={(v) => setAdj((a) => ({ ...a, brightness: v }))} />
            <SliderRow label={isAr ? "التباين" : "Contrast"} value={adj.contrast} min={40} max={200} unit="%" onChange={(v) => setAdj((a) => ({ ...a, contrast: v }))} />
            <SliderRow label={isAr ? "التشبع" : "Saturation"} value={adj.saturate} min={0} max={200} unit="%" onChange={(v) => setAdj((a) => ({ ...a, saturate: v }))} />
            <SliderRow label={isAr ? "التعريض" : "Exposure"} value={adj.exposure} min={50} max={150} unit="%" onChange={(v) => setAdj((a) => ({ ...a, exposure: v }))} />
            <SliderRow label={isAr ? "تدوير الألوان" : "Hue Rotate"} value={adj.hueRotate} min={-180} max={180} unit="°" onChange={(v) => setAdj((a) => ({ ...a, hueRotate: v }))} />
            <SliderRow label={isAr ? "سيبيا" : "Sepia"} value={adj.sepia} min={0} max={100} unit="%" onChange={(v) => setAdj((a) => ({ ...a, sepia: v }))} />
            <SliderRow label={isAr ? "إعتام الحواف" : "Vignette"} value={adj.vignette} min={0} max={100} unit="%" onChange={(v) => setAdj((a) => ({ ...a, vignette: v }))} />
            <SliderRow label={isAr ? "ضبابية" : "Blur"} value={adj.blur} min={0} max={10} unit="px" onChange={(v) => setAdj((a) => ({ ...a, blur: v }))} />
          </div>

          {/* Save Custom Preset */}
          <div className="rounded-3xl border border-white/12 bg-white/[0.04] p-4 space-y-2.5">
            <h3 className="text-xs font-bold text-white flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-amber-300" />
              {isAr ? "حفظ كفلتر مخصص" : "Save Custom Preset"}
            </h3>
            <div className="flex gap-2">
              <input
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder={isAr ? "اسم الإعداد..." : "Preset name..."}
                className="flex-1 rounded-xl border border-white/12 bg-black/40 px-3 py-1.5 text-xs text-white outline-none focus:border-sky-400"
              />
              <button
                type="button"
                onClick={saveCustomPreset}
                className="rounded-xl bg-white/12 px-3 py-1.5 text-xs text-white hover:bg-white/20 flex items-center gap-1"
              >
                <Save className="h-3.5 w-3.5" />
                {isAr ? "حفظ" : "Save"}
              </button>
            </div>
            {customPresets.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {customPresets.map((cp) => (
                  <button
                    key={cp.id}
                    type="button"
                    onClick={() => {
                      pushHistory();
                      setPresetId(cp.presetId);
                      setIntensity(cp.intensity);
                      setAdj(cp.adj);
                    }}
                    className="rounded-lg border border-amber-400/25 bg-amber-500/10 px-2 py-1 text-[10px] text-amber-200 hover:bg-amber-500/20"
                  >
                    {cp.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Export Modified File */}
          <div className="rounded-3xl border border-sky-400/25 bg-sky-500/[0.06] p-4 space-y-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Download className="h-4 w-4 text-sky-400" />
              {isAr ? "تصدير الملف المعدل فعليًا" : "Export Modified File"}
            </h3>
            <div className="grid grid-cols-3 gap-1.5">
              {(["image/jpeg", "image/png", "image/webp"] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setExportFormat(fmt)}
                  className={`rounded-xl border py-1.5 text-xs font-mono uppercase transition ${
                    exportFormat === fmt
                      ? "border-sky-400 bg-sky-500/25 text-white"
                      : "border-white/10 bg-black/30 text-white/60 hover:text-white"
                  }`}
                >
                  {fmt.split("/")[1]}
                </button>
              ))}
            </div>
            {exportFormat !== "image/png" && (
              <SliderRow
                label={isAr ? "جودة التصدير" : "Export Quality"}
                value={Math.round(exportQuality * 100)}
                min={50}
                max={100}
                unit="%"
                onChange={(v) => setExportQuality(v / 100)}
              />
            )}
            {exporting && (
              <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                <div className="h-full bg-sky-400 transition-all" style={{ width: `${exportProgress}%` }} />
              </div>
            )}
            <button
              type="button"
              onClick={() => void handleExport()}
              disabled={exporting}
              className="w-full rounded-xl bg-gradient-to-r from-sky-500 to-indigo-500 py-2.5 text-xs font-bold text-white shadow hover:brightness-110 transition flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              {exporting
                ? isAr ? `جاري التصدير ${exportProgress}%...` : `Exporting ${exportProgress}%...`
                : isAr ? "تنزيل الملف المعدل (تضمين الفلتر)" : "Download Edited File"}
            </button>
            <p className="text-[10px] text-white/45 leading-relaxed">
              {isAr
                ? activeItem?.category === "video"
                  ? "يتم تصدير الإطار الحالي من الفيديو بدقته الأصلية مع جميع الفلاتر والتعديلات مدمجة فعليًا داخل الملف."
                  : "تُحفظ جميع الفلاتر والتعديلات البصرية والإضاءة فعليًا داخل ملف صورة سليم قابل للفتح في أي تطبيق."
                : "Filters and adjustments are baked directly into a valid downloadable output file."}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function SliderRow({
  label,
  value,
  min,
  max,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  unit: string;
  onChange: (val: number) => void;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-white/75">{label}</span>
        <span className="font-mono text-white/55">
          {value}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-sky-400 h-1.5 bg-white/15 rounded-full cursor-pointer"
      />
    </div>
  );
}
