"use client";

/**
 * Local in-browser OCR Engine powered by Tesseract.js.
 * Supports Arabic, English, and Mixed Arabic+English text recognition with zero server uploads.
 */

export interface OcrResult {
  text: string;
  confidence: number;
  language: string;
  durationMs: number;
}

export async function runLocalOcr(
  source: string | HTMLCanvasElement | Blob | File,
  lang: "ara+eng" | "ara" | "eng" = "ara+eng",
  onProgress?: (progress: number, status: string) => void
): Promise<OcrResult> {
  const started = performance.now();
  onProgress?.(0.05, "جاري تحميل محرك OCR المحلي...");

  const tesseract = await import("tesseract.js");
  const res = await tesseract.recognize(source, lang, {
    logger: (m) => {
      if (typeof m.progress === "number") {
        onProgress?.(Math.min(0.98, m.progress), m.status || "recognizing");
      }
    },
  });

  onProgress?.(1, "تم استخراج النص بنجاح");
  return {
    text: (res.data.text || "").trim(),
    confidence: Math.round(res.data.confidence || 0),
    language: lang,
    durationMs: Math.round(performance.now() - started),
  };
}
