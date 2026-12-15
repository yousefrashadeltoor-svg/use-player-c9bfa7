"use client";

import React, { useMemo } from "react";
import { motion } from "framer-motion";
import { Calendar, Heart, Maximize2, Sparkles, Wand2 } from "lucide-react";
import type { MediaFileItem } from "@/lib/types";
import { useMediaStore } from "@/store/use-media-store";

interface MemoriesGalleryProps {
  images: MediaFileItem[];
}

export function MemoriesGallery({ images }: MemoriesGalleryProps) {
  const { playback, setLightboxMediaId, toggleFavorite, setStudioMediaId, setActiveTab } = useMediaStore();
  const isAr = playback.language === "ar";

  const groups = useMemo(() => {
    const map = new Map<string, MediaFileItem[]>();
    const sorted = [...images].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    for (const img of sorted) {
      const d = new Date(img.createdAt);
      const label = d.toLocaleDateString(isAr ? "ar-EG" : "en-US", { year: "numeric", month: "long" });
      const arr = map.get(label) || [];
      arr.push(img);
      map.set(label, arr);
    }
    return Array.from(map.entries());
  }, [images, isAr]);

  if (images.length === 0) {
    return (
      <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-12 text-center">
        <Sparkles className="mx-auto h-10 w-10 text-amber-300/70 mb-3" />
        <p className="text-white/80 font-semibold">
          {isAr ? "معرض الذكريات بانتظار صورك" : "Your Memories Gallery awaits your photos"}
        </p>
        <p className="text-xs text-white/45 mt-1">
          {isAr ? "استورد صورك أو اربط مجلد الصور ليتم تنظيمها كألبوم ذكريات زمني." : "Import or link photos to curate them into a chronological memory timeline."}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Featured Memory Hero */}
      {images[0] && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative overflow-hidden rounded-3xl border border-white/12 bg-black/50 h-[260px] sm:h-[320px] group cursor-pointer"
          onClick={() => setLightboxMediaId(images[0].id)}
        >
          {images[0].coverUrl && (
            <img
              src={images[0].coverUrl}
              alt={images[0].title}
              className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
          <div className="absolute bottom-5 inset-x-5 flex items-end justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-200 backdrop-blur-md">
                <Sparkles className="h-3 w-3" />
                {isAr ? "أحدث ذكرى مميزة" : "Featured Memory"}
              </span>
              <h3 className="mt-2 text-xl sm:text-2xl font-bold text-white">{images[0].title}</h3>
              <p className="text-xs text-white/60 mt-0.5 flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                {new Date(images[0].createdAt).toLocaleDateString(isAr ? "ar-EG" : "en-US", {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })}
              </p>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setStudioMediaId(images[0].id);
                setActiveTab("studio");
              }}
              className="rounded-xl border border-white/20 bg-white/15 px-3 py-2 text-xs font-medium text-white backdrop-blur-md hover:bg-white/25 transition flex items-center gap-1.5"
            >
              <Wand2 className="h-3.5 w-3.5" />
              {isAr ? "تعديل بالفلاتر" : "Edit Filters"}
            </button>
          </div>
        </motion.div>
      )}

      {/* Timeline Groups */}
      {groups.map(([label, items]) => (
        <section key={label} className="space-y-3">
          <div className="flex items-center justify-between border-b border-white/10 pb-2">
            <h4 className="text-base font-bold text-white flex items-center gap-2">
              <Calendar className="h-4 w-4 text-sky-400" />
              {label}
            </h4>
            <span className="text-xs text-white/45">{items.length} {isAr ? "صورة" : "photos"}</span>
          </div>

          <div className="columns-2 sm:columns-3 lg:columns-4 gap-3 space-y-3">
            {items.map((img, i) => (
              <motion.div
                key={img.id}
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: Math.min(i * 0.03, 0.25) }}
                onClick={() => setLightboxMediaId(img.id)}
                className="break-inside-avoid relative overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04] group cursor-pointer"
              >
                {img.coverUrl ? (
                  <img
                    src={img.coverUrl}
                    alt={img.title}
                    loading="lazy"
                    className="w-full h-auto object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div className="aspect-square flex items-center justify-center text-white/30 text-xs">{img.extension}</div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity p-2.5 flex flex-col justify-between">
                  <div className="flex justify-end gap-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void toggleFavorite(img);
                      }}
                      className="rounded-lg bg-black/55 p-1.5 backdrop-blur-md text-white hover:scale-110 transition"
                    >
                      <Heart className={`h-3.5 w-3.5 ${img.isFavorite ? "fill-rose-500 text-rose-500" : ""}`} />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setStudioMediaId(img.id);
                        setActiveTab("studio");
                      }}
                      className="rounded-lg bg-black/55 p-1.5 backdrop-blur-md text-white hover:scale-110 transition"
                    >
                      <Wand2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setLightboxMediaId(img.id);
                      }}
                      className="rounded-lg bg-black/55 p-1.5 backdrop-blur-md text-white hover:scale-110 transition"
                    >
                      <Maximize2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-white truncate">{img.title}</p>
                    <p className="text-[10px] text-white/60">
                      {new Date(img.createdAt).toLocaleDateString(isAr ? "ar-EG" : "en-US")}
                    </p>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
