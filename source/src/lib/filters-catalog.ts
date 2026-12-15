export type FilterCategoryId =
  | "all"
  | "cinematic"
  | "natural"
  | "classic"
  | "vintage"
  | "bw"
  | "warm"
  | "cool"
  | "dramatic"
  | "vivid"
  | "studio"
  | "artistic";

export interface FilterAdjustments {
  brightness: number; // 0-200
  contrast: number;   // 0-200
  saturate: number;   // 0-200
  hueRotate: number;  // -180 to 180
  sepia: number;      // 0-100
  grayscale: number;  // 0-100
  blur: number;       // 0-10
  vignette: number;   // 0-100
  sharpness: number;  // 0-100
  exposure: number;   // 50-150
}

export interface MediaFilterPreset {
  id: string;
  nameAr: string;
  nameEn: string;
  category: Exclude<FilterCategoryId, "all">;
  cssFilter: string;
  vignette?: number;
  overlayColor?: string;
}

export const FILTER_CATEGORIES: Array<{ id: FilterCategoryId; nameAr: string; nameEn: string }> = [
  { id: "all", nameAr: "الكل", nameEn: "All" },
  { id: "cinematic", nameAr: "سينمائية", nameEn: "Cinematic" },
  { id: "natural", nameAr: "طبيعية", nameEn: "Natural" },
  { id: "classic", nameAr: "كلاسيكية", nameEn: "Classic" },
  { id: "vintage", nameAr: "قديمة", nameEn: "Vintage" },
  { id: "bw", nameAr: "أبيض وأسود", nameEn: "B&W" },
  { id: "warm", nameAr: "دافئة", nameEn: "Warm" },
  { id: "cool", nameAr: "باردة", nameEn: "Cool" },
  { id: "dramatic", nameAr: "درامية", nameEn: "Dramatic" },
  { id: "vivid", nameAr: "حيوية", nameEn: "Vivid" },
  { id: "studio", nameAr: "احترافية", nameEn: "Studio" },
  { id: "artistic", nameAr: "فنية", nameEn: "Artistic" },
];

export const DEFAULT_ADJUSTMENTS: FilterAdjustments = {
  brightness: 100,
  contrast: 100,
  saturate: 100,
  hueRotate: 0,
  sepia: 0,
  grayscale: 0,
  blur: 0,
  vignette: 0,
  sharpness: 0,
  exposure: 100,
};

