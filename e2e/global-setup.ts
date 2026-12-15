/**
 * Runs once before the tests:
 *  1. Confirms the target is the dev preview on its own Neon DB (`/api/health` → dbProvider "neon").
 *  2. If the sign-in settings are present, mints a NextAuth session cookie for the test user
 *     (Google sign-in can't be automated) and saves it as Playwright storage state.
 *
 * Without sign-in settings the signed-in tests skip themselves; public tests still run.
 */
import fs from "node:fs";
import path from "node:path";
import { encode } from "next-auth/jwt";
import postgres from "postgres";
import { AUTH_INFO_FILE, AUTH_STATE_FILE, loadE2EEnv } from "./env";

const SESSION_MAX_AGE = 60 * 60 * 4; // 4 hours: enough for one run.

async function lookupUserId(databaseUrl: string, email: string): Promise<string | null> {
  const sql = postgres(databaseUrl, { ssl: "require", max: 1, idle_timeout: 5, connect_timeout: 15 });
  try {
    const rows = await sql<Array<{ id: string }>>`
      select id from profiles where lower(email) = lower(${email}) limit 1
    `;
    return rows[0]?.id ?? null;
  } finally {
    await sql.end({ timeout: 5 });
  }
}

export default async function globalSetup() {
  const env = loadE2EEnv();
  fs.mkdirSync(path.dirname(AUTH_STATE_FILE), { recursive: true });
  // An empty state keeps the signed-in project loadable; info.json marks a real sign-in.
  fs.writeFileSync(AUTH_STATE_FILE, JSON.stringify({ cookies: [], origins: [] }));
  fs.rmSync(AUTH_INFO_FILE, { force: true });

  // Safety net: never sign in anywhere that is not the dev DB.
  const health = await fetch(`${env.baseURL}/api/health`, {
    headers: env.bypassSecret ? { "x-vercel-protection-bypass": env.bypassSecret } : {},
    redirect: "manual",
    signal: AbortSignal.timeout(30_000),
  });
  if (health.status !== 200) {
    throw new Error(`${env.baseURL}/api/health answered ${health.status} (behind Vercel protection without the bypass key?)`);
  }
  const body = (await health.json()) as { dbProvider?: string; env?: string };
  if (body.dbProvider !== "neon" || body.env === "production") {
    throw new Error(
      `${env.baseURL} reports dbProvider=${body.dbProvider}, env=${body.env}. ` +
        "Flow tests run only against the dev preview on its Neon database. Refusing.",
    );
  }

  const missing = [
    !env.nextAuthSecret && "E2E_NEXTAUTH_SECRET",
    !env.userEmail && "E2E_USER_EMAIL",
    !env.userId && !env.databaseUrl && "E2E_USER_ID (or E2E_DATABASE_URL to look it up)",
  ].filter(Boolean);
  if (missing.length) {
    console.warn(`[e2e] signed-in tests will be skipped — missing: ${missing.join(", ")}`);
    return;
  }

  const userId = env.userId ?? (await lookupUserId(env.databaseUrl!, env.userEmail!));
  if (!userId) {
    throw new Error("[e2e] the test user's e-mail has no profile in the dev database. Sign in once on dev with it, then approve it.");
  }

  // Same claims the app's jwt callback writes after a Google sign-in (src/lib/auth-options.ts).
  // approvalCheckedAt = 0 makes the app re-read approval and role from the DB on the first request.
  const token = await encode({
    secret: env.nextAuthSecret!,
    maxAge: SESSION_MAX_AGE,
    token: {
      name: "E2E test user",
      email: env.userEmail!,
      sub: userId,
      userId,
      isApproved: true,
      approvalCheckedAt: 0,
    },
  });

  const { hostname } = new URL(env.baseURL);
  const expires = Math.floor(Date.now() / 1000) + SESSION_MAX_AGE;
  const cookie = (name: string) => ({
    name,
    value: token,
    domain: hostname,
    path: "/",
    expires,
    httpOnly: true,
    secure: true,
    sameSite: "Lax" as const,
  });
  // On https the app reads the __Secure- name; the plain name is a harmless fallback.
  const state = { cookies: [cookie("__Secure-next-auth.session-token"), cookie("next-auth.session-token")], origins: [] };
  fs.writeFileSync(AUTH_STATE_FILE, JSON.stringify(state), { mode: 0o600 });
  fs.writeFileSync(AUTH_INFO_FILE, JSON.stringify({ userId }), { mode: 0o600 });
}
