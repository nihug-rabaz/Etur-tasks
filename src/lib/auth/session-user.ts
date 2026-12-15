import type { Session } from "next-auth";
import { getServerSession } from "next-auth/next";
import { cookies } from "next/headers";
import { authOptions } from "@/lib/auth-options";
import { ImpersonationManager } from "@/lib/auth/impersonation";
import { NeonDatabase } from "@/lib/db/neon";

type JwtDecoder = {
  decode: (params: { token: string; secret: string }) => Promise<{ userId?: unknown } | null>;
};

export async function resolveRealAuthenticatedUserId(): Promise<string | null> {
  const session = (await getServerSession(authOptions as never)) as Session | null;
  if (session?.user?.id) {
    return session.user.id;
  }

  const cookieStore = await cookies();
  const sessionToken =
    cookieStore.get("next-auth.session-token")?.value ??
    cookieStore.get("__Secure-next-auth.session-token")?.value;
  if (!sessionToken || !process.env.NEXTAUTH_SECRET) {
    return null;
  }

  const jwtModule = (await import("next-auth/jwt")) as unknown as JwtDecoder;
  try {
    const token = await jwtModule.decode({
      token: sessionToken,
      secret: process.env.NEXTAUTH_SECRET,
    });
    return token?.userId ? String(token.userId) : null;
  } catch {
    // Unreadable cookie (garbage, or NEXTAUTH_SECRET changed) = signed out → 401, not 500.
    return null;
  }
}

export async function resolveEffectiveUserId(): Promise<string | null> {
  const realUserId = await resolveRealAuthenticatedUserId();
  if (!realUserId) {
    return null;
  }

  const impersonatedUserId = await ImpersonationManager.getTargetUserId();
  if (
    !impersonatedUserId ||
    impersonatedUserId === realUserId ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(impersonatedUserId)
  ) {
    return realUserId;
  }

  // The cookie alone is not proof: only an admin may act as another, non-admin user
  // (same rules as ImpersonationService). Read-only check — safe in server components.
  const db = NeonDatabase.createClient();
  const rows = await db<Array<{ id: string; role: string }>>`
    select id, role from profiles where id = any(${[realUserId, impersonatedUserId]}::uuid[])
  `;
  const actorRole = rows.find((row) => row.id === realUserId)?.role;
  const targetRole = rows.find((row) => row.id === impersonatedUserId)?.role;
  return actorRole === "admin" && targetRole !== undefined && targetRole !== "admin" ? impersonatedUserId : realUserId;
}

export async function resolveAuthenticatedUserId(): Promise<string | null> {
  return resolveRealAuthenticatedUserId();
}
