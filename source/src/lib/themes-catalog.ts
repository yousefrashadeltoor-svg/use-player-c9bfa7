import type { CustomColorMix } from "./types";

export interface AppThemeDef {
  id: string;
  nameAr: string;
  nameEn: string;
  descAr: string;
  descEn: string;
  layoutMode: "classic" | "glass" | "studio" | "cinema" | "editorial" | "futuristic" | "vinyl" | "soft-light";
  bgStyle: string;
  cardBg: string;
  cardBorder: string;
  radius: string;
  fontStyle: string;
  previewGradient: string;
  isLight?: boolean;
  defaultMix: string;
}

export interface ColorMixDef {
  id: string;
  nameAr: string;
  nameEn: string;
  primary: string;
  secondary: string;
  accent: string;
  surface: string;
  text?: string;
}

export interface MusicSkinDef {
  id: string;
  nameAr: string;
  nameEn: string;
  source: string;
  layout: "stacked" | "wide" | "vinyl" | "deck" | "lyrics" | "minimal";
  surface: "original" | "soft-light" | "soft-dark" | "glass-light" | "glass-dark" | "obsidian" | "neon";
  previewBg: string;
  accent: string;
}

export interface VideoSkinDef {
  id: string;
  nameAr: string;
  nameEn: string;
  family: "vidlux" | "cineframe" | "frame";
  accent: string;
  barBg: string;
  barBorder: string;
  radius: string;
  badgeText: string;
  chromeStyle: "pill" | "bar" | "minimal" | "cinema" | "hud" | "brutal" | "retro" | "vertical";
  previewGradient: string;
}

export interface VisualizerDef {
  id: string;
  nameAr: string;
  nameEn: string;
  descAr: string;
}

