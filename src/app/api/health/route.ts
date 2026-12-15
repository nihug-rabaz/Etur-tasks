import { NextResponse } from "next/server";
import { NeonDatabase } from "@/lib/db/neon";

/**
 * Public liveness check for smoke tests and uptime monitoring.
 * Answers 200 when the app runs and the database answers a trivial query, 503 otherwise.
 * Returns no data and no error details beyond a short code.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 20;

const DB_TIMEOUT_MS = 8000;

export async function GET() {
  const started = Date.now();
  let db: "ok" | "timeout" | "error" = "ok";
  try {
    const sql = NeonDatabase.createClient();
    await Promise.race([
      sql`select 1 as ok`,
      new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), DB_TIMEOUT_MS)),
    ]);
  } catch (error) {
    db = error instanceof Error && error.message === "timeout" ? "timeout" : "error";
  }
  const body = {
    ok: db === "ok",
    db,
    dbMs: Date.now() - started,
    commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null,
    env: process.env.VERCEL_ENV ?? "local",
  };
  return NextResponse.json(body, {
    status: body.ok ? 200 : 503,
    headers: { "cache-control": "no-store" },
  });
}
