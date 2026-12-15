import fs from "node:fs";
import Fuse from "fuse.js";
import { db } from "@/db";
import {
  aiContextState,
  aiMessages,
  diagnosticLogs,
  folders,
  mediaFiles,
  playbackState,
  playlistItems,
  playlists,
} from "@/db/schema";
import { asc, desc, eq } from "drizzle-orm";
import type {
  AiClientAction,
  AiDisambiguationOption,
  AppTab,
  MediaFileItem,
  ThinkingStep,
} from "@/lib/types";
import { classifyCommand, normalizeText, type NlpClassification } from "./polar-engine";
import { DIAGNOSTIC_BLUEPRINTS, extractErrorCodeFromText } from "@/lib/diagnostics";
import { APP_THEMES, COLOR_MIXES, VISUALIZER_STYLES } from "@/lib/themes-catalog";
import {
  ensureSystemDefaults,
  generateId,
  getDefaultFolderIdForCategory,
  getVaultDiskUsage,
  resolveSafePath,
  VAULT_DIR,
} from "@/lib/vault";
import { serializeMediaFile } from "@/lib/media-serializers";
import { EQ_PRESETS, formatBytes, formatDuration, safeJsonParse, sanitizeFileName } from "@/lib/utils";

export interface AiExecutionResult {
  reply: string;
  classification: NlpClassification;
  actions: AiClientAction[];
  matchedFiles?: Array<{ id: string; title: string; category: string; artist: string; coverUrl: string | null }>;
  thinkingSteps?: ThinkingStep[];
  disambiguationOptions?: AiDisambiguationOption[];
  diagnosticCode?: string | null;
}

// Huge pool of varied natural responses (Egyptian Arabic, Fusha, English) — never repeats robotically
function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function detectStyle(raw: string): "egyptian" | "ar" | "en" {
  if (/[\u0600-\u06FF]/.test(raw)) {
    if (/(بقولك|بص|يعم|يسطا|عايز|خلي|حط|شيل|رجع|اللي|بتاع|كده|دلوقتي|معلش|أحا|احا|أوعا|اوعى|برضو|ليه|فاهمني|ايوه|أيوة|آه|حاضر|يلا|تمام|شغال|هات|امسح|متعملش|مش|ده|دي|دول|تاني|أبيوسف|فيروز)/.test(raw)) {
      return "egyptian";
    }
    return "ar";
  }
  return "en";
}

