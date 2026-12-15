import { NextResponse } from "next/server";
import { db } from "@/db";
import { diagnosticLogs } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { safeJsonParse } from "@/lib/utils";
import { generateId } from "@/lib/vault";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const code = url.searchParams.get("code");
    const rows = code
      ? await db
          .select()
          .from(diagnosticLogs)
          .where(eq(diagnosticLogs.code, code))
          .orderBy(desc(diagnosticLogs.createdAt))
          .limit(20)
      : await db
          .select()
          .from(diagnosticLogs)
          .orderBy(desc(diagnosticLogs.createdAt))
          .limit(80);

    return NextResponse.json({
      logs: rows.map((r) => ({
        id: r.id,
        code: r.code,
        operation: r.operation,
        stage: r.stage,
        severity: r.severity,
        summaryAr: r.summaryAr,
        summaryEn: r.summaryEn,
        technicalReason: r.technicalReason ?? "",
        exceptionName: r.exceptionName ?? "",
        confirmedRootCause: r.confirmedRootCause ?? "",
        likelyCauses: safeJsonParse<string[]>(r.likelyCausesJson, []),
        moduleArea: r.moduleArea ?? "system",
        dataRisk: r.dataRisk ?? "none",
        resolutionSteps: safeJsonParse<string[]>(r.resolutionStepsJson, []),
        autoFixable: Boolean(r.autoFixable),
        autoFixAction: r.autoFixAction ?? null,
        envInfo: safeJsonParse<Record<string, unknown>>(r.envInfoJson, {}),
        createdAt: r.createdAt.toISOString(),
      })),
    });
  } catch (e) {
    console.error("GET /api/diagnostics error:", e);
    return NextResponse.json({ logs: [] });
  }
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const id = String(body.id || generateId("diag"));
    const code = String(body.code || "101900").slice(0, 12);

    await db
      .insert(diagnosticLogs)
      .values({
        id,
        code,
        operation: String(body.operation || "runtime").slice(0, 120),
        stage: String(body.stage || "runtime").slice(0, 120),
        severity: String(body.severity || "error").slice(0, 24),
        summaryAr: String(body.summaryAr || "خطأ غير متوقع").slice(0, 500),
        summaryEn: String(body.summaryEn || "Unexpected error").slice(0, 500),
        technicalReason: String(body.technicalReason || "").slice(0, 1000),
        exceptionName: String(body.exceptionName || "").slice(0, 120),
        confirmedRootCause: String(body.confirmedRootCause || "").slice(0, 600),
        likelyCausesJson: JSON.stringify(Array.isArray(body.likelyCauses) ? body.likelyCauses.slice(0, 8) : []),
        moduleArea: String(body.moduleArea || "system").slice(0, 80),
        dataRisk: String(body.dataRisk || "none").slice(0, 24),
        resolutionStepsJson: JSON.stringify(Array.isArray(body.resolutionSteps) ? body.resolutionSteps.slice(0, 8) : []),
        autoFixable: Boolean(body.autoFixable),
        autoFixAction: body.autoFixAction ? String(body.autoFixAction).slice(0, 80) : null,
        envInfoJson: JSON.stringify(typeof body.envInfo === "object" && body.envInfo ? body.envInfo : {}),
      })
      .onConflictDoNothing();

    return NextResponse.json({ ok: true, id, code });
  } catch (e) {
    console.error("POST /api/diagnostics error:", e);
    return NextResponse.json({ error: "Failed to persist diagnostic" }, { status: 500 });
  }
}

export async function DELETE() {
  await db.delete(diagnosticLogs);
  return NextResponse.json({ ok: true });
}
