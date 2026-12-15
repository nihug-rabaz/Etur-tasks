/**
 * Local development sign-in (no Google) — see `src/app/api/dev/login/route.ts`.
 * Allowed only under `next dev`, with DEV_LOGIN=1, against the dev Neon database, on localhost.
 * A deployed build always runs in production mode, so this is false there.
 */
export function isDevLoginAllowed(hostname: string): boolean {
  if (process.env.NODE_ENV !== "development") return false;
  if (process.env.DEV_LOGIN !== "1") return false;
  if (hostname !== "localhost" && hostname !== "127.0.0.1") return false;
  try {
    const raw = (process.env.DATABASE_URL ?? "").trim().replace(/^["']|["']$/g, "");
    return new URL(raw).hostname.endsWith("neon.tech");
  } catch {
    return false;
  }
}