export const MEDIA_FILTERS: MediaFilterPreset[] = [
  { id: "none", nameAr: "الأصلي", nameEn: "Original", category: "natural", cssFilter: "none" },
  // Cinematic
  { id: "teal-orange", nameAr: "أزرق وبرتقالي سينمائي", nameEn: "Teal & Orange", category: "cinematic", cssFilter: "contrast(1.18) saturate(1.24) hue-rotate(-8deg) brightness(0.96)", vignette: 35, overlayColor: "rgba(0,120,140,0.08)" },
  { id: "imax-dark", nameAr: "IMAX عميق", nameEn: "IMAX Deep", category: "cinematic", cssFilter: "contrast(1.28) saturate(1.08) brightness(0.92)", vignette: 45 },
  { id: "anamorphic-blue", nameAr: "عدسة أنامورفيك", nameEn: "Anamorphic Blue", category: "cinematic", cssFilter: "contrast(1.14) saturate(0.92) hue-rotate(-14deg) brightness(0.98)", overlayColor: "rgba(56,189,248,0.09)" },
  { id: "desert-dune", nameAr: "رمال ديون", nameEn: "Desert Dune", category: "cinematic", cssFilter: "sepia(0.28) contrast(1.16) saturate(1.2) brightness(1.02)", vignette: 28 },
  // Natural
  { id: "crisp-day", nameAr: "نهار صافٍ", nameEn: "Crisp Daylight", category: "natural", cssFilter: "brightness(1.06) contrast(1.08) saturate(1.08)" },
  { id: "soft-breeze", nameAr: "نسيم هادئ", nameEn: "Soft Breeze", category: "natural", cssFilter: "brightness(1.08) contrast(0.94) saturate(0.95)" },
  { id: "emerald-nature", nameAr: "خضرة نقية", nameEn: "Pure Greenery", category: "natural", cssFilter: "saturate(1.25) contrast(1.06) hue-rotate(6deg)" },
  // Classic
  { id: "kodak-portra", nameAr: "كوداك بورترا", nameEn: "Kodak Portra", category: "classic", cssFilter: "contrast(1.06) saturate(1.12) sepia(0.14) brightness(1.05)" },
  { id: "fuji-velvia", nameAr: "فوجي فيلفيا", nameEn: "Fuji Velvia", category: "classic", cssFilter: "contrast(1.22) saturate(1.42) brightness(0.98)" },
  { id: "classic-film", nameAr: "فيلم 35mm", nameEn: "35mm Classic", category: "classic", cssFilter: "contrast(1.12) sepia(0.18) saturate(0.94)", vignette: 22 },
  // Vintage
  { id: "sepia-gold", nameAr: "سيبيا ذهبي", nameEn: "Golden Sepia", category: "vintage", cssFilter: "sepia(0.68) contrast(1.08) brightness(0.98)", vignette: 30 },
  { id: "polaroid-80", nameAr: "بولارويد الثمانينات", nameEn: "Polaroid 80s", category: "vintage", cssFilter: "sepia(0.26) contrast(0.92) brightness(1.08) saturate(0.86)", overlayColor: "rgba(255,200,120,0.08)" },
  { id: "retro-vhs", nameAr: "كاسيت VHS", nameEn: "Retro VHS", category: "vintage", cssFilter: "contrast(1.15) saturate(1.28) hue-rotate(12deg) brightness(0.95)", vignette: 40 },
  { id: "faded-memory", nameAr: "ذكرى باهتة", nameEn: "Faded Memory", category: "vintage", cssFilter: "contrast(0.84) brightness(1.1) saturate(0.75) sepia(0.22)" },
  // B&W
  { id: "noir-bw", nameAr: "نوار عالي التباين", nameEn: "Noir B&W", category: "bw", cssFilter: "grayscale(1) contrast(1.45) brightness(0.92)", vignette: 42 },
  { id: "silver-gelatin", nameAr: "فضي ناعم", nameEn: "Silver Gelatin", category: "bw", cssFilter: "grayscale(1) contrast(1.1) brightness(1.06)" },
  { id: "charcoal", nameAr: "فحم عميق", nameEn: "Charcoal", category: "bw", cssFilter: "grayscale(1) contrast(1.28) brightness(0.84)" },
  { id: "moonlight-mono", nameAr: "أحادي ضوء القمر", nameEn: "Moonlight Mono", category: "bw", cssFilter: "grayscale(0.95) contrast(1.18) brightness(1.02) sepia(0.08)" },
  // Warm
  { id: "golden-hour", nameAr: "الساعة الذهبية", nameEn: "Golden Hour", category: "warm", cssFilter: "sepia(0.32) saturate(1.38) brightness(1.08) contrast(1.04)" },
  { id: "amber-sunset", nameAr: "غروب كهرماني", nameEn: "Amber Sunset", category: "warm", cssFilter: "hue-rotate(-14deg) saturate(1.4) contrast(1.1) brightness(1.02)", overlayColor: "rgba(249,115,22,0.1)" },
  { id: "candlelight", nameAr: "ضوء الشموع", nameEn: "Candlelight", category: "warm", cssFilter: "sepia(0.45) brightness(0.96) contrast(1.15) saturate(1.25)", vignette: 32 },
  // Cool
  { id: "arctic-blue", nameAr: "أزرق قطبي", nameEn: "Arctic Blue", category: "cool", cssFilter: "hue-rotate(-22deg) saturate(0.9) brightness(1.08) contrast(1.06)", overlayColor: "rgba(56,189,248,0.1)" },
  { id: "frost-morning", nameAr: "صباح صقيعي", nameEn: "Frost Morning", category: "cool", cssFilter: "contrast(1.04) brightness(1.12) saturate(0.76) hue-rotate(-10deg)" },
  { id: "midnight-teal", nameAr: "تيل منتصف الليل", nameEn: "Midnight Teal", category: "cool", cssFilter: "brightness(0.88) contrast(1.22) saturate(1.08) hue-rotate(-18deg)", vignette: 35 },
  // Dramatic
  { id: "storm-contrast", nameAr: "عاصفة درامية", nameEn: "Storm Drama", category: "dramatic", cssFilter: "contrast(1.4) saturate(0.78) brightness(0.86)", vignette: 50 },
  { id: "hdr-grit", nameAr: "HDR حاد", nameEn: "HDR Grit", category: "dramatic", cssFilter: "contrast(1.35) saturate(1.22) brightness(0.98)" },
  { id: "obsidian-mood", nameAr: "أوبسيديان داكن", nameEn: "Obsidian Mood", category: "dramatic", cssFilter: "brightness(0.82) contrast(1.32) saturate(0.88)", vignette: 55 },
  // Vivid
  { id: "pop-color", nameAr: "ألوان متفجرة", nameEn: "Vivid Pop", category: "vivid", cssFilter: "saturate(1.65) contrast(1.15) brightness(1.04)" },
  { id: "tropical-glow", nameAr: "توهج استوائي", nameEn: "Tropical Glow", category: "vivid", cssFilter: "saturate(1.52) contrast(1.08) hue-rotate(8deg) brightness(1.08)" },
  { id: "neon-candy", nameAr: "نيون مشرق", nameEn: "Neon Candy", category: "vivid", cssFilter: "saturate(1.78) contrast(1.2) hue-rotate(-18deg)" },
  // Studio
  { id: "portrait-pro", nameAr: "بورتريه استوديو", nameEn: "Studio Portrait", category: "studio", cssFilter: "contrast(1.08) brightness(1.06) saturate(1.04) sepia(0.06)" },
  { id: "clean-commercial", nameAr: "تجاري نقي", nameEn: "Clean Commercial", category: "studio", cssFilter: "brightness(1.1) contrast(1.14) saturate(1.12)" },
  // Artistic
  { id: "cyberpunk", nameAr: "سايبربانك نيون", nameEn: "Cyberpunk", category: "artistic", cssFilter: "contrast(1.3) saturate(1.6) hue-rotate(24deg) brightness(0.96)", overlayColor: "rgba(168,85,247,0.14)" },
  { id: "emerald-dream", nameAr: "حلم زمردي", nameEn: "Emerald Dream", category: "artistic", cssFilter: "hue-rotate(36deg) saturate(1.35) contrast(1.1)", overlayColor: "rgba(16,185,129,0.1)" },
  { id: "infrared", nameAr: "أشعة تحت الحمراء", nameEn: "Infrared", category: "artistic", cssFilter: "hue-rotate(155deg) saturate(1.4) contrast(1.22)" },
];