export const APP_THEMES: AppThemeDef[] = [
  {
    id: "classic-os",
    nameAr: "التصميم الأصلي (USE OS)",
    nameEn: "Classic OS (Original)",
    descAr: "التصميم الأساسي المحفوظ بالكامل بلمسته الزجاجية الداكنة.",
    descEn: "Original dark frosted glass desktop experience preserved intact.",
    layoutMode: "classic",
    bgStyle: "radial-gradient(ellipse at top right, rgba(56,189,248,0.12), #09090d 62%)",
    cardBg: "rgba(255,255,255,0.04)",
    cardBorder: "rgba(255,255,255,0.10)",
    radius: "1rem",
    fontStyle: "normal",
    previewGradient: "linear-gradient(135deg, #0c1220 0%, #0a0a0e 60%, #162436 100%)",
    defaultMix: "polar-ice",
  },
  {
    id: "cinema-noir",
    nameAr: "سينما نوار الذهبي",
    nameEn: "Cinema Noir Gold",
    descAr: "تخطيط سينمائي فاخر بتباين عالٍ وتفاصيل ذهبية دافئة.",
    descEn: "High-contrast widescreen cinema interface with warm gold accents.",
    layoutMode: "cinema",
    bgStyle: "radial-gradient(ellipse at top, rgba(245,158,11,0.14), #060606 60%)",
    cardBg: "rgba(24,20,14,0.82)",
    cardBorder: "rgba(245,158,11,0.22)",
    radius: "0.75rem",
    fontStyle: "cinematic",
    previewGradient: "linear-gradient(135deg, #1b1307 0%, #090909 55%, #3d2c0b 100%)",
    defaultMix: "royal-gold",
  },
  {
    id: "vision-glass",
    nameAr: "زجاج المستقبل (Vision Glass)",
    nameEn: "Vision Glass Spatial",
    descAr: "طبقات زجاجية شفافة ثلاثية الأبعاد بظلال ناعمة وإضاءة محيطية.",
    descEn: "Layered spatial frosted panels with ambient luminous depth.",
    layoutMode: "glass",
    bgStyle: "radial-gradient(circle at 20% 20%, rgba(168,85,247,0.2), transparent 45%), radial-gradient(circle at 80% 80%, rgba(56,189,248,0.2), #070b14 70%)",
    cardBg: "rgba(255,255,255,0.08)",
    cardBorder: "rgba(255,255,255,0.22)",
    radius: "1.5rem",
    fontStyle: "modern",
    previewGradient: "linear-gradient(135deg, #1c1033 0%, #0a192f 50%, #0d3a4f 100%)",
    defaultMix: "aurora-veil",
  },
  {
    id: "studio-master",
    nameAr: "استوديو الصوت الاحترافي",
    nameEn: "Mastering Studio",
    descAr: "مظهر استوديو تحكم دقيق مع حدود واضحة وتنظيم عملي.",
    descEn: "Precision DAW console aesthetic with crisp grid rails.",
    layoutMode: "studio",
    bgStyle: "linear-gradient(180deg, #0b0f14 0%, #10161e 100%)",
    cardBg: "rgba(18,24,32,0.92)",
    cardBorder: "rgba(16,185,129,0.24)",
    radius: "0.6rem",
    fontStyle: "mono-accent",
    previewGradient: "linear-gradient(135deg, #0c1f1a 0%, #0d131a 60%, #123328 100%)",
    defaultMix: "emerald-studio",
  },
  {
    id: "vinyl-lounge",
    nameAr: "صالة الفينيل الكلاسيكية",
    nameEn: "Vinyl Lounge",
    descAr: "دفء كلاسيكي بظلال الماهوجني والنحاس وأسطوانات دوارة.",
    descEn: "Warm analog vinyl listening room with brass & espresso tones.",
    layoutMode: "vinyl",
    bgStyle: "radial-gradient(ellipse at top left, rgba(217,119,6,0.16), #120c08 65%)",
    cardBg: "rgba(38,24,16,0.78)",
    cardBorder: "rgba(251,191,36,0.18)",
    radius: "1.25rem",
    fontStyle: "serif-warm",
    previewGradient: "linear-gradient(135deg, #2b1810 0%, #120b07 55%, #4a2a16 100%)",
    defaultMix: "vintage-amber",
  },
  {
    id: "cyber-hud",
    nameAr: "المستقبلي (Cyber HUD)",
    nameEn: "Futuristic Cyber HUD",
    descAr: "خطوط نيون حادة وشبكة رقمية سريعة لعشاق المستقبل.",
    descEn: "Sharp luminous neon HUD with crisp telemetry accents.",
    layoutMode: "futuristic",
    bgStyle: "radial-gradient(circle at 80% 10%, rgba(236,72,153,0.18), transparent 45%), linear-gradient(180deg, #05060f 0%, #090318 100%)",
    cardBg: "rgba(13,10,32,0.85)",
    cardBorder: "rgba(34,211,238,0.34)",
    radius: "0.45rem",
    fontStyle: "tech",
    previewGradient: "linear-gradient(135deg, #1b0633 0%, #050712 50%, #052e3a 100%)",
    defaultMix: "cyber-pulse",
  },
  {
    id: "soft-alabaster",
    nameAr: "الأبيض الناعم (Alabaster Light)",
    nameEn: "Soft Alabaster Light",
    descAr: "واجهة نهارية فاتحة ومريحة مستوحاة من قوالب المشغلات الناعمة.",
    descEn: "Calm bright minimalist daylight theme inspired by soft-light templates.",
    layoutMode: "soft-light",
    bgStyle: "linear-gradient(145deg, #eef2f7 0%, #e2e8f0 50%, #f8fafc 100%)",
    cardBg: "rgba(255,255,255,0.82)",
    cardBorder: "rgba(15,23,42,0.10)",
    radius: "1.35rem",
    fontStyle: "clean",
    previewGradient: "linear-gradient(135deg, #f8fafc 0%, #dbeafe 55%, #e0e7ff 100%)",
    isLight: true,
    defaultMix: "sky-porcelain",
  },
  {
    id: "editorial-minimal",
    nameAr: "التحرير البسيط (Editorial)",
    nameEn: "Editorial Minimal",
    descAr: "بساطة فاخرة تركز بالكامل على المحتوى والغلاف والتايبوجرافي.",
    descEn: "Quiet magazine-style typography placing media art first.",
    layoutMode: "editorial",
    bgStyle: "linear-gradient(180deg, #111113 0%, #0b0b0c 100%)",
    cardBg: "rgba(255,255,255,0.03)",
    cardBorder: "rgba(255,255,255,0.08)",
    radius: "0.9rem",
    fontStyle: "editorial",
    previewGradient: "linear-gradient(135deg, #1c1917 0%, #0a0a0a 60%, #292524 100%)",
    defaultMix: "rose-quartz",
  },
];

