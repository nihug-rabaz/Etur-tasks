import type { Session } from "next-auth";
import type { JWT } from "next-auth/jwt";
import GoogleProvider from "next-auth/providers/google";
import { randomUUID } from "crypto";
import { NeonDatabase } from "@/lib/db/neon";
import { AgamCandidateLinkService } from "@/modules/agam/services/candidate-link.service";
import { NotificationService } from "@/services/notification.service";
import { ProfileService } from "@/services/profile.service";

async function ensureProfile(email: string, name: string) {
  const db = NeonDatabase.createClient();
  const existingByEmail = await db<Array<{ id: string; is_approved: boolean }>>`
    select id, is_approved from profiles where email = ${email} limit 1
  `;
  if (existingByEmail.length > 0) {
    return existingByEmail[0];
  }

  const usersCountResult = await db<Array<{ count: number }>>`
    select count(*)::int as count from profiles
  `;
  const usersCount = usersCountResult[0]?.count ?? 0;
  const userId = randomUUID();
  const role = usersCount === 0 ? "admin" : "user";
  const isApproved = role === "admin";

  await db`
    insert into profiles (id, name, email, role, is_approved, access_status, approved_at)
    values (
      ${userId},
      ${name},
      ${email},
      ${role},
      ${isApproved},
      ${isApproved ? "approved" : "pending"},
      ${isApproved ? new Date().toISOString() : null}
    )
  `;

  if (!isApproved) {
    try {
      await new NotificationService().notifyPendingUser({ userId, name, email });
    } catch (error) {
      console.error("[auth] pending user notification failed:", error);
    }
  }

  return { id: userId, is_approved: isApproved };
}

const APPROVAL_REFRESH_MS = 60_000;

async function fetchProfileApproval(userId: string) {
  const db = NeonDatabase.createClient();
  const rows = await db<Array<{ is_approved: boolean; role: "admin" | "user" }>>`
    select is_approved, role from profiles where id = ${userId} limit 1
  `;
  return rows[0] ?? { is_approved: false, role: "user" as const };
}

const devLogger =
  process.env.NODE_ENV === "development"
    ? {
        error(code: string, ...meta: unknown[]) {
          console.error("[next-auth]", code, ...meta);
        },
        warn(code: string, ...meta: unknown[]) {
          console.warn("[next-auth]", code, ...meta);
        },
        debug(code: string, ...meta: unknown[]) {
          console.debug("[next-auth]", code, ...meta);
        },
      }
    : undefined;

export const authOptions = {
  debug: process.env.NODE_ENV === "development",
  logger: devLogger,
  secret: process.env.NEXTAUTH_SECRET,
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID?.trim() ?? "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET?.trim() ?? "",
      authorization: {
        params: {
          scope: "openid email profile",
          prompt: "select_account",
        },
      },
    }),
  ],
  session: { strategy: "jwt" as const },
  pages: {
    signIn: "/login",
  },
  callbacks: {
    async jwt({
      token,
      account,
      profile,
    }: {
      token: JWT;
      account: { provider?: string | null } | null;
      profile?: { email?: string | null; name?: string | null; picture?: string | null } | null;
    }) {
      if (account?.provider === "google") {
        const email =
          typeof profile?.email === "string" && profile.email.length > 0
            ? profile.email
            : null;
        if (!email) {
          console.error("[auth] Google profile has no email");
          throw new Error("Google did not return an email for this account.");
        }
        const profileName =
          profile && typeof profile.name === "string" ? profile.name : "Google User";
        try {
          const ensured = await ensureProfile(email, profileName);
          try {
            await new AgamCandidateLinkService().linkByEmail(email, ensured.id);
          } catch (linkError) {
            console.error("[auth] agam candidate link failed:", linkError);
          }
          token.userId = ensured.id;
          token.isApproved = ensured.is_approved;
          const picture =
            profile && typeof profile.picture === "string" && profile.picture.length > 0
              ? profile.picture
              : null;
          if (picture) {
            await new ProfileService().syncGoogleAvatarIfEmpty(ensured.id, picture);
          }
        } catch (err) {
          console.error("[auth] ensureProfile failed:", err);
          throw err;
        }
      }
      if (token.userId) {
        // Re-read approval/role at most once a minute (on sign-in always), not on every request.
        // A DB error keeps the last known values: throwing here makes next-auth delete the
        // session cookie, which logged everyone out during DB outages (JWT_SESSION_ERROR).
        const now = Date.now();
        const stale = !token.approvalCheckedAt || now - token.approvalCheckedAt > APPROVAL_REFRESH_MS;
        if (account || stale) {
          try {
            const fresh = await fetchProfileApproval(String(token.userId));
            token.isApproved = fresh.is_approved;
            token.role = fresh.role;
            token.approvalCheckedAt = now;
          } catch (error) {
            console.error("[auth] approval refresh failed; keeping previous token values:", error);
          }
        }
      }
      return token;
    },
    async session({ session, token }: { session: Session; token: JWT }) {
      if (session.user && token.userId) {
        session.user.id = String(token.userId);
        session.user.isApproved = Boolean(token.isApproved);
        session.user.role = token.role ?? "user";
      }
      return session;
    },
  },
};