export function composeCssFilter(
  preset: MediaFilterPreset | null,
  intensity: number, // 0 to 1
  adj: FilterAdjustments
): string {
  const parts: string[] = [];
  const bright = (adj.brightness / 100) * (adj.exposure / 100);
  if (Math.abs(bright - 1) > 0.01) parts.push(`brightness(${bright.toFixed(2)})`);
  if (adj.contrast !== 100) parts.push(`contrast(${(adj.contrast / 100).toFixed(2)})`);
  if (adj.saturate !== 100) parts.push(`saturate(${(adj.saturate / 100).toFixed(2)})`);
  if (adj.hueRotate !== 0) parts.push(`hue-rotate(${adj.hueRotate}deg)`);
  if (adj.sepia > 0) parts.push(`sepia(${(adj.sepia / 100).toFixed(2)})`);
  if (adj.grayscale > 0) parts.push(`grayscale(${(adj.grayscale / 100).toFixed(2)})`);
  if (adj.blur > 0) parts.push(`blur(${adj.blur}px)`);

  if (preset && preset.id !== "none" && preset.cssFilter !== "none" && intensity > 0.01) {
    // Interpolate preset functions by intensity
    const tokens = preset.cssFilter.match(/[a-z-]+\([^)]+\)/gi) || [];
    for (const tok of tokens) {
      const m = tok.match(/^([a-z-]+)\(([-\d.]+)([a-z%]*)\)$/i);
      if (!m) continue;
      const fn = m[1].toLowerCase();
      const val = parseFloat(m[2]);
      const unit = m[3] || "";
      const neutral = fn === "brightness" || fn === "contrast" || fn === "saturate" ? 1 : 0;
      const scaled = neutral + (val - neutral) * intensity;
      parts.push(`${fn}(${scaled.toFixed(2)}${unit})`);
    }
  }
  return parts.length > 0 ? parts.join(" ") : "none";
}