function stripFillers(raw: string): string {
  return raw
    .replace(/\b(بقولك|بص يا سيدي|بص يعم|بص|يعم|يا عم|يسطا|يا اسطى|يا صاحبي|يا زميلي|يا معلم|يا بولار|يا مساعد|معلش|لو سمحت|من فضلك|ياريت|ممكن|أحا|احا|طب|يعني|فاهمني|برضو|كده|بالله عليك|hey polar|yo|please|pls|could you|can you|just|bro|man)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function parseArabicNumber(raw: string): number | null {
  const map: Record<string, number> = {
    "صفر": 0, "واحد": 1, "اتنين": 2, "اثنين": 2, "اثنان": 2, "تلاتة": 3, "ثلاثة": 3,
    "اربعة": 4, "أربعة": 4, "خمسة": 5, "ستة": 6, "سبعة": 7, "تمانية": 8, "ثمانية": 8,
    "تسعة": 9, "عشرة": 10, "خمستاشر": 15, "خمسة عشر": 15, "عشرين": 20, "تلاتين": 30,
    "ثلاثين": 30, "اربعين": 40, "خمسين": 50, "ستين": 60, "نص": 50, "نصف": 50,
    "ربع": 25, "الاول": 1, "الأول": 1, "اول": 1, "first": 1,
    "التاني": 2, "الثاني": 2, "تاني": 2, "ثاني": 2, "second": 2,
    "التالت": 3, "الثالث": 3, "تالت": 3, "third": 3,
    "الرابع": 4, "fourth": 4,
    "الاخير": -1, "الأخير": -1, "last": -1,
  };
  const digit = raw.match(/(\d+(?:\.\d+)?)/);
  if (digit) return Number(digit[1]);
  const lower = raw.toLowerCase();
  for (const [k, v] of Object.entries(map)) {
    if (lower.includes(k)) return v;
  }
  return null;
}

async function getOrCreateContext() {
  const rows = await db.select().from(aiContextState).where(eq(aiContextState.id, "default")).limit(1);
  if (rows[0]) return rows[0];
  const [created] = await db
    .insert(aiContextState)
    .values({ id: "default" })
    .onConflictDoNothing()
    .returning();
  if (created) return created;
  const fallback = await db.select().from(aiContextState).where(eq(aiContextState.id, "default")).limit(1);
  return fallback[0];
}

async function patchContext(patch: Partial<typeof aiContextState.$inferInsert>) {
  await db
    .update(aiContextState)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(aiContextState.id, "default"));
}

function toDisambiguationOption(m: MediaFileItem, folderMap: Map<string, string>): AiDisambiguationOption {
  return {
    id: m.id,
    title: m.title,
    artist: m.artist || "",
    album: m.album || "",
    category: m.category,
    durationSec: m.durationSec || 0,
    folderName: m.folderId ? folderMap.get(m.folderId) : undefined,
    coverUrl: m.coverUrl,
    extension: m.extension,
  };
}

function formatDiagnosticDiagnosis(
  code: string,
  row: typeof diagnosticLogs.$inferSelect | null,
  style: "egyptian" | "ar" | "en"
): string {
  const bp = DIAGNOSTIC_BLUEPRINTS[code] || DIAGNOSTIC_BLUEPRINTS["101900"];
  const summary = style === "en" ? (row?.summaryEn || bp.summaryEn) : (row?.summaryAr || bp.summaryAr);
  const confirmed = row?.confirmedRootCause || bp.confirmedRootCause;
  const likely = row ? safeJsonParse<string[]>(row.likelyCausesJson, bp.likelyCauses) : bp.likelyCauses;
  const steps = row ? safeJsonParse<string[]>(row.resolutionStepsJson, bp.resolutionSteps) : bp.resolutionSteps;
  const area = row?.moduleArea || bp.moduleArea;
  const risk = row?.dataRisk || bp.dataRisk;
  const techReason = row?.technicalReason ? `\n• التفاصيل التقنية المسجلة: \`${row.technicalReason}\`` : "";

  if (style === "en") {
    return [
      `### Diagnostic Report · Error \`${code}\``,
      `1. **What happened:** ${summary}`,
      `2. **Confirmed Root Cause:** ${confirmed || "Not yet confirmed from runtime telemetry; see likely causes below."}`,
      `3. **Likely Causes:**\n${likely.map((c) => `   - ${c}`).join("\n")}`,
      `4. **Affected Module:** \`${area}\``,
      `5. **Data Risk:** \`${risk}\``,
      `6. **How to Fix:**\n${steps.map((s, i) => `   ${i + 1}. ${s}`).join("\n")}`,
      `7. **Auto-fix:** ${bp.autoFixable ? "Guided recovery action is available (e.g. Relink / Storage settings)." : "Requires manual action listed above."}`,
      row?.technicalReason ? `\nRecorded detail: \`${row.technicalReason}\`` : "",
    ]
      .filter(Boolean)
      .join("\n");
  }

  return [
    style === "egyptian"
      ? `تمام، فتحت سجل التشخيص للخطأ **\`${code}\`** — خليني أشرحلك بالظبط إيه اللي حصل:`
      : `### تقرير تشخيص الخطأ **\`${code}\`**`,
    `1. **إيه اللي حصل؟** ${summary}`,
    `2. **السبب المؤكد:** ${confirmed || "مفيش سبب وحيد مؤكد 100% من السجل — دي الاحتمالات الأقرب:"}`,
    `3. **الأسباب المحتملة:**\n${likely.map((c) => `   • ${c}`).join("\n")}`,
    `4. **الجزء المسؤول:** \`${area}\`${techReason}`,
    `5. **هل في خطر على ملفاتك؟** ${
      risk === "none" ? "لا، ملفاتك سليمة تمامًا." : risk === "low" ? "خطر منخفض جدًا (الملفات الأصلية آمنة)." : "متوسط — لو الملف في OPFS ومفقود هتحتاج تعيد ربطه من جهازك، بس بياناته في المكتبة محفوظة."
    }`,
    `6. **تحلها إزاي؟**\n${steps.map((s, i) => `   ${i + 1}. ${s}`).join("\n")}`,
    `7. **أقدر أصلحها تلقائي؟** ${bp.autoFixable ? "آه، أقدر أفتحلك أداة الإصلاح/الربط مباشرة من صفحة التخزين." : "محتاجة الخطوة اليدوية اللي فوق."}`,
  ].join("\n\n");
}

function findMediaMatches(query: string, pool: MediaFileItem[]): MediaFileItem[] {
  const q = normalizeText(query);
  if (!q) return [];
  const exact = pool.filter(
    (m) =>
      normalizeText(m.title) === q ||
      normalizeText(m.originalName) === q ||
      normalizeText(m.artist) === q ||
      normalizeText(m.album) === q
  );
  if (exact.length > 0) return exact;

  const partial = pool.filter(
    (m) =>
      normalizeText(m.title).includes(q) ||
      normalizeText(m.artist).includes(q) ||
      normalizeText(m.album).includes(q) ||
      normalizeText(m.originalName).includes(q)
  );
  if (partial.length > 0) return partial;

  const fuse = new Fuse(pool, {
    keys: [
      { name: "title", weight: 0.45 },
      { name: "artist", weight: 0.25 },
      { name: "album", weight: 0.15 },
      { name: "originalName", weight: 0.15 },
    ],
    threshold: 0.42,
    includeScore: true,
  });
  return fuse.search(query).slice(0, 8).map((r) => r.item);
}

export async function executePolarCommand(
  rawMessage: string,
  attachedCoverUrl: string | null = null,
  thinking = false
): Promise<AiExecutionResult> {
  await ensureSystemDefaults();
  const started = performance.now();
  const thinkingSteps: ThinkingStep[] = [];
  const style = detectStyle(rawMessage);
  const cleaned = stripFillers(rawMessage);
  const norm = normalizeText(cleaned || rawMessage);
  const actions: AiClientAction[] = [];

  thinkingSteps.push({
    step: "1. تحليل اللغة والسياق",
    status: "done",
    detail: `النمط المكتشف: ${style === "egyptian" ? "عامية مصرية" : style === "ar" ? "عربية فصحى" : "English"} · النص بعد التنقية: "${cleaned || rawMessage}"`,
  });

  const [ctx, allMediaRows, folderRows, playlistRows, stateRows] = await Promise.all([
    getOrCreateContext(),
    db.select().from(mediaFiles).orderBy(desc(mediaFiles.updatedAt)),
    db.select().from(folders).orderBy(asc(folders.sortOrder)),
    db.select().from(playlists).orderBy(asc(playlists.sortOrder)),
    db.select().from(playbackState).where(eq(playbackState.id, "default")).limit(1),
  ]);

  const allMedia = allMediaRows.map(serializeMediaFile);
  const activeMedia = allMedia.filter((m) => !m.isTrashed);
  const trashedMedia = allMedia.filter((m) => m.isTrashed);
  const folderMap = new Map(folderRows.map((f) => [f.id, f.name]));
  const state = stateRows[0];
  const baseStats = classifyCommand(cleaned || rawMessage).corpusStats;

  const buildMeta = (intent: string, confidence = 0.96, matchedPattern = cleaned || rawMessage): NlpClassification => ({
    intent,
    confidence,
    matchedPattern,
    canonical: norm,
    typoCorrected: null,
    detectedLang: style === "en" ? "en" : "ar",
    latencyMs: Math.round(performance.now() - started),
    corpusStats: baseStats,
  });

  // 1) Cancellation of pending operation ("خلاص متعملش كده", "الغي", "cancel")
  if (/^(خلاص|الغي|إلغاء|الغ|مش عايز|متعملش|وقف العملية|سيبك|cancel|nevermind|never mind|abort|stop that)\b/i.test(norm) && ctx.pendingAction) {
    await patchContext({ pendingAction: null, pendingTargetId: null, pendingTargetTitle: null, lastCandidatesJson: "[]" });
    thinkingSteps.push({ step: "2. إلغاء المهمة المعلقة", status: "done", detail: `تم إلغاء: ${ctx.pendingAction}` });
    return {
      reply:
        style === "en"
          ? pick(["Got it — cancelled the pending action.", "No problem, dropped that request.", "All clear, nothing was changed."])
          : style === "egyptian"
          ? pick(["تمام يا باشا، لغيت اللي كنا هنعمله ومفيش حاجة اتغيرت.", "ولا يهمك، خلاص سبتها زي ما هي.", "ماشي، لغيت العملية دي فورًا."])
          : "تم إلغاء العملية المعلقة بنجاح ولم يتم إجراء أي تعديل.",
      classification: buildMeta("cancel_pending", 0.98),
      actions: [],
      thinkingSteps: thinking ? thinkingSteps : undefined,
    };
  }

  // 2) Attached Cover Image with PENDING Context ("ابعتلي الصورة" → user sends image only!)
  if (attachedCoverUrl && ctx.pendingAction === "await_cover_image" && ctx.pendingTargetId) {
    const target = activeMedia.find((m) => m.id === ctx.pendingTargetId);
    if (target) {
      await db.update(mediaFiles).set({ coverUrl: attachedCoverUrl, updatedAt: new Date() }).where(eq(mediaFiles.id, target.id));
      await patchContext({ pendingAction: null, pendingTargetId: null, pendingTargetTitle: null });
      actions.push({ type: "REFRESH_LIBRARY" });
      thinkingSteps.push({ step: "2. استكمال سياق معلق", status: "done", detail: `تم ربط الصورة المرفقة تلقائيًا كغلاف للملف "${target.title}".` });
      return {
        reply:
          style === "en"
            ? `Done! I applied that image straight as the cover for **${target.title}**.`
            : pick([
                `أيوة كده! حطيت الصورة دي غلاف لملف **«${target.title}»** على طول من غير ما تحتاج تكتب حاجة.`,
                `تم يا فنان، غلاف **«${target.title}»** اتغير للصورة اللي بعتها.`,
                `تمام جدًا، اعتمدت الصورة الجديدة كغلاف رسمي لـ **«${target.title}»**.`,
              ]),
        classification: buildMeta("apply_pending_cover", 0.99),
        actions,
        thinkingSteps: thinking ? thinkingSteps : undefined,
      };
    }
  }

  // 3) User asks to change cover without sending image yet -> set pendingAction!
  if (/(غير الغلاف|حط غلاف|بدل الغلاف|تغيير الغلاف|صورة غلاف|change cover|set cover)/i.test(rawMessage) && !attachedCoverUrl) {
    const target = activeMedia.find((m) => m.id === (state?.activeMediaId || ctx.lastFocusedMediaId)) || activeMedia[0];
    if (target) {
      await patchContext({ pendingAction: "await_cover_image", pendingTargetId: target.id, pendingTargetTitle: target.title });
      return {
        reply:
          style === "en"
            ? `Sure! Send me the image you want as the cover for **${target.title}** (you don't even need to type anything).`
            : pick([
                `حاضر! ابعتلي الصورة اللي عايز تحطها غلاف لـ **«${target.title}»** وأنا هركبها تلقائي أول ما توصل.`,
                `أكيد، ارفع الصورة هنا فقط من غير أي كلام وأنا هحطها غلاف لملف **«${target.title}»**.`,
              ]),
        classification: buildMeta("request_cover_image", 0.97),
        actions: [],
        thinkingSteps: thinking ? thinkingSteps : undefined,
      };
    }
  }

  // 4) Follow-up selection on previous Disambiguation Candidates ("الأول", "التاني", "اللي مدته أطول", "بتاع فيروز")
  const savedCandidates = safeJsonParse<AiDisambiguationOption[]>(ctx.lastCandidatesJson, []);
  if (savedCandidates.length > 0) {
    const pickNum = parseArabicNumber(cleaned);
    let chosen: AiDisambiguationOption | null = null;
    if (pickNum !== null && rawMessage.trim().split(/\s+/).length <= 5) {
      if (pickNum === -1) chosen = savedCandidates[savedCandidates.length - 1];
      else if (pickNum >= 1 && pickNum <= savedCandidates.length) chosen = savedCandidates[pickNum - 1];
    } else if (/(مدته اطول|الاطول|أطول|longest)/i.test(norm)) {
      chosen = [...savedCandidates].sort((a, b) => b.durationSec - a.durationSec)[0];
    } else if (/(مدته اقصر|الاقصر|أقصر|shortest)/i.test(norm)) {
      chosen = [...savedCandidates].sort((a, b) => a.durationSec - b.durationSec)[0];
    } else {
      const candidateMatch = savedCandidates.find(
        (c) => (c.artist && norm.includes(normalizeText(c.artist))) || (c.folderName && norm.includes(normalizeText(c.folderName)))
      );
      if (candidateMatch) chosen = candidateMatch;
    }

    if (chosen) {
      await patchContext({ lastCandidatesJson: "[]", lastFocusedMediaId: chosen.id });
      const actType = chosen.category === "audio" ? "PLAY_FILE" : "OPEN_FILE";
      actions.push({ type: actType, payload: { id: chosen.id } });
      thinkingSteps.push({ step: "2. حسم الاختيار من القائمة السابقة", status: "done", detail: `تم تحديد "${chosen.title}"` });
      return {
        reply:
          style === "en"
            ? `Playing **${chosen.title}** now.`
            : pick([
                `فهمتك تمام! هشغّلك **«${chosen.title}»** دلوقتي.`,
                `حاضر، اختيار حلو — جاري تشغيل **«${chosen.title}»**.`,
                `تم يا باشا، شغّلتلك **«${chosen.title}»**.`,
              ]),
        classification: buildMeta("select_disambiguation", 0.99),
        actions,
        thinkingSteps: thinking ? thinkingSteps : undefined,
      };
    }
  }

  // 5) Smart Error Diagnostics Lookup (e.g. "اشرح الخطأ 104203", "104203", "إيه الخطأ ده 105201")
  const errorCode = extractErrorCodeFromText(rawMessage);
  if (errorCode || /(اشرح الخطا|اشرح الخطأ|سبب الخطا|explain error|error code|diagnostic)/i.test(norm)) {
    const codeToExplain = errorCode || "104203";
    const [latestLog] = await db
      .select()
      .from(diagnosticLogs)
      .where(eq(diagnosticLogs.code, codeToExplain))
      .orderBy(desc(diagnosticLogs.createdAt))
      .limit(1);

    thinkingSteps.push({
      step: "2. فحص سجل تشخيص الأخطاء",
      status: latestLog ? "done" : "info",
      detail: latestLog ? `تم العثور على حادثة مسجلة للرمز ${codeToExplain}` : `تم استخدام قاعدة المعرفة المرجعية للرمز ${codeToExplain}`,
    });
    return {
      reply: formatDiagnosticDiagnosis(codeToExplain, latestLog || null, style),
      classification: buildMeta("explain_error", 0.99, codeToExplain),
      actions: [],
      diagnosticCode: codeToExplain,
      thinkingSteps: thinking ? thinkingSteps : undefined,
    };
  }

  // 6) Compound Multi-Command Support ("وبعدين", "وبعدها", "ثم")
  const segments = cleaned.split(/\s+(?:وبعدين|وبعدها|وبعد كده|ثم|and then)\s+/i).filter((s) => s.trim().length > 2);
  if (segments.length >= 2) {
    const subReplies: string[] = [];
    const combinedActions: AiClientAction[] = [];
    const combinedSteps: ThinkingStep[] = [...thinkingSteps];
    for (let i = 0; i < Math.min(segments.length, 4); i++) {
      const sub = await executePolarCommand(segments[i], null, false);
      subReplies.push(`• ${sub.reply}`);
      combinedActions.push(...sub.actions);
      combinedSteps.push({ step: `خطوة ${i + 1}: ${segments[i]}`, status: "done", detail: sub.classification.intent });
    }
    return {
      reply: (style === "en" ? "Executed all steps:\n" : "نفذتلك الأوامر كلها ورا بعض:\n") + subReplies.join("\n"),
      classification: buildMeta("compound_command", 0.95),
      actions: combinedActions,
      thinkingSteps: thinking ? combinedSteps : undefined,
    };
  }

  // 7) Context-aware "رجع X" — Restore Deleted File vs Seek Back Time!
  if (/^(رجع|استرجع|استعد|هاتلي تاني|restore|undo delete|bring back)\b/i.test(norm)) {
    const timeMatch = norm.match(/(\d+)\s*(ثانية|ثانيه|ثواني|دقيقة|دقيقه|sec|second|min|minute)/i);
    if (timeMatch) {
      const val = Number(timeMatch[1]);
      const delta = /(دقيقة|دقيقه|min)/i.test(timeMatch[2]) ? val * 60 : val;
      actions.push({ type: "SEEK_DELTA", payload: { deltaSec: -delta } });
      return {
        reply:
          style === "en"
            ? `Rewound ${delta} seconds.`
            : pick([`رجّعتلك ${delta} ثانية لورا.`, `تمام، رجعنا ${delta} ثانية.`]),
        classification: buildMeta("seek_backward", 0.99),
        actions,
        thinkingSteps: thinking ? thinkingSteps : undefined,
      };
    }

    // Restore last deleted or matched trashed file!
    const targetName = cleaned.replace(/^(رجع|استرجع|استعد|restore|bring back|اللي مسحته|اللي اتحذف|الملف)\s*/gi, "").trim();
    let trashedTarget: MediaFileItem | undefined;
    if (/(اللي مسحته|اللي اتحذف|اخر|آخر|last deleted)/i.test(rawMessage) && ctx.lastDeletedMediaId) {
      trashedTarget = trashedMedia.find((m) => m.id === ctx.lastDeletedMediaId);
    }
    if (!trashedTarget && targetName) {
      trashedTarget = findMediaMatches(targetName, trashedMedia)[0];
    }
    if (!trashedTarget && trashedMedia.length > 0) {
      trashedTarget = trashedMedia[0];
    }

    if (trashedTarget) {
      await db.update(mediaFiles).set({ isTrashed: false, trashedAt: null, updatedAt: new Date() }).where(eq(mediaFiles.id, trashedTarget.id));
      await patchContext({ lastDeletedMediaId: null, lastFocusedMediaId: trashedTarget.id });
      actions.push({ type: "REFRESH_LIBRARY" }, { type: "UNDO_DELETE", payload: { id: trashedTarget.id } });
      thinkingSteps.push({
        step: "2. تمييز ذكي للسياق",
        status: "done",
        detail: `فُهم «رجع» كأمر استعادة ملف محذوف ("${trashedTarget.title}") وليس رجوعًا زمنيًا داخل المشغل.`,
      });
      return {
        reply:
          style === "en"
            ? `Restored **${trashedTarget.title}** back from Trash!`
            : pick([
                `مفهوم! رجّعتلك **«${trashedTarget.title}»** من سلة المحذوفات فورًا ومكانه رجع زي ما كان.`,
                `ولا تقلق، **«${trashedTarget.title}»** رجع لمكتبتك سليم تمامًا.`,
              ]),
        classification: buildMeta("restore_file", 0.98),
        actions,
        thinkingSteps: thinking ? thinkingSteps : undefined,
      };
    }

    // No trashed file exists → gently treat as seek back 10s
    actions.push({ type: "SEEK_DELTA", payload: { deltaSec: -10 } });
    return {
      reply:
        style === "en"
          ? "Nothing found in Trash to restore, so I rewound playback by 10 seconds instead."
          : "سلة المحذوفات فاضية حاليًا، فرجّعتلك التشغيل 10 ثوانٍ لورا.",
      classification: buildMeta("seek_backward_fallback", 0.85),
      actions,
      thinkingSteps: thinking ? thinkingSteps : undefined,
    };
  }

  // 8) Play ANY song ("شغل أي أغنية", "شغل حاجة", "play something")
  if (/(شغل|سمعني|هات|اسمع|play)\s+(اي|أي|حاجه|حاجة|موسيقي|موسيقى|اغنيه|اغنية|أغنية|تراك|anything|something|random|music)/i.test(norm) && !/(لـ|بتاع|by|from|من ألبوم|من البوم|\sل\S{2,})/i.test(cleaned)) {
    const audios = activeMedia.filter((m) => m.category === "audio");
    const pool = audios.length > 0 ? audios : activeMedia;
    if (pool.length === 0) {
      return {
        reply:
          style === "en"
            ? "Your library is empty right now. Import a song or paste a YouTube/Spotify link!"
            : "مكتبتك فاضية دلوقتي يا صاحبي! استورد كام أغنية أو الصق رابط YouTube/Spotify وهشغلها فورًا.",
        classification: buildMeta("play_any_empty", 0.95),
        actions: [{ type: "OPEN_IMPORT" }],
        thinkingSteps: thinking ? thinkingSteps : undefined,
      };
    }
    const chosen = pick(pool);
    await patchContext({ lastFocusedMediaId: chosen.id });
    actions.push({ type: chosen.category === "audio" ? "PLAY_FILE" : "OPEN_FILE", payload: { id: chosen.id } });
    thinkingSteps.push({ step: "2. اختيار ذكي لمقطع متاح", status: "done", detail: `تم اختيار "${chosen.title}" دون البحث الحرفي عن عبارة "أي أغنية".` });
    return {
      reply:
        style === "en"
          ? pick([`Spinning **${chosen.title}** for you!`, `Let's listen to **${chosen.title}**.`, `Here's a great pick: **${chosen.title}**.`])
          : pick([
              `على ذوقي بقى! هشغّلك **«${chosen.title}»** ${chosen.artist ? `لـ ${chosen.artist}` : ""}.`,
              `يلا نسمع **«${chosen.title}»** دلوقتي.`,
              `اخترتلك **«${chosen.title}»** — انبسط!`,
              `شغّلتلك **«${chosen.title}»**، لو مش عاجباك قولي «غيرها».`,
            ]),
      classification: buildMeta("play_any", 0.99),
      actions,
      thinkingSteps: thinking ? thinkingSteps : undefined,
    };
  }

  // 9) Theme / Color Mix / Visualizer / Settings / Studio control via AI
  if (/(ثيم|مظهر|شكل التطبيق|theme|الوان|ألوان|ميكس|color mix|بصريات|فلاتر|فلتر|filter|visualizer)/i.test(norm)) {
    const matchedTheme = APP_THEMES.find(
      (t) => norm.includes(normalizeText(t.nameAr)) || norm.includes(normalizeText(t.nameEn)) || norm.includes(t.id) || (t.id === "soft-alabaster" && /(فاتح|ابيض|أبيض|light)/i.test(norm)) || (t.id === "cinema-noir" && /(سينما|ذهب|cinema|gold)/i.test(norm)) || (t.id === "vision-glass" && /(زجاج|glass)/i.test(norm)) || (t.id === "cyber-hud" && /(سايبر|نيون|cyber|neon)/i.test(norm)) || (t.id === "classic-os" && /(اصلي|أصلي|عادي|classic)/i.test(norm))
    );
    if (matchedTheme) {
      actions.push({ type: "SET_THEME", payload: { themeId: matchedTheme.id } });
      return {
        reply:
          style === "en"
            ? `Switched theme to **${matchedTheme.nameEn}**!`
            : pick([`غيرتلك الثيم لـ **${matchedTheme.nameAr}** — إيه رأيك في الشكل؟`, `تم تطبيق ثيم **${matchedTheme.nameAr}** فورًا.`]),
        classification: buildMeta("set_theme", 0.97),
        actions,
        thinkingSteps: thinking ? thinkingSteps : undefined,
      };
    }

    const matchedMix = COLOR_MIXES.find((m) => norm.includes(normalizeText(m.nameAr)) || norm.includes(normalizeText(m.nameEn)) || (m.id === "royal-gold" && /(ذهب|gold)/i.test(norm)) || (m.id === "emerald-studio" && /(زمرد|اخضر|أخضر|emerald|green)/i.test(norm)) || (m.id === "sunset-bloom" && /(غروب|برتقالي|sunset)/i.test(norm)));
    if (matchedMix) {
      actions.push({ type: "SET_COLOR_MIX", payload: { mixId: matchedMix.id } });
      return {
        reply: style === "en" ? `Applied **${matchedMix.nameEn}** color mix!` : `حطيتلك ميكس الألوان **${matchedMix.nameAr}** على طول.`,
        classification: buildMeta("set_color_mix", 0.96),
        actions,
        thinkingSteps: thinking ? thinkingSteps : undefined,
      };
    }

    const matchedVis = VISUALIZER_STYLES.find((v) => norm.includes(normalizeText(v.nameAr)) || (v.id === "vinyl" && /(اسطوان|أسطوان|فينيل|vinyl)/i.test(norm)) || (v.id === "wave" && /(موج|wave)/i.test(norm)) || (v.id === "orb" && /(داير|دائر|هال|orb)/i.test(norm)));
    if (matchedVis) {
      actions.push({ type: "SET_VISUALIZER", payload: { style: matchedVis.id } });
      return {
        reply: style === "en" ? `Switched visualizer to **${matchedVis.nameEn}**.` : `فعلت بصريات **${matchedVis.nameAr}** في المشغل.`,
        classification: buildMeta("set_visualizer", 0.96),
        actions,
        thinkingSteps: thinking ? thinkingSteps : undefined,
      };
    }

    if (/(فلتر|فلاتر|filter|تعديل الصوره|تعديل الفيديو)/i.test(norm)) {
      actions.push({ type: "OPEN_STUDIO" });
      return {
        reply: style === "en" ? "Opening the Filters & Export Studio." : "فتحتلك استوديو الفلاتر والتعديلات والتصدير — جرب الفلاتر بالمعاينة الحية!",
        classification: buildMeta("open_studio", 0.97),
        actions,
        thinkingSteps: thinking ? thinkingSteps : undefined,
      };
    }

    actions.push({ type: "OPEN_SETTINGS", payload: { tab: "themes" } });
    return {
      reply: style === "en" ? "Opened Themes & Colors in Settings." : "فتحتلك قسم الثيمات والألوان في الإعدادات عشان تختار على مزاجك.",
      classification: buildMeta("open_settings_themes", 0.95),
      actions,
      thinkingSteps: thinking ? thinkingSteps : undefined,
    };
  }

  // 10) Create Playlist (+ optional items!)
  if (/(اعمل قائمة|انشئ قائمة|أنشئ قائمة|سوي قائمة|create playlist|new playlist)/i.test(norm)) {
    const quoted = [...rawMessage.matchAll(/["'«»]([^"'«»]+)["'«»]/g)].map((m) => m[1]);
    let name = quoted[0] || cleaned.replace(/^(اعمل|انشئ|أنشئ|سوي|create|new)\s+(قائمة|بلايليست|playlist)\s*(تشغيل)?\s*(باسم|اسمها|called|named)?/i, "").split(/\s+(?:وحط فيها|وحط فيه|وضيف|وإضافة|with|add)\s+/i)[0].trim();
    if (!name) name = style === "en" ? "My Playlist" : "قائمتي الجديدة";
    const plId = generateId("pl");
    await db.insert(playlists).values({ id: plId, name: sanitizeFileName(name), sortOrder: playlistRows.length });

    // Check if user also asked to add tracks inside ("وحط فيها كذا وكذا")
    const addPart = rawMessage.split(/\s+(?:وحط فيها|وحط فيه|وضيف فيها|وضيف|with|add)\s+/i)[1];
    let addedCount = 0;
    if (addPart) {
      const names = addPart.split(/\s+(?:و|,|،|and)\s+/i).map((s) => s.trim()).filter(Boolean);
      for (const n of names) {
        const hit = findMediaMatches(n, activeMedia)[0];
        if (hit) {
          await db.insert(playlistItems).values({ id: generateId("pli"), playlistId: plId, mediaFileId: hit.id, position: addedCount++ });
        }
      }
    }
    await patchContext({ lastPlaylistId: plId });
    actions.push({ type: "REFRESH_LIBRARY" }, { type: "NAVIGATE_TAB", payload: { tab: "playlists" } });
    return {
      reply:
        style === "en"
          ? `Created playlist **${name}**${addedCount ? ` and added ${addedCount} track(s)` : ""}.`
          : `عملتلك قائمة **«${name}»**${addedCount ? ` وحطيت فيها ${addedCount} ملف` : ""}.`,
      classification: buildMeta("create_playlist", 0.98),
      actions,
      thinkingSteps: thinking ? thinkingSteps : undefined,
    };
  }

  // 11) Rename or change Artist/Album metadata
  if (/(غير اسم الفنان|عدل الفنان|غير الفنان|change artist|set artist)/i.test(norm)) {
    const target = activeMedia.find((m) => m.id === (state?.activeMediaId || ctx.lastFocusedMediaId));
    const newArtist = cleaned.replace(/.*?(غير|عدل|خلي|change|set)\s+(اسم\s+)?(الفنان|المغني|artist)\s*(لـ|إلى|الى|ل|to|باسم)?/i, "").trim();
    if (target && newArtist) {
      await db.update(mediaFiles).set({ artist: newArtist, updatedAt: new Date() }).where(eq(mediaFiles.id, target.id));
      actions.push({ type: "REFRESH_LIBRARY" });
      return {
        reply: style === "en" ? `Updated artist for **${target.title}** to **${newArtist}**.` : `عدّلت اسم الفنان في **«${target.title}»** وبقى **${newArtist}**.`,
        classification: buildMeta("edit_artist", 0.97),
        actions,
        thinkingSteps: thinking ? thinkingSteps : undefined,
      };
    }
  }

  if (/(غير الالبوم|غير الألبوم|عدل الالبوم|change album|set album)/i.test(norm)) {
    const target = activeMedia.find((m) => m.id === (state?.activeMediaId || ctx.lastFocusedMediaId));
    const newAlbum = cleaned.replace(/.*?(غير|عدل|خلي|change|set)\s+(اسم\s+)?(الالبوم|الألبوم|album)\s*(لـ|إلى|الى|ل|to|باسم)?/i, "").trim();
    if (target && newAlbum) {
      await db.update(mediaFiles).set({ album: newAlbum, updatedAt: new Date() }).where(eq(mediaFiles.id, target.id));
      actions.push({ type: "REFRESH_LIBRARY" });
      return {
        reply: style === "en" ? `Updated album for **${target.title}** to **${newAlbum}**.` : `تمام، ألبوم **«${target.title}»** بقى **${newAlbum}**.`,
        classification: buildMeta("edit_album", 0.97),
        actions,
        thinkingSteps: thinking ? thinkingSteps : undefined,
      };
    }
  }

  // 12) Play specific song / artist / album with Disambiguation Cards!
  if (/(شغل|سمعني|اسمع|افتح|هات|play|open)\s+/i.test(cleaned)) {
    const query = cleaned
      .replace(/^(شغل|سمعني|اسمع|افتح|هات|play|open)\s+(اغنيه|اغنية|أغنية|ملف|فيديو|صوره|صورة|مستند|حاجه|حاجة|تراك|song|track|video|file|music)?\s*(لـ|بتاع|بتاعه|بتاعة|من ألبوم|من البوم|by|from|ل(?=\S))?\s*/i, "")
      .trim();

    if (query.length >= 2) {
      const matches = findMediaMatches(query, activeMedia);
      thinkingSteps.push({
        step: "2. البحث الذكي في المكتبة",
        status: matches.length ? "done" : "warn",
        detail: `تم العثور على ${matches.length} نتيجة مطابقة لـ "${query}"`,
      });

      if (matches.length === 1) {
        const chosen = matches[0];
        await patchContext({ lastFocusedMediaId: chosen.id, lastCandidatesJson: "[]" });
        actions.push({ type: chosen.category === "audio" ? "PLAY_FILE" : "OPEN_FILE", payload: { id: chosen.id } });
        return {
          reply:
            style === "en"
              ? `Playing **${chosen.title}**${chosen.artist ? ` by ${chosen.artist}` : ""}.`
              : pick([
                  `لقيتلك **«${chosen.title}»** — شغالة دلوقتي!`,
                  `أهي **«${chosen.title}»** ${chosen.artist ? `بتاعة ${chosen.artist}` : ""}، استمتع.`,
                  `تمام، شغلت **«${chosen.title}»** فورًا.`,
                ]),
          classification: buildMeta("play_specific", 0.97),
          actions,
          matchedFiles: matches.map((m) => ({ id: m.id, title: m.title, category: m.category, artist: m.artist, coverUrl: m.coverUrl })),
          thinkingSteps: thinking ? thinkingSteps : undefined,
        };
      }

      if (matches.length > 1) {
        const options = matches.slice(0, 6).map((m) => toDisambiguationOption(m, folderMap));
        await patchContext({ lastCandidatesJson: JSON.stringify(options) });
        return {
          reply:
            style === "en"
              ? `I found ${matches.length} matches for **${query}**. Pick the one you meant (click a card or say "first", "second", "the longest"):`
              : pick([
                  `لقيتلك أكتر من حاجة قريبة من **«${query}»** — اختار اللي تقصدها من الكروت تحت أو قولي «الأول» / «التاني» / «اللي مدته أطول»:`,
                  `عندك ${matches.length} نتائج لـ **«${query}»**، أنهي واحدة فيهم؟`,
                ]),
          classification: buildMeta("disambiguate_media", 0.94),
          actions: [{ type: "DISAMBIGUATE", payload: { query } }],
          disambiguationOptions: options,
          thinkingSteps: thinking ? thinkingSteps : undefined,
        };
      }
    }
  }

  // 13) Fall back to the full corpus NLP classifier (1000s of commands in polar-ai-corpus.ndjson!)
  const cls = classifyCommand(cleaned || rawMessage);
  thinkingSteps.push({
    step: "2. تصنيف النية بالمحرك المحلي",
    status: "done",
    detail: `Intent: ${cls.intent} · Confidence: ${Math.round(cls.confidence * 100)}%`,
  });

  switch (cls.intent) {
    case "pause":
    case "stop":
      actions.push({ type: "PAUSE" });
      return {
        reply: style === "en" ? pick(["Paused.", "Stopped playback."]) : pick(["وقفتلك التشغيل.", "تمام، أوقفته مؤقتًا."]),
        classification: cls,
        actions,
        thinkingSteps: thinking ? thinkingSteps : undefined,
      };
    case "resume":
    case "play":
      actions.push({ type: "RESUME" });
      return {
        reply: style === "en" ? pick(["Resuming playback!", "Back on track."]) : pick(["كملتلك التشغيل!", "تمام، شغال تاني."]),
        classification: cls,
        actions,
        thinkingSteps: thinking ? thinkingSteps : undefined,
      };
    case "next":
      actions.push({ type: "NEXT" });
      return {
        reply: style === "en" ? "Skipped to next track." : pick(["اللي بعدها!", "نقلتك على المقطع اللي بعده."]),
        classification: cls,
        actions,
        thinkingSteps: thinking ? thinkingSteps : undefined,
      };
    case "previous":
      actions.push({ type: "PREV" });
      return {
        reply: style === "en" ? "Back to previous track." : pick(["رجعنا للي قبلها.", "تم، شغلت المقطع السابق."]),
        classification: cls,
        actions,
        thinkingSteps: thinking ? thinkingSteps : undefined,
      };
    case "repeat_one":
    case "repeat":
      actions.push({ type: "SET_REPEAT", payload: { mode: "one" } });
      return {
        reply: style === "en" ? "Repeat One enabled." : pick(["خليتها تتكرر على طول.", "تمام، فعلت تكرار المقطع."]),
        classification: cls,
        actions,
        thinkingSteps: thinking ? thinkingSteps : undefined,
      };
    case "shuffle_on":
      actions.push({ type: "TOGGLE_SHUFFLE", payload: { shuffle: true } });
      return {
        reply: style === "en" ? "Shuffle enabled." : "فعلتلك التشغيل العشوائي!",
        classification: cls,
        actions,
        thinkingSteps: thinking ? thinkingSteps : undefined,
      };
    case "mute":
      actions.push({ type: "TOGGLE_MUTE" });
      return {
        reply: style === "en" ? "Toggled mute." : "تمام، بدّلت وضع الكتم.",
        classification: cls,
        actions,
        thinkingSteps: thinking ? thinkingSteps : undefined,
      };
    case "volume_up":
      actions.push({ type: "VOLUME_DELTA", payload: { delta: 0.15 } });
      return {
        reply: style === "en" ? "Turned volume up." : pick(["عليّت الصوت شوية.", "تمام، زودت الصوت 15%."]),
        classification: cls,
        actions,
        thinkingSteps: thinking ? thinkingSteps : undefined,
      };
    case "volume_down":
      actions.push({ type: "VOLUME_DELTA", payload: { delta: -0.15 } });
      return {
        reply: style === "en" ? "Turned volume down." : pick(["وطيت الصوت شوية.", "تمام، خفضت الصوت 15%."]),
        classification: cls,
        actions,
        thinkingSteps: thinking ? thinkingSteps : undefined,
      };
    case "clear_chat":
      await db.delete(aiMessages);
      actions.push({ type: "CLEAR_CHAT" });
      return {
        reply: style === "en" ? "Chat cleared! What can I do next?" : "مسحت المحادثة وبدأنا على نضافة. أقدر أساعدك في إيه؟",
        classification: cls,
        actions,
        thinkingSteps: thinking ? thinkingSteps : undefined,
      };
    case "open_settings":
      actions.push({ type: "OPEN_SETTINGS" });
      return {
        reply: style === "en" ? "Opened Settings Center." : "فتحتلك مركز الإعدادات الشامل.",
        classification: cls,
        actions,
        thinkingSteps: thinking ? thinkingSteps : undefined,
      };
    case "stats":
    case "storage_info": {
      const disk = await getVaultDiskUsage();
      return {
        reply:
          style === "en"
            ? `Library stats: **${activeMedia.length}** files, **${playlistRows.length}** playlists, **${folderRows.length}** folders, vault usage **${formatBytes(disk.totalBytes)}**.`
            : `إحصائيات مكتبتك دلوقتي: **${activeMedia.length}** ملف نشط · **${playlistRows.length}** قائمة تشغيل · **${folderRows.length}** مجلد · **${trashedMedia.length}** في المحذوفات · مساحة الخزنة **${formatBytes(disk.totalBytes)}**.`,
        classification: cls,
        actions: [],
        thinkingSteps: thinking ? thinkingSteps : undefined,
      };
    }
    case "eq_bass":
      actions.push({ type: "SET_EQ_PRESET", payload: { preset: "bass", bands: EQ_PRESETS.bass.bands } });
      return {
        reply: style === "en" ? "Bass Boost EQ applied!" : "فعّلتلك وضع Bass Boost — اسمع البيز دلوقتي!",
        classification: cls,
        actions,
        thinkingSteps: thinking ? thinkingSteps : undefined,
      };
    default: {
      if (cls.directAnswer) {
        return {
          reply: cls.directAnswer,
          classification: cls,
          actions,
          thinkingSteps: thinking ? thinkingSteps : undefined,
        };
      }
      // Natural Egyptian / Arabic / English fallback with helpful context-aware suggestions
      const firstEqPreset = EQ_PRESETS.normal.bands;
      void firstEqPreset;
      void getDefaultFolderIdForCategory;
      void resolveSafePath;
      void VAULT_DIR;
      void fs;
      void formatDuration;
      void ({} as AppTab);

      return {
        reply:
          style === "en"
            ? pick([
                `I'm listening! You can say things like "play any song", "create playlist Chill", "switch theme to Cinema", or paste an error code like \`104203\`.`,
                `Didn't quite catch that exact action — try asking me to play a track, adjust EQ, switch themes, restore a deleted file, or explain an error code.`,
              ])
            : pick([
                `فاهمني يا صاحبي، بس قولي أوضح شوية عايزني أعمل إيه — مثلًا: «شغل أي أغنية»، «خليها تكرر»، «اعمل قائمة تشغيل جديدة»، «غيّر الثيم لسينما»، «رجع اللي مسحته»، أو ابعتلي رقم خطأ زي \`104203\`.`,
                `تحت أمرك في **USE PLAYER**! جرب تقولي أمر مباشر بالعامية أو الإنجليزي زي «افتح الفلاتر»، «شغل قائمة المفضلة»، أو «اشرح الخطأ 104203».`,
                `مش متأكد 100% تقصد إيه بـ «${rawMessage.slice(0, 40)}» — بس أقدر أتحكم في التشغيل، القوائم، الملفات، الفلاتر، الثيمات، والأخطاء. تحب أبدأ بإيه؟`,
              ]),
        classification: cls,
        actions,
        thinkingSteps: thinking ? thinkingSteps : undefined,
      };
    }
  }
}