export const COLOR_MIXES: ColorMixDef[] = [
  { id: "polar-ice", nameAr: "جليد بولار", nameEn: "Polar Ice", primary: "#38bdf8", secondary: "#6366f1", accent: "#a5f3fc", surface: "#090d16" },
  { id: "aurora-veil", nameAr: "شفق أورورا", nameEn: "Aurora Veil", primary: "#22d3ee", secondary: "#a855f7", accent: "#34d399", surface: "#090717" },
  { id: "royal-gold", nameAr: "ذهبي ملكي", nameEn: "Royal Gold", primary: "#f59e0b", secondary: "#b45309", accent: "#fde68a", surface: "#110d06" },
  { id: "emerald-studio", nameAr: "زمرد الاستوديو", nameEn: "Emerald Studio", primary: "#10b981", secondary: "#06b6d4", accent: "#6ee7b7", surface: "#061310" },
  { id: "sunset-bloom", nameAr: "غروب دافئ", nameEn: "Sunset Bloom", primary: "#f97316", secondary: "#ec4899", accent: "#fcd34d", surface: "#170b0f" },
  { id: "cyber-pulse", nameAr: "نبض سايبر", nameEn: "Cyber Pulse", primary: "#06b6d4", secondary: "#f43f5e", accent: "#e879f9", surface: "#070614" },
  { id: "violet-nebula", nameAr: "سديم بنفسجي", nameEn: "Violet Nebula", primary: "#8b5cf6", secondary: "#ec4899", accent: "#c4b5fd", surface: "#0d081a" },
  { id: "crimson-stage", nameAr: "مسرح قرمزي", nameEn: "Crimson Stage", primary: "#ef4444", secondary: "#f97316", accent: "#fca5a5", surface: "#140808" },
  { id: "ocean-deep", nameAr: "أعماق المحيط", nameEn: "Deep Ocean", primary: "#0ea5e9", secondary: "#1d4ed8", accent: "#7dd3fc", surface: "#06101e" },
  { id: "vintage-amber", nameAr: "كهرمان كلاسيكي", nameEn: "Vintage Amber", primary: "#d97706", secondary: "#92400e", accent: "#fbbf24", surface: "#140d07" },
  { id: "rose-quartz", nameAr: "كوارتز وردي", nameEn: "Rose Quartz", primary: "#f472b6", secondary: "#fb7185", accent: "#fbcfe8", surface: "#150b12" },
  { id: "jade-mist", nameAr: "ضباب اليشم", nameEn: "Jade Mist", primary: "#14b8a6", secondary: "#0f766e", accent: "#99f6e4", surface: "#061414" },
  { id: "cobalt-electric", nameAr: "كوبالت كهربائي", nameEn: "Electric Cobalt", primary: "#3b82f6", secondary: "#22d3ee", accent: "#93c5fd", surface: "#070d1c" },
  { id: "midnight-lime", nameAr: "ليمون الليل", nameEn: "Midnight Lime", primary: "#84cc16", secondary: "#10b981", accent: "#d9f99d", surface: "#0b1307" },
  { id: "mocha-velvet", nameAr: "موكا مخملي", nameEn: "Mocha Velvet", primary: "#c08457", secondary: "#7c2d12", accent: "#fed7aa", surface: "#140d0a" },
  { id: "sky-porcelain", nameAr: "سماء ناعمة", nameEn: "Sky Porcelain", primary: "#2563eb", secondary: "#0284c7", accent: "#60a5fa", surface: "#f1f5f9", text: "#0f172a" },
];

