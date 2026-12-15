"use client";

import React, { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Accessibility,
  AlertTriangle,
  Check,
  Film,
  Globe,
  HardDrive,
  Info,
  Languages,
  Music2,
  Palette,
  Play,
  Settings,
  Sparkles,
  Gauge,
  Monitor,
  Wifi,
} from "lucide-react";
import { toast } from "sonner";
import { useMediaStore } from "@/store/use-media-store";
import {
  APP_THEMES,
  COLOR_MIXES,
  MUSIC_SKINS,
  PROGRESS_BAR_STYLES,
  VISUALIZER_STYLES,
} from "@/lib/themes-catalog";
import { GALLERY_TEMPLATE, MUSIC_TEMPLATE, VIDEO_TEMPLATES } from "@/lib/templates-catalog";
import { DangerZone } from "./danger-zone";
import { StorageSettingsView } from "@/components/views/media-extra-views";
import { formatBytes } from "@/lib/utils";

type Section = "general" | "appearance" | "music" | "video" | "playback" | "storage" | "danger" | "about";

export function SettingsPage() {
  const { playback, updatePlayback, media, setActiveTab } = useMediaStore();
  const isAr = playback.language === "ar";
  const [section, setSection] = useState<Section>("general");
  const [query, setQuery] = useState("");

  const sections: Array<{ id: Section; icon: React.ComponentType<{ className?: string }>; ar: string; en: string; danger?: boolean }> = [
    { id: "general", icon: Settings, ar: "الإعدادات العامة", en: "General" },
    { id: "appearance", icon: Palette, ar: "المظهر والثيمات", en: "Appearance & Themes" },
    { id: "music", icon: Music2, ar: "قوالب مشغل الموسيقى", en: "Music Templates" },
    { id: "video", icon: Film, ar: "قوالب مشغل الفيديو (30)", en: "Video Templates (30)" },
    { id: "playback", icon: Gauge, ar: "التشغيل والإيماءات", en: "Playback & Gestures" },
    { id: "storage", icon: HardDrive, ar: "التخزين والاستيراد", en: "Storage & Import" },
    { id: "danger", icon: AlertTriangle, ar: "الإعدادات الخطرة", en: "Danger Zone", danger: true },
    { id: "about", icon: Info, ar: "حول التطبيق", en: "About USE PLAYER" },
  ];

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return sections;
    return sections.filter((s) => (isAr ? s.ar : s.en).toLowerCase().includes(q));
  }, [query, isAr]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[260px_1fr]">
      <aside className="space-y-3 lg:sticky lg:top-24 lg:self-start">
        <div className="flex items-center gap-2.5 px-1">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-indigo-500">
            <Settings className="h-4.5 w-4.5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black">{isAr ? "الإعدادات" : "Settings"}</h1>
            <p className="text-[11px] text-white/45">USE PLAYER · Joseph MR</p>
          </div>
        </div>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={isAr ? "ابحث في الإعدادات..." : "Search settings..."}
          className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs outline-none focus:border-sky-400"
        />
        <nav className="flex gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
          {visible.map((s) => {
            const Icon = s.icon;
            const active = section === s.id;
            return (
              <motion.button
                key={s.id}
                type="button"
                whileHover={{ x: isAr ? -3 : 3 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => setSection(s.id)}
                className={`relative flex shrink-0 items-center gap-2.5 overflow-hidden rounded-xl px-3 py-2.5 text-start text-xs font-medium transition-colors ${
                  active ? "text-white" : s.danger ? "text-rose-300/80 hover:bg-rose-500/10" : "text-white/60 hover:bg-white/5 hover:text-white"
                }`}
              >
                {active && <motion.span layoutId="settings-active" className={`absolute inset-0 rounded-xl ring-1 ${s.danger ? "bg-rose-500/20 ring-rose-400/40" : "bg-white/10 ring-white/15"}`} transition={{ type: "spring", stiffness: 380, damping: 30 }} />}
                <Icon className="relative h-4 w-4" />
                <span className="relative whitespace-nowrap">{isAr ? s.ar : s.en}</span>
              </motion.button>
            );
          })}
        </nav>
      </aside>

      <div className="min-w-0">
        <AnimatePresence mode="wait">
          <motion.div key={section} initial={{ opacity: 0, x: isAr ? -16 : 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: isAr ? 16 : -16 }} transition={{ duration: 0.22 }} className="space-y-5">
            {section === "general" && (
              <Card title={isAr ? "عام" : "General"} subtitle={isAr ? "اللغة والاسم والسلوك العام" : "Language, name and general behaviour"}>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label={isAr ? "لغة الواجهة واتجاهها" : "Interface language"} icon={Languages}>
                    <Segmented
                      value={playback.language}
                      options={[{ v: "ar", l: "العربية (RTL)" }, { v: "en", l: "English (LTR)" }]}
                      onChange={(v) => updatePlayback({ language: v as "ar" | "en" }, true)}
                    />
                  </Field>
                  <Field label={isAr ? "الاسم المعروض" : "Display name"} icon={Sparkles}>
                    <input value={playback.userName} onChange={(e) => updatePlayback({ userName: e.target.value })} className="w-full rounded-xl border border-white/12 bg-black/40 px-3 py-2 text-sm outline-none focus:border-sky-400" />
                  </Field>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <Toggle label={isAr ? "تفعيل الحركات والأنيميشن" : "Enable animations"} value={playback.animationsEnabled} onChange={(v) => updatePlayback({ animationsEnabled: v }, true)} />
                  <Toggle label={isAr ? "تقليل الحركة (إمكانية الوصول)" : "Reduced motion"} value={playback.reducedMotion} onChange={(v) => updatePlayback({ reducedMotion: v }, true)} />
                  <Toggle label={isAr ? "وضع Thinking لـ Polar AI افتراضيًا" : "Polar AI Thinking by default"} value={playback.aiThinkingMode} onChange={(v) => updatePlayback({ aiThinkingMode: v }, true)} />
                  <Toggle label={isAr ? "الحفظ التلقائي للتخزين المؤقت" : "Auto offline cache"} value={playback.offlineAutoCache} onChange={(v) => updatePlayback({ offlineAutoCache: v }, true)} />
                </div>
              </Card>
            )}

            {section === "appearance" && (
              <>
                <Card title={isAr ? "الثيمات الجذرية" : "Full app themes"} subtitle={isAr ? "كل ثيم يغيّر الواجهة كاملة. اضغط الكارت لتطبيقه، والمعاينة تمثل المظهر الفعلي." : "Each theme changes the whole interface. Preview shows the real look."}>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    {APP_THEMES.map((th) => {
                      const active = playback.appTheme === th.id;
                      return (
                        <ThemeCard key={th.id} active={active} onClick={() => updatePlayback({ appTheme: th.id, colorMix: th.defaultMix }, true)} title={isAr ? th.nameAr : th.nameEn} desc={isAr ? th.descAr : th.descEn}>
                          <div className="relative h-32 overflow-hidden rounded-xl border border-white/12 p-2.5" style={{ background: th.previewGradient }}>
                            <div className="flex h-full gap-2">
                              <div className="flex w-1/4 flex-col gap-1.5 rounded-lg bg-black/30 p-1.5">
                                {[0, 1, 2, 3].map((i) => <span key={i} className="h-1.5 rounded-full bg-white/35" />)}
                              </div>
                              <div className="flex flex-1 flex-col justify-between">
                                <div className="grid grid-cols-2 gap-1.5">
                                  <span className="h-10 rounded-lg bg-white/15" />
                                  <span className="h-10 rounded-lg bg-white/10" />
                                </div>
                                <div className="flex items-center gap-2">
                                  <span className="h-7 w-7 rounded-md bg-white/25" />
                                  <div className="flex-1 space-y-1"><span className="block h-1.5 w-3/4 rounded bg-white/70" /><span className="block h-1 w-1/2 rounded bg-white/40" /></div>
                                </div>
                              </div>
                            </div>
                            {active && <span className="absolute end-2 top-2 rounded-full bg-sky-400 p-1"><Check className="h-3 w-3 text-black" /></span>}
                          </div>
                        </ThemeCard>
                      );
                    })}
                  </div>
                </Card>

                <Card title={isAr ? "ميكسات الألوان" : "Color mixes"} subtitle={isAr ? "ألوان متناسقة تُطبَّق فوق أي ثيم" : "Harmonious palettes applied over any theme"}>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {COLOR_MIXES.map((mix) => (
                      <ThemeCard key={mix.id} active={playback.colorMix === mix.id} onClick={() => updatePlayback({ colorMix: mix.id }, true)} title={isAr ? mix.nameAr : mix.nameEn}>
                        <div className="h-20 rounded-xl border border-white/12 p-2" style={{ background: `linear-gradient(135deg, ${mix.surface}, ${mix.primary}55, ${mix.secondary}66)` }}>
                          <div className="flex gap-1">
                            <span className="h-3 w-3 rounded-full" style={{ background: mix.primary }} />
                            <span className="h-3 w-3 rounded-full" style={{ background: mix.secondary }} />
                            <span className="h-3 w-3 rounded-full" style={{ background: mix.accent }} />
                          </div>
                          <div className="mt-6 h-1.5 w-full overflow-hidden rounded-full bg-black/35"><div className="h-full w-3/5 rounded-full" style={{ background: `linear-gradient(90deg, ${mix.primary}, ${mix.accent})` }} /></div>
                        </div>
                      </ThemeCard>
                    ))}
                  </div>
                </Card>

                <Card title={isAr ? "البصريات والمشغل" : "Visualizers & progress"} subtitle={isAr ? "شكل المشغل الموسيقي والأسطوانة وشريط التقدم" : "Music visual style, vinyl and progress bar"}>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {VISUALIZER_STYLES.map((v) => (
                      <ThemeCard key={v.id} active={playback.visualizerStyle === v.id} onClick={() => updatePlayback({ visualizerStyle: v.id }, true)} title={isAr ? v.nameAr : v.nameEn} desc={v.descAr}>
                        <div className="flex h-20 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-black/50">
                          {v.id === "vinyl" ? <div className="h-14 w-14 animate-spin rounded-full border-4 border-zinc-700 bg-zinc-900" style={{ animationDuration: "6s" }} /> : v.id === "orb" ? <div className="h-12 w-12 rounded-full border-2 border-sky-400 shadow-[0_0_24px_rgba(56,189,248,0.6)]" /> : <div className="flex h-10 items-end gap-1">{[35, 70, 95, 55, 85, 45].map((h, i) => <div key={i} className="w-2 rounded-full bg-gradient-to-t from-sky-500 to-cyan-200" style={{ height: `${h}%` }} />)}</div>}
                        </div>
                      </ThemeCard>
                    ))}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {PROGRESS_BAR_STYLES.map((p) => (
                      <button key={p.id} type="button" onClick={() => updatePlayback({ progressBarStyle: p.id }, true)} className={`rounded-xl border px-3 py-1.5 text-xs ${playback.progressBarStyle === p.id ? "border-sky-400 bg-sky-500/20" : "border-white/10 bg-white/5 text-white/70"}`}>{isAr ? p.nameAr : p.nameEn}</button>
                    ))}
                  </div>
                </Card>
              </>
            )}

            {section === "music" && (
              <Card title={isAr ? "قوالب مشغل الموسيقى" : "Music player templates"} subtitle={isAr ? "القالب المرجعي يعمل كما هو داخل التطبيق. اضغط «تطبيق» لاستخدامه في تبويب المشغل." : "Reference template runs as-is inside the player tab. Click apply to use it."}>
                <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                  <TemplateCard
                    title={isAr ? MUSIC_TEMPLATE.name : "Reference Music Player (Music Player Templates)"}
                    active={playback.musicSkin === MUSIC_TEMPLATE.id}
                    onApply={() => { updatePlayback({ musicSkin: MUSIC_TEMPLATE.id }, true); toast.success(isAr ? "تم تطبيق القالب المرجعي" : "Reference template applied"); }}
                    src={MUSIC_TEMPLATE.path}
                    aspect="aspect-[16/10]"
                  />
                  {MUSIC_SKINS.map((sk) => (
                    <ThemeCard key={sk.id} active={playback.musicSkin === sk.id} onClick={() => updatePlayback({ musicSkin: sk.id }, true)} title={isAr ? sk.nameAr : sk.nameEn} desc={sk.source}>
                      <div className="flex h-28 items-center gap-3 rounded-xl border border-white/12 p-3" style={{ background: sk.previewBg }}>
                        <div className={`h-16 w-16 shrink-0 overflow-hidden border border-white/20 ${sk.layout === "vinyl" ? "rounded-full" : "rounded-xl"}`}><img src="/images/album-art.png" alt="" className="h-full w-full object-cover" /></div>
                        <div className="flex-1 space-y-2"><span className="block h-2 w-full rounded-full" style={{ background: sk.accent }} /><span className="block h-1.5 w-2/3 rounded-full bg-white/40" /><span className="block h-1.5 w-1/3 rounded-full bg-white/25" /></div>
                      </div>
                    </ThemeCard>
                  ))}
                </div>
              </Card>
            )}

            {section === "video" && (
              <Card title={isAr ? `قوالب مشغل الفيديو (${VIDEO_TEMPLATES.length})` : `Video player templates (${VIDEO_TEMPLATES.length})`} subtitle={isAr ? "كل قالب يظهر بشكله الحقيقي كمعاينة حية. عند التطبيق يشغّل ملفك الفعلي داخل نفس القالب." : "Each template is shown live. Applying it plays your real file inside that exact template."}>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {VIDEO_TEMPLATES.map((t) => (
                    <TemplateCard
                      key={t.id}
                      title={t.name}
                      subtitle={t.family}
                      active={playback.videoSkin === t.id}
                      onApply={() => { updatePlayback({ videoSkin: t.id }, true); toast.success(isAr ? `تم تطبيق ${t.name}` : `Applied ${t.name}`); }}
                      src={t.path}
                      aspect="aspect-video"
                      scaled
                    />
                  ))}
                </div>
                <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-bold">{isAr ? "قالب معرض الذكريات المرجعي" : "Reference Memories gallery"}</span>
                    <button type="button" onClick={() => setActiveTab("images")} className="rounded-lg bg-white/10 px-2.5 py-1 text-[11px] hover:bg-white/15">{isAr ? "فتح الصور" : "Open Images"}</button>
                  </div>
                  <iframe src={GALLERY_TEMPLATE.path} title="Memories" className="h-[420px] w-full rounded-xl border border-white/10 bg-black" loading="lazy" />
                </div>
              </Card>
            )}

            {section === "playback" && (
              <Card title={isAr ? "التشغيل والإيماءات" : "Playback & gestures"} subtitle={isAr ? "التحكم في الفيديو والموسيقى" : "Video and music control"}>
                <div className="grid gap-2 sm:grid-cols-2">
                  <Toggle label={isAr ? "إيماءات مشغل الفيديو" : "Video gestures"} value={playback.gesturesEnabled} onChange={(v) => updatePlayback({ gesturesEnabled: v }, true)} />
                  <Toggle label={isAr ? "الإضاءة المحيطية" : "Edge lighting"} value={playback.edgeLighting} onChange={(v) => updatePlayback({ edgeLighting: v }, true)} />
                </div>
                <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-xs leading-relaxed text-white/70">
                  <p className="mb-1.5 font-bold text-white">{isAr ? "إيماءات الفيديو" : "Video gestures"}</p>
                  <p>• {isAr ? "سحب أفقي: تقديم وترجيع دقيق." : "Horizontal swipe: precise seek."}</p>
                  <p>• {isAr ? "سحب رأسي يمينًا: صوت الفيديو فقط (مستقل عن الموسيقى)." : "Right vertical swipe: video volume only."}</p>
                  <p>• {isAr ? "سحب رأسي يسارًا: السطوع." : "Left vertical swipe: brightness."}</p>
                  <p>• {isAr ? "نقر مزدوج متتالي: ±10 ثوانٍ تراكميًا." : "Repeated double tap: cumulative ±10s."}</p>
                </div>
              </Card>
            )}

            {section === "storage" && (
              <div className="space-y-4">
                <Card title={isAr ? "التخزين والاستيراد" : "Storage & import"} subtitle={isAr ? "الاستيراد الفعلي وإدارة الصلاحيات" : "Real import & permission management"}>
                  <p className="text-xs text-white/60">{isAr ? "يمكنك الاستيراد إلى IndexedDB أو OPFS أو مخزن التطبيق، أو الربط المباشر بالملفات والمجلدات بدون نسخ من زر «استيراد» في الأعلى." : "Import to IndexedDB, OPFS or the app vault, or link files/folders directly from the Import button."}</p>
                </Card>
                <StorageSettingsView />
              </div>
            )}

            {section === "danger" && (
              <Card title={isAr ? "الإعدادات الخطرة" : "Danger zone"} subtitle={isAr ? "تصفح وحذف كل البيانات المخزنة في جميع أنواع التخزين" : "Browse and delete all stored data across storage types"} danger>
                <DangerZone />
              </Card>
            )}

            {section === "about" && <AboutCard media={media} isAr={isAr} />}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

function AboutCard({ media, isAr }: { media: ReturnType<typeof useMediaStore.getState>["media"]; isAr: boolean }) {
  const [estimate, setEstimate] = useState<{ usage: number; quota: number } | null>(null);
  const [sw, setSw] = useState("—");
  useEffect(() => {
    navigator.storage?.estimate?.().then((e) => setEstimate({ usage: e.usage || 0, quota: e.quota || 0 })).catch(() => {});
    navigator.serviceWorker?.getRegistration?.().then((r) => setSw(r ? (r.active ? "active" : "installing") : "not registered"));
  }, []);
  const byType = (cat: string) => media.filter((m) => !m.isTrashed && m.category === cat);
  const byMode = (mode: string) => media.filter((m) => !m.isTrashed && m.storageMode === mode).length;
  const rows: Array<[string, string]> = [
    [isAr ? "اسم التطبيق" : "App name", "USE PLAYER"],
    [isAr ? "المطور" : "Developer", "Joseph MR"],
    [isAr ? "الإصدار" : "Version", "2.0.0"],
    [isAr ? "رابط التطبيق الحالي" : "Current app URL", typeof window !== "undefined" ? window.location.href : "—"],
    [isAr ? "البروتوكول" : "Protocol", typeof window !== "undefined" ? window.location.protocol : "—"],
    [isAr ? "حالة الاتصال" : "Connectivity", typeof navigator !== "undefined" && navigator.onLine ? "online" : "offline"],
    [isAr ? "Service Worker" : "Service Worker", sw],
    [isAr ? "المساحة المستخدمة" : "Storage used", estimate ? `${formatBytes(estimate.usage)} / ${formatBytes(estimate.quota)}` : "—"],
    [isAr ? "عناصر المكتبة" : "Library items", String(media.filter((m) => !m.isTrashed).length)],
    [isAr ? "حسب النوع" : "By type", `${isAr ? "صوت" : "audio"} ${byType("audio").length} · ${isAr ? "فيديو" : "video"} ${byType("video").length} · ${isAr ? "صور" : "images"} ${byType("image").length} · ${isAr ? "مستندات" : "docs"} ${byType("document").length}`],
    [isAr ? "حسب التخزين" : "By storage", `IndexedDB ${byMode("indexeddb")} · OPFS ${byMode("opfs")} · ${isAr ? "مخزن" : "vault"} ${byMode("vault")} · ${isAr ? "مرتبط" : "linked"} ${byMode("local-handle") + byMode("local-file")} · ${isAr ? "بث" : "stream"} ${byMode("stream")}`],
  ];
  return (
    <Card title={isAr ? "حول التطبيق" : "About"} subtitle={isAr ? "معلومات التطبيق والاستضافة والبيانات" : "App, hosting and data information"}>
      <div className="flex flex-col items-center gap-3 py-4 text-center">
        <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-sky-400 via-indigo-500 to-cyan-300 shadow-[0_0_50px_rgba(56,189,248,0.35)]"><Music2 className="h-9 w-9 text-white" /></div>
        <h2 className="text-2xl font-black tracking-tight">USE PLAYER</h2>
        <p className="text-sm font-semibold text-sky-300">Developed by Joseph MR</p>
      </div>
      <div className="divide-y divide-white/8 overflow-hidden rounded-2xl border border-white/10">
        {rows.map(([k, v]) => (
          <div key={k} className="grid grid-cols-1 gap-1 bg-black/20 px-4 py-2.5 text-xs sm:grid-cols-[180px_1fr]">
            <span className="text-white/50">{k}</span>
            <span className="break-all font-mono text-white/90" dir="ltr">{v}</span>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-2 pt-2 text-[11px] text-white/50">
        <span className="inline-flex items-center gap-1"><Monitor className="h-3 w-3" /> Web</span>
        <span className="inline-flex items-center gap-1"><Wifi className="h-3 w-3" /> Offline-first</span>
        <span className="inline-flex items-center gap-1"><Globe className="h-3 w-3" /> Next.js 16 · React 19 · PostgreSQL</span>
      </div>
    </Card>
  );
}

function Card({ title, subtitle, children, danger }: { title: string; subtitle?: string; children: React.ReactNode; danger?: boolean }) {
  return (
    <section className={`space-y-4 rounded-3xl border p-5 sm:p-6 ${danger ? "border-rose-500/25 bg-rose-950/15" : "border-white/10 bg-white/[0.035]"}`}>
      <header>
        <h2 className="text-base font-bold">{title}</h2>
        {subtitle && <p className="mt-0.5 text-xs text-white/50">{subtitle}</p>}
      </header>
      {children}
    </section>
  );
}

function Field({ label, icon: Icon, children }: { label: string; icon?: React.ComponentType<{ className?: string }>; children: React.ReactNode }) {
  return (
    <div className="space-y-2 rounded-2xl border border-white/10 bg-black/20 p-3.5">
      <label className="flex items-center gap-1.5 text-xs font-semibold text-white/80">{Icon && <Icon className="h-3.5 w-3.5 text-sky-400" />}{label}</label>
      {children}
    </div>
  );
}

function Segmented({ value, options, onChange }: { value: string; options: Array<{ v: string; l: string }>; onChange: (v: string) => void }) {
  return (
    <div className="flex gap-2">
      {options.map((o) => (
        <button key={o.v} type="button" onClick={() => onChange(o.v)} className={`flex-1 rounded-xl border py-2 text-xs font-bold transition ${value === o.v ? "border-sky-400 bg-sky-500/20" : "border-white/10 bg-black/30 text-white/60"}`}>{o.l}</button>
      ))}
    </div>
  );
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" onClick={() => onChange(!value)} className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-medium transition ${value ? "border-sky-400/40 bg-sky-500/10 text-white" : "border-white/10 bg-white/[0.03] text-white/60"}`}>
      <span>{label}</span>
      <span className={`flex h-5 w-9 items-center rounded-full p-0.5 transition ${value ? "justify-end bg-sky-400" : "justify-start bg-white/20"}`}><span className="h-4 w-4 rounded-full bg-white shadow" /></span>
    </button>
  );
}

function ThemeCard({ active, onClick, title, desc, children }: { active: boolean; onClick: () => void; title: string; desc?: string; children: React.ReactNode }) {
  return (
    <motion.button type="button" whileHover={{ y: -3 }} whileTap={{ scale: 0.98 }} onClick={onClick} className={`rounded-2xl border p-2.5 text-start transition ${active ? "border-sky-400 bg-sky-500/10 ring-1 ring-sky-400/40" : "border-white/10 bg-white/[0.03] hover:border-white/25"}`}>
      <div className="mb-2">{children}</div>
      <p className="truncate text-xs font-bold">{title}</p>
      {desc && <p className="mt-0.5 line-clamp-2 text-[10px] text-white/50">{desc}</p>}
    </motion.button>
  );
}

function TemplateCard({ title, subtitle, src, active, onApply, aspect, scaled }: { title: string; subtitle?: string; src: string; active: boolean; onApply: () => void; aspect: string; scaled?: boolean }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <div className={`overflow-hidden rounded-2xl border bg-black/40 ${active ? "border-sky-400 ring-1 ring-sky-400/40" : "border-white/10"}`}>
      <div className={`relative ${aspect} overflow-hidden bg-black`}>
        <iframe
          src={src}
          title={title}
          loading="lazy"
          onLoad={() => setLoaded(true)}
          tabIndex={-1}
          className={`pointer-events-none border-0 ${scaled ? "absolute left-0 top-0 h-[200%] w-[200%] origin-top-left scale-50" : "h-full w-full"}`}
        />
        {!loaded && <div className="absolute inset-0 flex items-center justify-center text-[11px] text-white/40">…</div>}
        {active && <span className="absolute end-2 top-2 rounded-full bg-sky-400 p-1"><Check className="h-3 w-3 text-black" /></span>}
      </div>
      <div className="flex items-center justify-between gap-2 p-3">
        <div className="min-w-0">
          <p className="truncate text-xs font-bold">{title}</p>
          {subtitle && <p className="truncate text-[10px] text-white/45">{subtitle}</p>}
        </div>
        <button type="button" onClick={onApply} className={`flex shrink-0 items-center gap-1 rounded-xl px-3 py-1.5 text-[11px] font-bold ${active ? "bg-sky-500 text-white" : "bg-white text-black hover:opacity-90"}`}>
          <Play className="h-3 w-3" /> {active ? "مُفعّل" : "تطبيق"}
        </button>
      </div>
    </div>
  );
}
