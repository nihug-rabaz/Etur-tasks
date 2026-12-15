import postgres from "postgres";

export type NeonSql = <T = unknown>(
  strings: TemplateStringsArray,
  ...values: unknown[]
) => Promise<T>;

function normalizeDatabaseUrl(raw: string): string {
  let url = raw.trim();
  if (
    (url.startsWith("'") && url.endsWith("'")) ||
    (url.startsWith('"') && url.endsWith('"'))
  ) {
    url = url.slice(1, -1).trim();
  }
  return toTransactionPooler(url);
}

/**
 * Supabase's pooler in session mode (port 5432) gives each client its own server connection, capped by
 * pool_size, so warm serverless instances run it out (EMAXCONNSESSION). Transaction mode (port 6543)
 * shares connections per query. Requires prepare: false (set below) and no session state, which this app
 * does not use. Non-Supabase URLs (local Neon) are left as they are.
 */
function toTransactionPooler(url: string): string {
  try {
    const parsed = new URL(url);
    if (parsed.hostname.endsWith(".pooler.supabase.com") && (parsed.port === "5432" || parsed.port === "")) {
      parsed.port = "6543";
      return parsed.toString();
    }
  } catch {
    // Not a standard URL — keep it as given.
  }
  return url;
}

let sqlClient: ReturnType<typeof postgres> | null = null;

export class NeonDatabase {
  public static createClient(): NeonSql {
    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl) {
      throw new Error("Missing DATABASE_URL");
    }
    if (!sqlClient) {
      sqlClient = postgres(normalizeDatabaseUrl(databaseUrl), {
        ssl: "require",
        max: 1,
        prepare: false,
        // Release the connection when this instance sits idle. Each warm serverless
        // instance holds one; without this, idle instances exhaust the pooler (EMAXCONNSESSION).
        idle_timeout: 15,
        max_lifetime: 60 * 10,
        connect_timeout: 15,
      });
    }
    const sql = sqlClient;
    return ((strings: TemplateStringsArray, ...values: unknown[]) =>
      sql(strings, ...(values as never[]))) as NeonSql;
  }
}
