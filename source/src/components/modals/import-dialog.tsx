"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Database,
  FolderOpen,
  FileUp,
  Globe,
  HardDrive,
  Link2,
  Loader2,
  Plus,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useMediaStore } from "@/store/use-media-store";
import { isOpfsSupported } from "@/lib/opfs-storage";
import { isFileSystemAccessSupported, isSingleFilePickerSupported } from "@/lib/local-fs";
import { formatBytes } from "@/lib/utils";

type Destination = "indexeddb" | "opfs" | "vault" | "direct" | "folder" | "stream";

const DESTINATIONS: Array<{
  id: Destination;
  icon: React.ComponentType<{ className?: string }>;
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
  color: string;
}> = [
  { id: "indexeddb", icon: Database, titleAr: "IndexedDB (نسخ داخل المتصفح)", titleEn: "IndexedDB (browser copy)", descAr: "يحفظ نسخة كاملة داخل قاعدة بيانات المتصفح، يعمل دون اتصال ويبقى بعد إعادة التشغيل.", descEn: "Full copy stored in browser database. Works offline and persists.", color: "from-sky-500/30 to-cyan-500/10" },
  { id: "opfs", icon: HardDrive, titleAr: "OPFS (ملفات المتصفح الخاصة)", titleEn: "OPFS (private file system)", descAr: "نظام ملفات خاص وسريع من المتصفح، مناسب للملفات الكبيرة جدًا.", descEn: "Fast private file system; best for very large files.", color: "from-emerald-500/30 to-teal-500/10" },
  { id: "vault", icon: Upload, titleAr: "مخزن التطبيق (الخادم)", titleEn: "App vault (server)", descAr: "يُخزَّن على خادم USE PLAYER مع استخراج الغلاف والمدة تلقائيًا.", descEn: "Stored on the USE PLAYER server with automatic metadata.", color: "from-indigo-500/30 to-violet-500/10" },
  { id: "direct", icon: Link2, titleAr: "ربط مباشر دون نسخ", titleEn: "Direct link (no copy)", descAr: "يحتفظ بمرجع للملف على جهازك؛ إن سحبت الصلاحية تختفي الملفات من التطبيق.", descEn: "Keeps a reference to your device file; revoking access hides it.", color: "from-amber-500/30 to-orange-500/10" },
  { id: "folder", icon: FolderOpen, titleAr: "ربط مجلد كامل", titleEn: "Link a whole folder", descAr: "يقرأ مجلدًا كاملًا من جهازك ويحفظ صلاحية الوصول في IndexedDB.", descEn: "Reads a whole folder and stores the access grant in IndexedDB.", color: "from-rose-500/30 to-pink-500/10" },
  { id: "stream", icon: Globe, titleAr: "رابط بث خارجي", titleEn: "External stream URL", descAr: "أضف رابط HLS / DASH / MP4 مباشر أو مقطعًا من منصة مدعومة.", descEn: "Add an HLS / DASH / direct MP4 link.", color: "from-purple-500/30 to-fuchsia-500/10" },
];

