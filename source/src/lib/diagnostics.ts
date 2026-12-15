import type { DiagnosticIncident } from "./types";

export interface DiagnosticBlueprint {
  code: string;
  operation: string;
  moduleArea: string;
  severity: "info" | "warning" | "error" | "critical";
  summaryAr: string;
  summaryEn: string;
  confirmedRootCause: string;
  likelyCauses: string[];
  dataRisk: "none" | "low" | "medium" | "high";
  resolutionSteps: string[];
  autoFixable: boolean;
  autoFixAction: string | null;
}

export const DIAGNOSTIC_BLUEPRINTS: Record<string, DiagnosticBlueprint> = {
  "104203": {
    code: "104203",
    operation: "opfs_read",
    moduleArea: "storage",
    severity: "error",
    summaryAr: "تعذر العثور على الملف داخل تخزين المتصفح (OPFS / IndexedDB).",
    summaryEn: "File could not be located inside browser OPFS / IndexedDB storage.",
    confirmedRootCause: "الملف المسجل في قاعدة البيانات غير موجود فعليًا في مجلد OPFS الحالي للمتصفح أو تم مسح بيانات الموقع.",
    likelyCauses: [
      "تم فتح التطبيق من متصفح أو جهاز أو وضع تصفح مختلف عن الذي استوردت منه الملف.",
      "قام المتصفح بتحرير مساحة التخزين المؤقت بسبب عدم تفعيل التخزين الدائم (Persistent Storage).",
      "انقطعت عملية الاستيراد السابقة قبل اكتمال كتابة الملف على القرص.",
    ],
    dataRisk: "medium",
    resolutionSteps: [
      "استخدم زر «إعادة ربط الملف» من صفحة التخزين أو البطاقة لاختيار الملف الأصلي من جهازك دون فقد البيانات أو قوائم التشغيل.",
      "فعّل «التخزين الدائم» من صفحة التخزين لمنع المتصفح من مسح ملفاتك.",
      "للنسخ الدائمة التي تعمل على كل الأجهزة، اختر وضع الحفظ «مخزن التطبيق» عند الاستيراد.",
    ],
    autoFixable: true,
    autoFixAction: "open_relink",
  },
  "104204": {
    code: "104204",
    operation: "fs_permission",
    moduleArea: "storage",
    severity: "warning",
    summaryAr: "انتهت صلاحية الوصول المباشر إلى مجلد أو ملف الجهاز.",
    summaryEn: "Direct device file/folder permission has expired or been revoked.",
    confirmedRootCause: "المتصفحات تطلب إعادة تأكيد صلاحية القراءة للملفات المرتبطة مباشرة بعد إعادة فتح التطبيق.",
    likelyCauses: [
      "تم إغلاق المتصفح وإعادة فتحه فانتهت الصلاحية المؤقتة.",
      "تم نقل المجلد أو إعادة تسميته على جهازك.",
    ],
    dataRisk: "none",
    resolutionSteps: [
      "اضغط على زر «تجديد الصلاحية» في صفحة التخزين أو عند فتح الملف.",
      "إذا تم نقل الملف، أعد ربط المجلد من جديد.",
    ],
    autoFixable: true,
    autoFixAction: "request_permission",
  },
  "104507": {
    code: "104507",
    operation: "storage_quota",
    moduleArea: "storage",
    severity: "critical",
    summaryAr: "مساحة التخزين المتاحة في المتصفح ممتلئة أو غير كافية.",
    summaryEn: "Browser storage quota is full or insufficient for this file.",
    confirmedRootCause: "تجاوز حجم الملف المساحة المتبقية المخصصة للتطبيق في المتصفح.",
    likelyCauses: [
      "استيراد فيديوهات أو ملفات كبيرة جدًا داخل OPFS.",
      "تراكم الملفات المؤقتة والنسخ الاحتياطية القديمة.",
    ],
    dataRisk: "low",
    resolutionSteps: [
      "افتح صفحة التخزين ونظّف الملفات المؤقتة بأمان.",
      "أفرغ سلة المحذوفات لحذف الملفات النهائية.",
      "استخدم وضع «الربط المباشر دون نسخ» للملفات الضخمة.",
    ],
    autoFixable: true,
    autoFixAction: "open_storage",
  },
  "103101": {
    code: "103101",
    operation: "import_stream",
    moduleArea: "import",
    severity: "error",
    summaryAr: "فشل رفع أو استيراد أحد الملفات أثناء النقل.",
    summaryEn: "A file failed during streaming import or upload.",
    confirmedRootCause: "توقفت عملية القراءة أو الكتابة التدريجية قبل اكتمال الملف.",
    likelyCauses: [
      "تم إلغاء العملية أو انقطع الاتصال بالخادم.",
      "حجم الملف يتجاوز حد الرفع أو صيغة الملف غير مدعومة.",
      "الملف الأصلي مفتوح أو مقفل في برنامج آخر.",
    ],
    dataRisk: "none",
    resolutionSteps: [
      "اضغط «إعادة المحاولة» لاستئناف الاستيراد.",
      "تأكد من ثبات الاتصال أو اختر وضع الحفظ المحلي (OPFS / IndexedDB).",
    ],
    autoFixable: false,
    autoFixAction: null,
  },
  "105201": {
    code: "105201",
    operation: "media_decode",
    moduleArea: "playback",
    severity: "error",
    summaryAr: "تعذر فك ترميز ملف الصوت أو الفيديو في هذا المتصفح.",
    summaryEn: "Browser could not decode this audio or video codec.",
    confirmedRootCause: "صيغة أو ترميز الملف (Codec) غير مدعوم أصليًا من محرك المتصفح الحالي.",
    likelyCauses: [
      "ملف فيديو بترميز HEVC/MKV/AVI غير مدعوم في المتصفح الحالي.",
      "ملف تالف أو غير مكتمل التنزيل.",
    ],
    dataRisk: "none",
    resolutionSteps: [
      "جرّب فتح الملف عبر متصفح أحدث يدعم الترميز أو حوّله إلى MP4 (H.264/AAC) أو MP3.",
      "تأكد من أن الملف سليم ويعمل خارج التطبيق.",
    ],
    autoFixable: false,
    autoFixAction: null,
  },
  "106301": {
    code: "106301",
    operation: "pdf_render",
    moduleArea: "documents",
    severity: "error",
    summaryAr: "تعذر عرض ملف PDF أو قراءة إحدى صفحاته.",
    summaryEn: "Failed to render PDF document or parse page layer.",
    confirmedRootCause: "حدث خطأ أثناء تحميل محرك PDF.js أو قراءة بيانات المستند.",
    likelyCauses: [
      "ملف PDF محمي بكلمة مرور أو تالف البنية.",
      "فشل تحميل عامل PDF (pdf.worker.min.mjs) في وضع عدم الاتصال.",
      "استهلاك ذاكرة مرتفع لصفحة بدقة ضخمة جدًا.",
    ],
    dataRisk: "none",
    resolutionSteps: [
      "أعد فتح المستند أو خفّض مستوى التكبير مؤقتًا.",
      "تأكد من أن الملف غير محمي بكلمة مرور.",
      "إذا كان مستندًا ممسوحًا ضوئيًا، جرّب زر OCR المحلي.",
    ],
    autoFixable: false,
    autoFixAction: null,
  },
  "107401": {
    code: "107401",
    operation: "ocr_local",
    moduleArea: "ocr",
    severity: "warning",
    summaryAr: "تعذر تشغيل محرك التعرف الضوئي على النصوص (OCR) محليًا.",
    summaryEn: "Local OCR engine failed to initialize or process image.",
    confirmedRootCause: "لم تتوفر ملفات نموذج اللغة العربية/الإنجليزية محليًا أو انقطع الاتصال أثناء أول تحميل للنموذج.",
    likelyCauses: [
      "أول تشغيل لميزة OCR يتطلب تحميل حزمة اللغة مرة واحدة ثم تُحفظ محليًا.",
      "جودة الصورة منخفضة جدًا أو فارغة.",
    ],
    dataRisk: "none",
    resolutionSteps: [
      "اتصل بالإنترنت مرة واحدة لتحميل نموذج اللغة، وبعدها سيعمل محليًا دون اتصال.",
      "يمكنك استخدام التحديد المباشر للنص إذا كان ملف PDF يحتوي على طبقة نصية أصلية.",
    ],
    autoFixable: false,
    autoFixAction: null,
  },
  "108502": {
    code: "108502",
    operation: "external_resolve",
    moduleArea: "external",
    severity: "warning",
    summaryAr: "تعذر تحليل الرابط الخارجي أو جلب بياناته الوصفية.",
    summaryEn: "Failed to resolve external media URL or fetch metadata.",
    confirmedRootCause: "المصدر الخارجي رفض الطلب المباشر أو الرابط غير صالح أو يتطلب صلاحية خاصة.",
    likelyCauses: [
      "حماية CORS أو قيود المنصة (مثل Spotify/YouTube المحمية).",
      "الرابط منتهي الصلاحية أو يشير إلى صفحة HTML وليست ملفًا مباشرًا.",
      "انقطاع الاتصال بالإنترنت.",
    ],
    dataRisk: "none",
    resolutionSteps: [
      "تأكد من صحة الرابط واتصالك بالإنترنت.",
      "إذا كان الرابط لمقطع YouTube أو Spotify، استخدم المشغل المضمن الرسمي.",
      "لروابط البث المباشر تأكد أن الامتداد `.m3u8` أو `.mpd` أو `.mp4`.",
    ],
    autoFixable: false,
    autoFixAction: null,
  },
  "109601": {
    code: "109601",
    operation: "export_media",
    moduleArea: "studio",
    severity: "error",
    summaryAr: "فشل تصدير الملف المعدل أو إنشاء النسخة النهائية.",
    summaryEn: "Failed to export modified media file.",
    confirmedRootCause: "توقف محرك التصدير (Canvas / MediaRecorder) أو تعذر قراءة إطارات الوسائط بسبب قيود الأمان (CORS).",
    likelyCauses: [
      "محاولة تصدير صورة أو فيديو من رابط خارجي لا يسمح بالقراءة.",
      "نفاد الذاكرة أثناء تسجيل فيديو بدقة عالية جدًا.",
    ],
    dataRisk: "none",
    resolutionSteps: [
      "استورد الملف محليًا داخل التطبيق ثم طبّق الفلاتر وصدّره.",
      "اختر دقة تصدير أقل أو صيغة مدعومة مثل PNG / JPEG / WebM.",
    ],
    autoFixable: false,
    autoFixAction: null,
  },
  "101900": {
    code: "101900",
    operation: "unknown_runtime",
    moduleArea: "system",
    severity: "error",
    summaryAr: "حدث خطأ غير متوقع أثناء تنفيذ العملية.",
    summaryEn: "An unexpected runtime error occurred during the operation.",
    confirmedRootCause: "",
    likelyCauses: ["تغير مفاجئ في حالة المتصفح أو استجابة الخادم."],
    dataRisk: "none",
    resolutionSteps: [
      "اضغط «إعادة المحاولة» أو أعد تحميل الصفحة.",
      "أرسل رقم الخطأ إلى مساعد Polar AI للحصول على تشخيص أدق.",
    ],
    autoFixable: false,
    autoFixAction: null,
  },
};

