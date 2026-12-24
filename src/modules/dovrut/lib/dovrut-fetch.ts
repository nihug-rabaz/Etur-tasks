export const DOVRUT_MUTATED_EVENT = "dovrut:mutated";

const ERROR_TEXT: Record<string, string> = {
  Forbidden: "אין לך הרשאה לפעולה הזו",
  Unauthorized: "צריך להתחבר מחדש",
  "Validation failed": "חסרים פרטים או שהם לא תקינים",
  "Not found": "לא נמצא",
  "Approval step mismatch": "האייטם כבר עבר לשלב אחר. רעננו את המסך.",
};

export async function dovrutFetch<T>(input: RequestInfo | URL, init?: RequestInit): Promise<T> {
  const response = await fetch(input, {
    ...init,
    cache: "no-store",
    headers: {
      ...(typeof init?.body === "string" ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
  });
  const data = (await response.json().catch(() => null)) as T & { error?: string };
  if (!response.ok) {
    const error = data && typeof data === "object" ? data.error : undefined;
    throw new Error(error ? (ERROR_TEXT[error] ?? error) : "הבקשה נכשלה");
  }
  return data;
}

export function emitDovrutMutated() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(DOVRUT_MUTATED_EVENT));
}