export function ImportDialog() {
  const {
    importModalOpen,
    setImportModalOpen,
    importFiles,
    linkFilesDirect,
    linkDeviceFolder,
    addStreamUrl,
    folders,
    selectedFolderId,
    playback,
    isImporting,
  } = useMediaStore();

  const isAr = playback.language === "ar";
  const [dest, setDest] = useState<Destination>("indexeddb");
  const [picked, setPicked] = useState<File[]>([]);
  const [folderId, setFolderId] = useState<string>("");
  const [dragging, setDragging] = useState(false);
  const [streamTitle, setStreamTitle] = useState("");
  const [streamUrl, setStreamUrl] = useState("");
  const [streamCat, setStreamCat] = useState<"video" | "audio">("video");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (importModalOpen) {
      setFolderId(selectedFolderId || "");
      setPicked([]);
    }
  }, [importModalOpen, selectedFolderId]);

  const totalBytes = useMemo(() => picked.reduce((a, f) => a + f.size, 0), [picked]);
  const supported = {
    opfs: isOpfsSupported(),
    direct: isSingleFilePickerSupported(),
    folder: isFileSystemAccessSupported(),
  };

  const addFiles = (list: FileList | File[] | null) => {
    if (!list) return;
    const arr = Array.from(list);
    setPicked((prev) => {
      const seen = new Set(prev.map((f) => `${f.name}:${f.size}`));
      return [...prev, ...arr.filter((f) => !seen.has(`${f.name}:${f.size}`))];
    });
  };

  const startImport = async () => {
    if (picked.length === 0) return;
    const ok = await importFiles(picked, dest === "opfs" ? "opfs" : dest === "vault" ? "vault" : "indexeddb", folderId || null);
    if (ok >= 0) {
      setPicked([]);
      setImportModalOpen(false);
    }
  };

  if (!importModalOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        key="import-backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[120] flex items-center justify-center bg-black/70 p-3 backdrop-blur-md"
        onClick={() => !isImporting && setImportModalOpen(false)}
      >
        <motion.div
          initial={{ scale: 0.94, opacity: 0, y: 14 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.94, opacity: 0 }}
          transition={{ type: "spring", stiffness: 260, damping: 26 }}
          onClick={(e) => e.stopPropagation()}
          className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-white/15 bg-[#121317]/97 text-white shadow-2xl"
        >
          <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
            <div>
              <h2 className="text-base font-bold">{isAr ? "استيراد الملفات وربطها" : "Import & link files"}</h2>
              <p className="text-[11px] text-white/50">
                {isAr ? "اختر وجهة التخزين أولًا، ثم اختر الملفات الفعلية من جهازك." : "Choose a storage destination, then pick your real files."}
              </p>
            </div>
            <button type="button" onClick={() => setImportModalOpen(false)} className="rounded-full p-2 text-white/60 hover:bg-white/10 hover:text-white">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid flex-1 grid-cols-1 gap-0 overflow-hidden md:grid-cols-[1.1fr_1fr]">
            {/* Destinations */}
            <div className="grid max-h-[62vh] grid-cols-1 gap-2 overflow-y-auto border-b border-white/10 p-4 md:border-b-0 md:border-e">
              {DESTINATIONS.map((d) => {
                const Icon = d.icon;
                const disabled =
                  (d.id === "opfs" && !supported.opfs) ||
                  (d.id === "direct" && !supported.direct) ||
                  (d.id === "folder" && !supported.folder);
                const active = dest === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => setDest(d.id)}
                    className={`group flex items-start gap-3 rounded-2xl border p-3 text-start transition ${
                      active ? "border-sky-400/70 bg-gradient-to-br " + d.color : "border-white/10 bg-white/[0.03] hover:border-white/25"
                    } ${disabled ? "cursor-not-allowed opacity-40" : ""}`}
                  >
                    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${active ? "bg-white text-black" : "bg-white/10 text-white/80"}`}>
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-xs font-bold">{isAr ? d.titleAr : d.titleEn}</span>
                      <span className="mt-0.5 block text-[10.5px] leading-relaxed text-white/55">{isAr ? d.descAr : d.descEn}</span>
                      {disabled && <span className="mt-1 block text-[10px] text-amber-300">{isAr ? "غير مدعوم في هذا المتصفح" : "Not supported in this browser"}</span>}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Source picker */}
            <div className="flex max-h-[62vh] flex-col gap-3 overflow-y-auto p-4">
              {dest === "stream" ? (
                <div className="space-y-3">
                  <input value={streamTitle} onChange={(e) => setStreamTitle(e.target.value)} placeholder={isAr ? "عنوان المقطع" : "Title"} className="w-full rounded-xl border border-white/12 bg-black/40 px-3 py-2 text-sm outline-none focus:border-sky-400" />
                  <input dir="ltr" value={streamUrl} onChange={(e) => setStreamUrl(e.target.value)} placeholder="https://..." className="w-full rounded-xl border border-white/12 bg-black/40 px-3 py-2 text-sm outline-none focus:border-sky-400" />
                  <div className="flex gap-2">
                    {(["video", "audio"] as const).map((c) => (
                      <button key={c} type="button" onClick={() => setStreamCat(c)} className={`flex-1 rounded-xl border py-2 text-xs ${streamCat === c ? "border-sky-400 bg-sky-500/20" : "border-white/10 bg-white/5"}`}>
                        {c === "video" ? (isAr ? "فيديو" : "Video") : isAr ? "صوت" : "Audio"}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={!streamUrl.trim()}
                    onClick={async () => {
                      await addStreamUrl(streamTitle.trim() || streamUrl, streamUrl.trim(), streamCat);
                      setStreamUrl("");
                      setStreamTitle("");
                      setImportModalOpen(false);
                    }}
                    className="w-full rounded-xl bg-sky-500 py-2.5 text-sm font-bold disabled:opacity-40"
                  >
                    {isAr ? "إضافة الرابط إلى المكتبة" : "Add link to library"}
                  </button>
                </div>
              ) : dest === "folder" ? (
                <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-white/15 p-8 text-center">
                  <FolderOpen className="h-10 w-10 text-rose-300" />
                  <p className="text-sm">{isAr ? "اختر مجلدًا من جهازك وسيُقرأ بالكامل دون نسخ" : "Pick a folder; it is read in place without copying"}</p>
                  <button type="button" onClick={() => void linkDeviceFolder()} className="rounded-xl bg-white px-4 py-2 text-xs font-bold text-black">
                    {isAr ? "اختيار المجلد" : "Choose folder"}
                  </button>
                </div>
              ) : dest === "direct" ? (
                <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-white/15 p-8 text-center">
                  <Link2 className="h-10 w-10 text-amber-300" />
                  <p className="text-sm">{isAr ? "اختر ملفات من جهازك — يُربط كل ملف مباشرة بدون نسخ" : "Pick files — each is linked directly without copying"}</p>
                  <button
                    type="button"
                    disabled={isImporting}
                    onClick={async () => {
                      const n = await linkFilesDirect(folderId || null);
                      if (n > 0) setImportModalOpen(false);
                    }}
                    className="rounded-xl bg-white px-4 py-2 text-xs font-bold text-black disabled:opacity-40"
                  >
                    {isAr ? "اختيار الملفات" : "Choose files"}
                  </button>
                </div>
              ) : (
                <>
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragging(true);
                    }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragging(false);
                      addFiles(e.dataTransfer.files);
                    }}
                    onClick={() => inputRef.current?.click()}
                    className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-6 text-center transition ${
                      dragging ? "border-sky-400 bg-sky-500/10" : "border-white/15 hover:border-white/30"
                    }`}
                  >
                    <FileUp className="h-8 w-8 text-sky-300" />
                    <p className="text-sm font-semibold">{isAr ? "اسحب الملفات هنا أو اضغط للاختيار" : "Drop files here or click to choose"}</p>
                    <p className="text-[10.5px] text-white/45">{isAr ? "صوت · فيديو · صور · PDF · Word · Excel · نصوص · أي نوع" : "Audio · video · images · PDF · Word · Excel · text · any type"}</p>
                    <input ref={inputRef} type="file" multiple className="hidden" onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-white/60">
                    <span>{isAr ? `${picked.length} ملف محدد` : `${picked.length} selected`}</span>
                    <span className="font-mono">{formatBytes(totalBytes)}</span>
                  </div>

                  <div className="min-h-[120px] flex-1 space-y-1 overflow-y-auto rounded-2xl border border-white/10 bg-black/25 p-2">
                    {picked.length === 0 && <p className="p-4 text-center text-[11px] text-white/35">{isAr ? "لم تُختر ملفات بعد" : "No files selected"}</p>}
                    {picked.map((f, i) => (
                      <div key={`${f.name}-${i}`} className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-[11px] hover:bg-white/5">
                        <span className="min-w-0 truncate">{f.name}</span>
                        <span className="flex shrink-0 items-center gap-2 font-mono text-white/50">
                          {formatBytes(f.size)}
                          <button type="button" onClick={() => setPicked((p) => p.filter((_, idx) => idx !== i))} className="text-white/40 hover:text-rose-300">
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="flex gap-2">
                    <select value={folderId} onChange={(e) => setFolderId(e.target.value)} className="flex-1 rounded-xl border border-white/12 bg-black/40 px-3 py-2 text-xs outline-none">
                      <option value="">{isAr ? "بدون مجلد (المكتبة)" : "No folder (Library)"}</option>
                      {folders.filter((f) => !f.isSystem).map((f) => (
                        <option key={f.id} value={f.id}>{f.name}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={picked.length === 0 || isImporting}
                      onClick={() => void startImport()}
                      className="flex items-center gap-1.5 rounded-xl bg-sky-500 px-4 py-2 text-xs font-bold text-white disabled:opacity-40"
                    >
                      {isImporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                      {isAr ? "بدء الاستيراد" : "Start import"}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
