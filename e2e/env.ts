/**
 * Settings for the flow tests, read from the environment. Nothing here is ever printed.
 *
 * The tests run ONLY against the dev preview (its own Neon database). This module refuses
 * production and local servers (a local `npm run dev` talks to the PRODUCTION database).
 */
import fs from "node:fs";
import path from "node:path";

export const DEFAULT_BASE_URL = "https://test.etur.rabaz.co.il";

/** Hosts the tests may run against: the dev alias and Vercel preview deployments. */
function isAllowedHost(host: string): boolean {
  return host === "test.etur.rabaz.co.il" || host.endsWith(".vercel.app");
}

function readEnvFile(file: string | undefined): Record<string, string> {
  if (!file) return {};
  const full = path.resolve(file);
  if (!fs.existsSync(full)) return {};
  const out: Record<string, string> = {};
  for (const line of fs.readFileSync(full, "utf8").split(/\r?\n/)) {
    const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (!match) continue;
    let value = match[2];
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    out[match[1]] = value.replace(/\\n/g, "\n");
  }
  return out;
}

function clean(value: string | undefined): string | null {
  const v = value?.trim();
  return v ? v : null;
}

export function loadE2EEnv() {
  const baseURL = (clean(process.env.E2E_BASE_URL) ?? DEFAULT_BASE_URL).replace(/\/$/, "");
  const url = new URL(baseURL);
  if (url.protocol !== "https:" || !isAllowedHost(url.hostname)) {
    throw new Error(
      `E2E_BASE_URL=${baseURL} is not allowed. Flow tests run only against the dev preview ` +
        `(${DEFAULT_BASE_URL} or a *.vercel.app preview) — never production, never a local server.`,
    );
  }

  // In CI, `vercel pull --environment=preview --git-branch=dev` writes the dev preview's env file.
  // It is only a fallback for the two values below; explicit E2E_* variables win.
  const pulled = readEnvFile(process.env.E2E_VERCEL_ENV_FILE);

  const databaseUrl = clean(process.env.E2E_DATABASE_URL) ?? clean(pulled.DATABASE_URL);
  if (databaseUrl && /supabase/i.test(databaseUrl)) {
    throw new Error("The database URL given to the flow tests points at Supabase (production). Refusing.");
  }

  return {
    baseURL,
    bypassSecret: clean(process.env.VERCEL_AUTOMATION_BYPASS_SECRET),
    nextAuthSecret: clean(process.env.E2E_NEXTAUTH_SECRET) ?? clean(pulled.NEXTAUTH_SECRET),
    userEmail: clean(process.env.E2E_USER_EMAIL),
    userId: clean(process.env.E2E_USER_ID),
    databaseUrl,
    allowWrites: process.env.E2E_ALLOW_WRITES === "1",
  };
}

export const AUTH_STATE_FILE = path.join(__dirname, ".auth", "state.json");
export const AUTH_INFO_FILE = path.join(__dirname, ".auth", "info.json");
