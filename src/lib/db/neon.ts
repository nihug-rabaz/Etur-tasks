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
 * Supabase's session pooler (port 5432) gives every client its own server connection, capped by
 * pool_size (15), so warm serverless instances run it out (EMAXCONNSESSION). The transaction pooler
 * (port 6543) shares server connections per transaction. It needs prepare: false and no pipelining
 * (max_pipeline: 1 below). Other hosts, such as a local Neon database, are left as they are.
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
        // A few connections per instance so concurrent queries don't queue behind each other;
        // in transaction mode the pooler shares the real server connections, so these are cheap.
        max: 3,
        prepare: false,
        // Supavisor's transaction mode hangs when several queries are pipelined on one connection.
        // One query at a time per connection; extra concurrent queries wait for a free connection.
        max_pipeline: 1,
        // Release the connection when this instance sits idle. Each warm serverless
        // instance holds one; without this, idle instances exhaust the pooler (EMAXCONNSESSION).
        idle_timeout: 15,
        max_lifetime: 60 * 10,
        connect_timeout: 15,
        // DB_QUERY_LOG=1 prints one line per query (first words only, no values) — for measuring
        // how many queries a page sends. Off unless the variable is set.
        ...(process.env.DB_QUERY_LOG === "1"
          ? {
              debug: (_connection: number, query: string) => {
                console.log("[db]", query.replace(/\s+/g, " ").trim().slice(0, 90));
              },
            }
          : {}),
      });
    }
    const sql = sqlClient;
    return ((strings: TemplateStringsArray, ...values: unknown[]) =>
      sql(strings, ...(values as never[]))) as NeonSql;
  }
}