export function collectClientEnvInfo(): Record<string, unknown> {
  if (typeof window === "undefined") return { env: "server" };
  return {
    userAgent: navigator.userAgent.slice(0, 120),
    online: navigator.onLine,
    opfsSupported: "storage" in navigator && typeof navigator.storage.getDirectory === "function",
    fsAccessSupported: "showDirectoryPicker" in window,
    mediaSessionSupported: "mediaSession" in navigator,
    indexedDbSupported: typeof indexedDB !== "undefined",
    devicePixelRatio: window.devicePixelRatio || 1,
    viewport: `${window.innerWidth}x${window.innerHeight}`,
    appVersion: "2.0.0",
  };
}

export function buildDiagnosticIncident(
  code: string,
  extra?: {
    stage?: string;
    technicalReason?: string;
    exceptionName?: string;
    operation?: string;
  }
): DiagnosticIncident {
  const bp = DIAGNOSTIC_BLUEPRINTS[code] || DIAGNOSTIC_BLUEPRINTS["101900"];
  const now = new Date().toISOString();
  const id = `err_${code}_${Date.now().toString(36)}`;
  return {
    id,
    code: bp.code,
    operation: extra?.operation || bp.operation,
    stage: extra?.stage || "runtime",
    severity: bp.severity,
    summaryAr: bp.summaryAr,
    summaryEn: bp.summaryEn,
    technicalReason: extra?.technicalReason || "",
    exceptionName: extra?.exceptionName || "",
    confirmedRootCause: bp.confirmedRootCause,
    likelyCauses: bp.likelyCauses,
    moduleArea: bp.moduleArea,
    dataRisk: bp.dataRisk,
    resolutionSteps: bp.resolutionSteps,
    autoFixable: bp.autoFixable,
    autoFixAction: bp.autoFixAction,
    envInfo: collectClientEnvInfo(),
    createdAt: now,
  };
}