export const MUSIC_SKINS: MusicSkinDef[] = [
  { id: "original", nameAr: "الأصلي (المرجع)", nameEn: "Original Reference", source: "صفحة التشغيل music", layout: "stacked", surface: "original", previewBg: "linear-gradient(135deg,#18181b,#27272a,#0ea5e955)", accent: "#38bdf8" },
  { id: "soft-dark", nameAr: "داكن ناعم", nameEn: "Soft Dark", source: "music-player-templates", layout: "stacked", surface: "soft-dark", previewBg: "linear-gradient(135deg,#111318,#1f2430)", accent: "#60a5fa" },
  { id: "soft-light", nameAr: "فاتح ناعم", nameEn: "Soft Light", source: "music-player-templates", layout: "stacked", surface: "soft-light", previewBg: "linear-gradient(135deg,#eef2f6,#dce3ec)", accent: "#2563eb" },
  { id: "glass-dark", nameAr: "زجاجي داكن", nameEn: "Glass Dark", source: "music-player-templates", layout: "wide", surface: "glass-dark", previewBg: "linear-gradient(135deg,#0f172a,#312e8155,#0284c755)", accent: "#38bdf8" },
  { id: "glass-light", nameAr: "زجاجي فاتح", nameEn: "Glass Light", source: "music-player-templates", layout: "wide", surface: "glass-light", previewBg: "linear-gradient(135deg,#e0f2fe,#f5d0fe,#f8fafc)", accent: "#7c3aed" },
  { id: "vinyl-turntable", nameAr: "أسطوانة الفينيل الدوارة", nameEn: "Vinyl Turntable", source: "USE PLAYER Studio", layout: "vinyl", surface: "obsidian", previewBg: "radial-gradient(circle,#3f3f46 15%,#09090b 65%)", accent: "#f59e0b" },
  { id: "studio-deck", nameAr: "سطح الاستوديو العريض", nameEn: "Wide Studio Deck", source: "music-player-templates", layout: "deck", surface: "obsidian", previewBg: "linear-gradient(90deg,#09121a,#0d2530,#09121a)", accent: "#10b981" },
  { id: "neon-pulse", nameAr: "نبض النيون", nameEn: "Neon Pulse", source: "USE PLAYER Futuristic", layout: "lyrics", surface: "neon", previewBg: "linear-gradient(135deg,#120428,#051e34,#2e0838)", accent: "#f43f5e" },
];

