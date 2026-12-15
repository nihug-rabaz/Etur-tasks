import fs from "node:fs";
import path from "node:path";

/**
 * Local development sign-in (no Google) — see `src/app/api/dev/login/route.ts`.
 *
 * Every condition must hold; none of them alone is trusted:
 *  1. `next dev` — a built/deployed app always runs with NODE_ENV=production.
 *  2. Not on Vercel (no VERCEL / VERCEL_ENV in the environment).
 *  3. A `.env.local` file exists in the project folder (never deployed: it is git-ignored).
 *  4. DEV_LOGIN=1 and IS_LOCAL=1, set explicitly in that `.env.local`.
 *  5. The database is the dev database: its host must equal DEV_LOGIN_DB_HOST from `.env.local`
 *     (so even if production moves to Neon one day, a production DB never matches).
 *  6. The request is addressed to localhost / 127.0.0.1.
 */
export function isDevLoginAllowed(hostname: string): boolean {
  if (process.env.NODE_ENV !== "development") return false;
  if (process.env.VERCEL || process.env.VERCEL_ENV) return false;
  if (process.env.DEV_LOGIN !== "1" || process.env.IS_LOCAL !== "1") return false;
  if (hostname !== "localhost" && hostname !== "127.0.0.1") return false;
  if (!fs.existsSync(path.join(process.cwd(), ".env.local"))) return false;
  const expectedDbHost = (process.env.DEV_LOGIN_DB_HOST ?? "").trim().toLowerCase();
  if (!expectedDbHost) return false;
  try {
    const raw = (process.env.DATABASE_URL ?? "").trim().replace(/^["']|["']$/g, "");
    return new URL(raw).hostname.toLowerCase() === expectedDbHost;
  } catch {
    return false;
  }
}
