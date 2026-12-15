import { NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";

interface TechItem {
  pkg: string;
  name: string;
  version: string;
  roleAr: string;
  roleEn: string;
  license: string;
  url: string;
  category: "core" | "media" | "documents" | "ui" | "storage" | "ai";
}

const META_MAP: Record<string, Omit<TechItem, "pkg" | "version">> = {
  next: { name: "Next.js (App Router)", roleAr: "إطار التطبيق الأساسي والتوجيه والواجهات البرمجية", roleEn: "Fullstack React framework & API routing", license: "MIT", url: "https://nextjs.org", category: "core" },
  react: { name: "React", roleAr: "مكتبة بناء الواجهات التفاعلية", roleEn: "Interactive UI component engine", license: "MIT", url: "https://react.dev", category: "core" },
  "drizzle-orm": { name: "Drizzle ORM", roleAr: "إدارة قاعدة بيانات PostgreSQL بنوعية صارمة", roleEn: "Type-safe PostgreSQL ORM", license: "Apache-2.0", url: "https://orm.drizzle.team", category: "storage" },
  pg: { name: "node-postgres (pg)", roleAr: "موصل PostgreSQL السريع والمستقر", roleEn: "PostgreSQL database driver", license: "MIT", url: "https://node-postgres.com", category: "storage" },
  zustand: { name: "Zustand", roleAr: "إدارة حالة التطبيق والمشغل لحظيًا وبخفة", roleEn: "Lightweight reactive state store", license: "MIT", url: "https://zustand-demo.pmnd.rs", category: "core" },
  zod: { name: "Zod", roleAr: "التحقق الصارم من البيانات ومدخلات API", roleEn: "Schema validation library", license: "MIT", url: "https://zod.dev", category: "core" },
  "hls.js": { name: "HLS.js", roleAr: "تشغيل بث الفيديو المباشر المتكيف (.m3u8)", roleEn: "HTTP Live Streaming engine", license: "Apache-2.0", url: "https://github.com/video-dev/hls.js", category: "media" },
  dashjs: { name: "dash.js", roleAr: "تشغيل بث MPEG-DASH المتكيف (.mpd)", roleEn: "MPEG-DASH adaptive streaming engine", license: "BSD-3-Clause", url: "https://dashjs.org", category: "media" },
  "wavesurfer.js": { name: "WaveSurfer.js", roleAr: "عرض الموجات الصوتية التفاعلية وقص المقاطع", roleEn: "Interactive audio waveform engine", license: "BSD-3-Clause", url: "https://wavesurfer.xyz", category: "media" },
  "music-metadata": { name: "music-metadata", roleAr: "استخراج الأغلفة والفنان والألبوم والمدة من الملفات الصوتية", roleEn: "Audio tags & embedded cover parser", license: "MIT", url: "https://github.com/Borewit/music-metadata", category: "media" },
  "pdfjs-dist": { name: "PDF.js (Mozilla)", roleAr: "عرض ملفات PDF بدقة HiDPI وطبقة نص عربية قابلة للتحديد", roleEn: "High-fidelity PDF rendering & text layer", license: "Apache-2.0", url: "https://mozilla.github.io/pdf.js", category: "documents" },
  "tesseract.js": { name: "Tesseract.js", roleAr: "التعرف الضوئي المحلي على النصوص (OCR) للعربية والإنجليزية دون رفع", roleEn: "Local in-browser WASM OCR engine", license: "Apache-2.0", url: "https://tesseract.projectnaptha.com", category: "ai" },
  mammoth: { name: "Mammoth.js", roleAr: "تحويل وعرض مستندات Word (DOCX) بتنسيق نظيف", roleEn: "DOCX to HTML document renderer", license: "BSD-2-Clause", url: "https://github.com/mwilliamson/mammoth.js", category: "documents" },
  xlsx: { name: "SheetJS (xlsx)", roleAr: "قراءة وعرض جداول البيانات Excel وCSV", roleEn: "Spreadsheet parser & viewer", license: "Apache-2.0", url: "https://sheetjs.com", category: "documents" },
  marked: { name: "Marked", roleAr: "عرض ملفات Markdown بوضوح وسرعة", roleEn: "Fast Markdown parser", license: "MIT", url: "https://marked.js.org", category: "documents" },
  dompurify: { name: "DOMPurify", roleAr: "تأمين المحتوى النصي وHTML ضد الثغرات", roleEn: "XSS HTML sanitizer", license: "Apache-2.0 / MPL-2.0", url: "https://github.com/cure53/DOMPurify", category: "core" },
  "highlight.js": { name: "highlight.js", roleAr: "تلوين الأكواد البرمجية في عارض المستندات", roleEn: "Code syntax highlighter", license: "BSD-3-Clause", url: "https://highlightjs.org", category: "documents" },
  exifr: { name: "exifr", roleAr: "استخراج بيانات الكاميرا والتصوير EXIF من الصور", roleEn: "Fast image EXIF metadata parser", license: "MIT", url: "https://github.com/MikeKovarik/exifr", category: "media" },
  "fast-average-color": { name: "Fast Average Color", roleAr: "استخراج الألوان الديناميكية من أغلفة الألبومات", roleEn: "Dynamic album art palette extractor", license: "MIT", url: "https://github.com/fast-average-color/fast-average-color", category: "ui" },
  "framer-motion": { name: "Framer Motion", roleAr: "أنيميشن احترافية وانتقالات ثلاثية الأبعاد سلسة", roleEn: "Production motion & gesture physics", license: "MIT", url: "https://www.framer.com/motion", category: "ui" },
  "lucide-react": { name: "Lucide Icons", roleAr: "مكتبة الأيقونات الهندسية الموحدة للواجهة", roleEn: "Clean vector icon system", license: "ISC", url: "https://lucide.dev", category: "ui" },
  "fuse.js": { name: "Fuse.js", roleAr: "بحث ضبابي فائق السرعة داخل المكتبة والمستندات", roleEn: "Client-side fuzzy search engine", license: "Apache-2.0", url: "https://fusejs.io", category: "ai" },
  sonner: { name: "Sonner", roleAr: "إشعارات ذكية أنيقة داخل التطبيق", roleEn: "Polished toast notification engine", license: "MIT", url: "https://sonner.emilkowal.ski", category: "ui" },
  cmdk: { name: "cmdk", roleAr: "لوحة الأوامر والبحث السريع بلوحة المفاتيح", roleEn: "Fast command palette menu", license: "MIT", url: "https://cmdk.paco.me", category: "ui" },
};

export async function GET() {
  try {
    const pkgPath = path.join(process.cwd(), "package.json");
    const raw = JSON.parse(fs.readFileSync(pkgPath, "utf-8")) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
    const deps = { ...(raw.dependencies || {}), ...(raw.devDependencies || {}) };
    const items: TechItem[] = [];

    for (const [pkg, meta] of Object.entries(META_MAP)) {
      if (deps[pkg]) {
        items.push({
          pkg,
          version: deps[pkg].replace(/^[\^~]/, ""),
          ...meta,
        });
      }
    }

    // Add real Browser Platform APIs actually used by USE PLAYER
    const platformApis = [
      { pkg: "web-opfs", name: "OPFS + IndexedDB Hybrid", version: "Web Standard", roleAr: "تخزين الملفات المحلية السريع مع نسخة احتياطية لمنع فقدان الملفات", roleEn: "Fast local file storage with fallback resilience", license: "W3C", url: "https://developer.mozilla.org/en-US/docs/Web/API/File_System_API/Origin_private_file_system", category: "storage" },
      { pkg: "web-fs-access", name: "File System Access API", version: "Web Standard", roleAr: "ربط ملفات ومجلدات الجهاز مباشرة وتشغيلها دون نسخ", roleEn: "Direct device file/folder handles", license: "W3C", url: "https://developer.mozilla.org/en-US/docs/Web/API/File_System_Access_API", category: "storage" },
      { pkg: "web-media-session", name: "Media Session API", version: "Web Standard", roleAr: "التحكم في الموسيقى من شاشة القفل وإشعارات النظام في الخلفية", roleEn: "Background & lock screen media controls", license: "W3C", url: "https://developer.mozilla.org/en-US/docs/Web/API/Media_Session_API", category: "media" },
      { pkg: "web-audio-api", name: "Web Audio API", version: "Web Standard", roleAr: "موازن الصوت (10-Band EQ) وتعزيز الـ Bass والـ Reverb والتضخيم 200%", roleEn: "Real-time DSP audio graph & equalizer", license: "W3C", url: "https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API", category: "media" },
      { pkg: "web-pwa-sw", name: "PWA Service Worker", version: "Web Standard", roleAr: "تثبيت التطبيق والعمل دون اتصال مع تحديثات ذكية", roleEn: "Offline caching & app installation", license: "W3C", url: "https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API", category: "core" },
    ];

    return NextResponse.json({
      app: "USE PLAYER",
      developer: "Joseph MR",
      version: "2.0.0",
      items: [...items, ...platformApis],
      totalInstalled: Object.keys(raw.dependencies || {}).length,
    });
  } catch (e) {
    console.error("GET /api/tech-stack error:", e);
    return NextResponse.json({ items: [], error: "Unable to read tech stack" }, { status: 500 });
  }
}
