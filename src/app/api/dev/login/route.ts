import { NextResponse, type NextRequest } from "next/server";
import { encode } from "next-auth/jwt";
import { NeonDatabase } from "@/lib/db/neon";

/**
 * Development sign-in for coding agents and local testing — no Google round trip.
 *
 *   http://localhost:3000/api/dev/login                      → the DEV_LOGIN_EMAIL user (or the first admin)
 *   http://localhost:3000/api/dev/login?as=<email>&next=/agam → that user, then go to /agam
 *
 * Exists only when ALL hold, otherwise it answers 404:
 *   - `next dev` (NODE_ENV=development) — a deployed build is always production mode
 *   - DEV_LOGIN=1 in .env.local
 *   - the database is the dev Neon DB (never production data)
 *   - the request comes to localhost / 127.0.0.1
 */
export async function GET(request: NextRequest) {
  if (!devLoginAllowed(request)) {
    return new NextResponse("Not found", { status: 404 });
  }
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) return new NextResponse("NEXTAUTH_SECRET missing", { status: 500 });

  const requested = (request.nextUrl.searchParams.get("as") || process.env.DEV_LOGIN_EMAIL || "").trim().toLowerCase();
  const db = NeonDatabase.createClient();
  const rows = requested
    ? await db<Array<{ id: string; name: string; email: string | null; role: string; is_approved: boolean }>>`
        select id, name, email, role, is_approved from profiles where lower(email) = ${requested} limit 1`
    : await db<Array<{ id: string; name: string; email: string | null; role: string; is_approved: boolean }>>`
        select id, name, email, role, is_approved from profiles
        where role = 'admin' and is_approved order by created_at limit 1`;
  const profile = rows[0];
  if (!profile) {
    return new NextResponse(`No dev user ${requested ? `with email ${requested}` : "(no approved admin)"}`, { status: 404 });
  }

  const maxAge = 30 * 24 * 60 * 60;
  const token = await encode({
    secret,
    maxAge,
    token: {
      sub: profile.id,
      name: profile.name,
      email: profile.email,
      userId: profile.id,
      isApproved: profile.is_approved,
      role: profile.role === "admin" ? "admin" : "user",
      approvalCheckedAt: Date.now(),
    },
  });

  const next = request.nextUrl.searchParams.get("next") || "/";
  const target = next.startsWith("/") && !next.startsWith("//") ? next : "/";
  const response = NextResponse.redirect(new URL(target, request.nextUrl.origin));
  response.cookies.set("next-auth.session-token", token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge,
  });
  return response;
}

function devLoginAllowed(request: NextRequest): boolean {
  if (process.env.NODE_ENV !== "development") return false;
  if (process.env.DEV_LOGIN !== "1") return false;
  const host = request.nextUrl.hostname;
  if (host !== "localhost" && host !== "127.0.0.1") return false;
  try {
    const raw = (process.env.DATABASE_URL ?? "").trim().replace(/^["']|["']$/g, "");
    return new URL(raw).hostname.endsWith("neon.tech");
  } catch {
    return false;
  }
}
