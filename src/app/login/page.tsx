import { headers } from "next/headers";

import { GoogleSignInForm } from "@/components/google-signin-form";
import { DevelopedByCredit } from "@/components/developed-by-credit";
import { isDevLoginAllowed } from "@/lib/auth/dev-login";

type LoginPageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

function pickParam(
  q: Record<string, string | string[] | undefined>,
  key: string,
): string | undefined {
  const v = q[key];
  if (typeof v === "string") return v;
  if (Array.isArray(v) && typeof v[0] === "string") return v[0];
  return undefined;
}

function inferOriginFromHeaders(headerList: Headers) {
  const host = headerList.get("host") ?? "localhost:3000";
  const forwardedProto = headerList.get("x-forwarded-proto");
  const local = host.startsWith("localhost") || host.startsWith("127.0.0.1");
  const protocol = forwardedProto ?? (local ? "http" : "https");
  return `${protocol}://${host}`;
}

function pairedLocalCallbackUrl(origin: string) {
  try {
    const u = new URL(origin);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    const portPart = u.port ? `:${u.port}` : "";
    if (u.hostname === "localhost") {
      return `http://127.0.0.1${portPart}/api/auth/callback/google`;
    }
    if (u.hostname === "127.0.0.1") {
      return `http://localhost${portPart}/api/auth/callback/google`;
    }
  } catch {
    return null;
  }
  return null;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const q = searchParams ? await searchParams : {};
  const authError = pickParam(q, "error");
  const errorDescRaw = pickParam(q, "error_description");
  let errorDetail: string | null = null;
  if (errorDescRaw) {
    try {
      errorDetail = decodeURIComponent(errorDescRaw.replace(/\+/g, " "));
    } catch {
      errorDetail = errorDescRaw;
    }
  }
  const spuriousGoogleError =
    authError === "google" && !errorDetail;
  const headerList = await headers();
  const origin = inferOriginFromHeaders(headerList);
  const callbackPrimary = `${origin}/api/auth/callback/google`;
  const callbackAlt = pairedLocalCallbackUrl(origin);
  const loginHost = (headerList.get("host") ?? "").split(":")[0];
  const devLoginHref = isDevLoginAllowed(loginHost)
    ? `/api/dev/login?next=${encodeURIComponent(pickParam(q, "callbackUrl") ?? "/")}`
    : null;

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4">
      <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-accent-cyan/20 blur-3xl" aria-hidden />
      <div className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-accent-purple/20 blur-3xl" aria-hidden />
      <div className="pointer-events-none absolute left-1/3 top-1/3 h-64 w-64 rounded-full bg-accent-orange/15 blur-3xl" aria-hidden />
      <div className="relative w-full max-w-md rounded-3xl bg-surface-1/95 p-8 shadow-[var(--shadow-soft)] backdrop-blur-sm">
        <h1 className="text-2xl font-bold text-text-primary">
          ברוך הבא
        </h1>
        <p className="mt-2 text-sm text-text-secondary">
          התחבר כדי לנהל את משימות הצוות. אפשר לבחור איזה חשבון Google להשתמש.
        </p>
        {authError && !spuriousGoogleError ? (
          <div
            role="alert"
            className="mt-4 space-y-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-3 text-sm text-rose-900"
          >
            <p className="font-medium">התחברות עם Google נכשלה ({authError}).</p>
            {errorDetail ? (
              <p className="rounded-lg bg-white/90 px-2 py-1.5 text-xs leading-relaxed text-stone-900">
                {errorDetail}
              </p>
            ) : null}
            <p className="text-xs text-rose-800/95">
              Redirect URIs (Google Cloud → Web client) — הוסיפו את כל הכתובות הרלוונטיות:
            </p>
            <code className="block break-all rounded-lg bg-white/90 px-2 py-1.5 text-xs text-stone-900">
              {callbackPrimary}
            </code>
            {callbackAlt ? (
              <code className="block break-all rounded-lg bg-white/90 px-2 py-1.5 text-xs text-stone-900">
                {callbackAlt}
              </code>
            ) : null}
            <code className="block break-all rounded-lg bg-white/90 px-2 py-1.5 text-xs text-stone-900">
              https://etur-tasks.vercel.app/api/auth/callback/google
            </code>
            <code className="block break-all rounded-lg bg-white/90 px-2 py-1.5 text-xs text-stone-900">
              https://etur.rabaz-idf.com/api/auth/callback/google
            </code>
            <code className="block break-all rounded-lg bg-white/90 px-2 py-1.5 text-xs text-stone-900">
              https://etur.rabaz.co.il/api/auth/callback/google
            </code>
            <code className="block break-all rounded-lg bg-white/90 px-2 py-1.5 text-xs text-stone-900">
              http://localhost:3000/api/auth/callback/google
            </code>
            <p className="text-xs text-rose-800/90">
              גם ב־Authorized JavaScript origins הוסיפו את אותם דומיינים (בלי הנתיב). ב־Vercel ודאו ש־
              <code>NEXTAUTH_URL</code> תואם לכתובת שבה נכנסים (למשל https://etur-tasks.vercel.app).
            </p>
          </div>
        ) : null}
        <div className="mt-6">
          <GoogleSignInForm callbackUrl={pickParam(q, "callbackUrl") ?? "/"} />
          {devLoginHref ? (
            <a
              href={devLoginHref}
              className="mt-3 flex w-full items-center justify-center rounded-xl border border-dashed border-amber-500/60 bg-amber-50 px-4 py-2.5 text-sm font-bold text-amber-900 transition hover:bg-amber-100 dark:bg-amber-500/10 dark:text-amber-100"
            >
              כניסת פיתוח (מקומי בלבד) · E2E בדיקות
            </a>
          ) : null}
        </div>
        <a
          href="/agam/login"
          className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-surface-2/80 px-4 py-3 text-sm transition hover:bg-surface-2"
        >
          <span>
            <span className="block font-bold text-text-primary">מועמד/ת לקורס קציני דת?</span>
            <span className="block text-xs text-text-muted">כניסה לתיק המועמד האישי</span>
          </span>
          <span aria-hidden className="text-lg font-bold text-text-muted">←</span>
        </a>
        <a
          href="/agam/evaluator"
          className="mt-2 flex items-center justify-between gap-3 rounded-2xl bg-surface-2/80 px-4 py-3 text-sm transition hover:bg-surface-2"
        >
          <span>
            <span className="block font-bold text-text-primary">מעריכים וממיינים</span>
            <span className="block text-xs text-text-muted">כניסה לפורטל המעריכים של המחזור הפעיל</span>
          </span>
          <span aria-hidden className="text-lg font-bold text-text-muted">←</span>
        </a>
        <DevelopedByCredit className="mt-8 border-t border-border-weak/60 pt-5" />
      </div>
    </div>
  );
}