export async function reportDiagnosticError(
  code: string,
  extra?: {
    stage?: string;
    technicalReason?: string;
    exceptionName?: string;
    operation?: string;
  }
): Promise<DiagnosticIncident> {
  const incident = buildDiagnosticIncident(code, extra);
  if (typeof window !== "undefined") {
    try {
      const existing = JSON.parse(localStorage.getItem("use_player_diagnostics") || "[]") as DiagnosticIncident[];
      const next = [incident, ...existing].slice(0, 60);
      localStorage.setItem("use_player_diagnostics", JSON.stringify(next));
    } catch {
      // ignore local storage quota
    }
    try {
      void fetch("/api/diagnostics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(incident),
      });
    } catch {
      // offline-safe
    }
  }
  return incident;
}

export function getLocalDiagnosticByCode(code: string): DiagnosticIncident | null {
  if (typeof window === "undefined") return null;
  try {
    const clean = code.replace(/[^0-9]/g, "");
    const existing = JSON.parse(localStorage.getItem("use_player_diagnostics") || "[]") as DiagnosticIncident[];
    return existing.find((e) => e.code === clean) || null;
  } catch {
    return null;
  }
}

export function extractErrorCodeFromText(text: string): string | null {
  const m = text.match(/\b(10\d{4})\b/);
  return m ? m[1] : null;
}