export const VIDEO_SKINS: VideoSkinDef[] = [
  // 8 Vidlux Skins
  { id: "vidlux-cinema", nameAr: "سينما ذهبية", nameEn: "Vidlux Cinema", family: "vidlux", accent: "#f59e0b", barBg: "rgba(12,10,6,0.82)", barBorder: "rgba(245,158,11,0.3)", radius: "0.9rem", badgeText: "CINEMA", chromeStyle: "cinema", previewGradient: "linear-gradient(135deg,#1c1406,#090909,#452c07)" },
  { id: "vidlux-aurora", nameAr: "أورورا", nameEn: "Vidlux Aurora", family: "vidlux", accent: "#22d3ee", barBg: "rgba(8,14,28,0.78)", barBorder: "rgba(34,211,238,0.35)", radius: "1.1rem", badgeText: "AURORA", chromeStyle: "pill", previewGradient: "linear-gradient(135deg,#082032,#1c0b3a,#0a3d4f)" },
  { id: "vidlux-emerald", nameAr: "ملكي زمردي", nameEn: "Vidlux Emerald", family: "vidlux", accent: "#10b981", barBg: "rgba(5,20,16,0.82)", barBorder: "rgba(16,185,129,0.35)", radius: "0.9rem", badgeText: "ROYAL", chromeStyle: "bar", previewGradient: "linear-gradient(135deg,#052e23,#061310,#0f4c3a)" },
  { id: "vidlux-gaming", nameAr: "جيمينج RGB", nameEn: "Vidlux Gaming RGB", family: "vidlux", accent: "#f43f5e", barBg: "rgba(12,6,20,0.86)", barBorder: "rgba(244,63,94,0.45)", radius: "0.5rem", badgeText: "RGB", chromeStyle: "hud", previewGradient: "linear-gradient(135deg,#3b0764,#090514,#881337)" },
  { id: "vidlux-glass", nameAr: "زجاجي فاخر", nameEn: "Vidlux Glass", family: "vidlux", accent: "#e2e8f0", barBg: "rgba(255,255,255,0.12)", barBorder: "rgba(255,255,255,0.28)", radius: "1.35rem", badgeText: "GLASS", chromeStyle: "pill", previewGradient: "linear-gradient(135deg,#334155,#0f172a,#475569)" },
  { id: "vidlux-minimal", nameAr: "مينيمال ناعم", nameEn: "Vidlux Minimal", family: "vidlux", accent: "#ffffff", barBg: "rgba(0,0,0,0.52)", barBorder: "rgba(255,255,255,0.1)", radius: "0.6rem", badgeText: "MIN", chromeStyle: "minimal", previewGradient: "linear-gradient(135deg,#18181b,#09090b,#27272a)" },
  { id: "vidlux-stream", nameAr: "بث سينمائي", nameEn: "Vidlux Stream", family: "vidlux", accent: "#38bdf8", barBg: "rgba(7,12,22,0.88)", barBorder: "rgba(56,189,248,0.28)", radius: "0.8rem", badgeText: "STREAM", chromeStyle: "bar", previewGradient: "linear-gradient(135deg,#0c2340,#070b14,#134e70)" },
  { id: "vidlux-tube", nameAr: "كلاسيكي عصري", nameEn: "Vidlux Tube", family: "vidlux", accent: "#ef4444", barBg: "rgba(10,10,10,0.82)", barBorder: "rgba(239,68,68,0.3)", radius: "0.75rem", badgeText: "TUBE", chromeStyle: "bar", previewGradient: "linear-gradient(135deg,#2a0808,#090909,#450a0a)" },
  // 12 CineFrame Skins
  { id: "cf-obsidian", nameAr: "أوبسيديان سينما", nameEn: "Obsidian Cinema", family: "cineframe", accent: "#e5e7eb", barBg: "rgba(8,8,10,0.9)", barBorder: "rgba(255,255,255,0.14)", radius: "0.8rem", badgeText: "OBS", chromeStyle: "cinema", previewGradient: "linear-gradient(135deg,#111113,#000000,#1f1f23)" },
  { id: "cf-vision-glass", nameAr: "فيجن جلاس", nameEn: "Vision Glass", family: "cineframe", accent: "#7dd3fc", barBg: "rgba(255,255,255,0.15)", barBorder: "rgba(255,255,255,0.32)", radius: "1.6rem", badgeText: "VISION", chromeStyle: "pill", previewGradient: "linear-gradient(135deg,#1e3a5f,#0f172a,#38bdf844)" },
  { id: "cf-royal-aurum", nameAr: "رويال أوروم", nameEn: "Royal Aurum", family: "cineframe", accent: "#fbbf24", barBg: "rgba(18,12,4,0.88)", barBorder: "rgba(251,191,36,0.4)", radius: "0.9rem", badgeText: "AURUM", chromeStyle: "cinema", previewGradient: "linear-gradient(135deg,#3f2c09,#120b03,#78350f)" },
  { id: "cf-studio-pro", nameAr: "استوديو برو", nameEn: "Studio Pro", family: "cineframe", accent: "#34d399", barBg: "rgba(12,16,20,0.92)", barBorder: "rgba(52,211,153,0.3)", radius: "0.45rem", badgeText: "PRO", chromeStyle: "hud", previewGradient: "linear-gradient(135deg,#0f2027,#203a43,#2c5364)" },
  { id: "cf-island-pill", nameAr: "الجزيرة العائمة", nameEn: "Island Pill", family: "cineframe", accent: "#a78bfa", barBg: "rgba(15,15,22,0.92)", barBorder: "rgba(167,139,250,0.35)", radius: "9999px", badgeText: "ISLAND", chromeStyle: "pill", previewGradient: "linear-gradient(135deg,#1e1b4b,#09090b,#312e81)" },
  { id: "cf-pure-minimal", nameAr: "نقي وبسيط", nameEn: "Pure Minimal", family: "cineframe", accent: "#f4f4f5", barBg: "rgba(0,0,0,0.45)", barBorder: "rgba(255,255,255,0.08)", radius: "0.5rem", badgeText: "PURE", chromeStyle: "minimal", previewGradient: "linear-gradient(135deg,#27272a,#0a0a0a,#18181b)" },
  { id: "cf-alabaster", nameAr: "ألاباستر فاتح", nameEn: "Alabaster Light", family: "cineframe", accent: "#2563eb", barBg: "rgba(248,250,252,0.9)", barBorder: "rgba(15,23,42,0.18)", radius: "1rem", badgeText: "LIGHT", chromeStyle: "pill", previewGradient: "linear-gradient(135deg,#e2e8f0,#f8fafc,#cbd5e1)" },
  { id: "cf-neo-brutal", nameAr: "نيو بروتال", nameEn: "Neo Brutal", family: "cineframe", accent: "#facc15", barBg: "rgba(10,10,10,0.98)", barBorder: "#facc15", radius: "0.15rem", badgeText: "BRUTAL", chromeStyle: "brutal", previewGradient: "linear-gradient(135deg,#171717,#facc1533,#000000)" },
  { id: "cf-cyber-hud", nameAr: "سايبر HUD", nameEn: "Cyber HUD", family: "cineframe", accent: "#06b6d4", barBg: "rgba(5,10,24,0.88)", barBorder: "rgba(6,182,212,0.5)", radius: "0.35rem", badgeText: "HUD", chromeStyle: "hud", previewGradient: "linear-gradient(135deg,#083344,#050614,#3b0764)" },
  { id: "cf-broadcast", nameAr: "بث مباشر", nameEn: "Broadcast Live", family: "cineframe", accent: "#dc2626", barBg: "rgba(15,15,18,0.9)", barBorder: "rgba(220,38,38,0.45)", radius: "0.5rem", badgeText: "LIVE", chromeStyle: "bar", previewGradient: "linear-gradient(135deg,#450a0a,#111113,#1f1f23)" },
  { id: "cf-reels", nameAr: "ريلز عمودي", nameEn: "Reels Vertical", family: "cineframe", accent: "#f472b6", barBg: "rgba(0,0,0,0.48)", barBorder: "rgba(244,114,182,0.35)", radius: "1.2rem", badgeText: "REELS", chromeStyle: "vertical", previewGradient: "linear-gradient(135deg,#831843,#09090b,#3b0764)" },
  { id: "cf-retro-vhs", nameAr: "ريترو VHS", nameEn: "Retro VHS", family: "cineframe", accent: "#fb923c", barBg: "rgba(28,16,12,0.88)", barBorder: "rgba(251,146,60,0.4)", radius: "0.25rem", badgeText: "VHS", chromeStyle: "retro", previewGradient: "linear-gradient(135deg,#431407,#1c1917,#7c2d12)" },
  // 10 Frame Skins
  { id: "fr-cinema", nameAr: "فريم سينما", nameEn: "Frame Cinema", family: "frame", accent: "#fde047", barBg: "rgba(8,8,8,0.82)", barBorder: "rgba(253,224,71,0.28)", radius: "0.85rem", badgeText: "F·CIN", chromeStyle: "cinema", previewGradient: "linear-gradient(135deg,#292524,#09090b,#422006)" },
  { id: "fr-glass", nameAr: "فريم زجاج", nameEn: "Frame Glass", family: "frame", accent: "#93c5fd", barBg: "rgba(255,255,255,0.13)", barBorder: "rgba(147,197,253,0.3)", radius: "1.25rem", badgeText: "F·GLS", chromeStyle: "pill", previewGradient: "linear-gradient(135deg,#1e293b,#0f172a,#334155)" },
  { id: "fr-minimal", nameAr: "فريم بسيط", nameEn: "Frame Minimal", family: "frame", accent: "#d4d4d8", barBg: "rgba(0,0,0,0.5)", barBorder: "rgba(255,255,255,0.12)", radius: "0.5rem", badgeText: "F·MIN", chromeStyle: "minimal", previewGradient: "linear-gradient(135deg,#18181b,#09090b,#3f3f46)" },
  { id: "fr-neon", nameAr: "فريم نيون", nameEn: "Frame Neon", family: "frame", accent: "#e879f9", barBg: "rgba(16,4,28,0.86)", barBorder: "rgba(232,121,249,0.45)", radius: "0.8rem", badgeText: "F·NEO", chromeStyle: "hud", previewGradient: "linear-gradient(135deg,#4a044e,#090414,#083344)" },
  { id: "fr-classic", nameAr: "فريم كلاسيك", nameEn: "Frame Classic", family: "frame", accent: "#fbbf24", barBg: "rgba(20,14,10,0.86)", barBorder: "rgba(251,191,36,0.3)", radius: "0.6rem", badgeText: "F·CLS", chromeStyle: "retro", previewGradient: "linear-gradient(135deg,#3b2615,#0c0a09,#573a22)" },
  { id: "fr-aurora", nameAr: "فريم أورورا", nameEn: "Frame Aurora", family: "frame", accent: "#5eead4", barBg: "rgba(6,24,26,0.78)", barBorder: "rgba(94,234,212,0.35)", radius: "1.1rem", badgeText: "F·AUR", chromeStyle: "pill", previewGradient: "linear-gradient(135deg,#134e4a,#042f2e,#1e1b4b)" },
  { id: "fr-editorial", nameAr: "فريم تحريري", nameEn: "Frame Editorial", family: "frame", accent: "#fda4af", barBg: "rgba(24,14,16,0.85)", barBorder: "rgba(253,164,175,0.28)", radius: "0.7rem", badgeText: "F·EDT", chromeStyle: "cinema", previewGradient: "linear-gradient(135deg,#4c0519,#09090b,#27272a)" },
  { id: "fr-brutal", nameAr: "فريم جريء", nameEn: "Frame Brutal", family: "frame", accent: "#a3e635", barBg: "rgba(0,0,0,0.96)", barBorder: "#a3e635", radius: "0.1rem", badgeText: "F·BRT", chromeStyle: "brutal", previewGradient: "linear-gradient(135deg,#1a2e05,#000000,#365314)" },
  { id: "fr-sunset", nameAr: "فريم غروب", nameEn: "Frame Sunset", family: "frame", accent: "#fb923c", barBg: "rgba(28,12,8,0.82)", barBorder: "rgba(251,146,60,0.36)", radius: "1rem", badgeText: "F·SUN", chromeStyle: "pill", previewGradient: "linear-gradient(135deg,#7c2d12,#4c0519,#1e1b4b)" },
  { id: "fr-orbit", nameAr: "فريم مداري", nameEn: "Frame Orbit", family: "frame", accent: "#60a5fa", barBg: "rgba(10,16,32,0.84)", barBorder: "rgba(96,165,250,0.38)", radius: "9999px", badgeText: "F·ORB", chromeStyle: "pill", previewGradient: "linear-gradient(135deg,#172554,#020617,#1e3a8a)" },
];

export const VISUALIZER_STYLES: VisualizerDef[] = [
  { id: "bars", nameAr: "أعمدة الطيف", nameEn: "Spectrum Bars", descAr: "أعمدة تردد كلاسيكية متفاعلة مع كل إيقاع" },
  { id: "wave", nameAr: "موجة صوتية ناعمة", nameEn: "Smooth Wave", descAr: "موجة حية تتراقص بانسيابية مع الترددات" },
  { id: "vinyl", nameAr: "أسطوانة الفينيل الدوارة", nameEn: "Spinning Vinyl", descAr: "أسطوانة تدور بالغلاف وتتوقف عند الإيقاف" },
  { id: "orb", nameAr: "هالة الطاقة الدائرية", nameEn: "Radial Energy Orb", descAr: "دائرة نبضية تحيط بالمركز وتتوسع مع الـ Bass" },
  { id: "mirror", nameAr: "طيف مرآتي مزدوج", nameEn: "Mirror Spectrum", descAr: "انعكاس متماثل للأعمدة من المنتصف" },
  { id: "particles", nameAr: "شرارات ضوئية", nameEn: "Reactive Particles", descAr: "جزيئات تتوهج وتتحرك بإيقاع الموسيقى" },
];

export const PROGRESS_BAR_STYLES = [
  { id: "sleek", nameAr: "شريط رفيع أنيق", nameEn: "Sleek Line" },
  { id: "glow", nameAr: "شريط متوهج", nameEn: "Luminous Glow" },
  { id: "pill", nameAr: "كبسولة سميكة", nameEn: "Thick Pill" },
  { id: "waveform", nameAr: "شكل موجي", nameEn: "Waveform Pulse" },
];

export function resolveColorMix(mixId: string, customMix?: CustomColorMix): ColorMixDef {
  if (mixId === "custom" && customMix?.primary) {
    return {
      id: "custom",
      nameAr: customMix.name || "ميكس مخصص",
      nameEn: customMix.name || "Custom Mix",
      primary: customMix.primary,
      secondary: customMix.secondary || "#6366f1",
      accent: customMix.accent || "#38bdf8",
      surface: customMix.surface || "#0a0d14",
    };
  }
  return COLOR_MIXES.find((m) => m.id === mixId) || COLOR_MIXES[0];
}

export function getAppTheme(id: string): AppThemeDef {
  return APP_THEMES.find((t) => t.id === id) || APP_THEMES[0];
}

export function getVideoSkin(id: string): VideoSkinDef {
  return VIDEO_SKINS.find((s) => s.id === id) || VIDEO_SKINS[0];
}

export function getMusicSkin(id: string): MusicSkinDef {
  return MUSIC_SKINS.find((s) => s.id === id) || MUSIC_SKINS[0];
}
