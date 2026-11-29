import { execSync } from "child_process";
import { readFileSync } from "fs";
import { resolve, dirname, join } from "path";
import { fileURLToPath } from "url";

// The CI workflow only installs @neondatabase/serverless; this script needs the
// Postgres driver used by the app (Supabase production). Install it on demand.
async function loadPostgres() {
  try {
    return (await import("postgres")).default;
  } catch {
    execSync("npm install --no-save --no-audit --no-fund postgres@4.1.1", { stdio: "inherit" });
    return (await import("postgres")).default;
  }
}

const postgres = await loadPostgres();

function loadEnvLocal() {
  try {
    const raw = readFileSync(resolve(process.cwd(), ".env.local"), "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq < 0) continue;
      const key = trimmed.slice(0, eq).trim();
      let value = trimmed.slice(eq + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (!process.env[key]) process.env[key] = value;
    }
  } catch {
    // In CI DATABASE_URL is provided by the workflow environment.
  }
}

loadEnvLocal();
const databaseUrl = (process.env.DATABASE_URL || "").trim();
if (!databaseUrl || databaseUrl === "[SENSITIVE]") {
  console.error("Missing DATABASE_URL");
  process.exit(1);
}

// Single short-lived connection: production uses a Supabase session pooler
// with a small connection cap, so never hold more than one connection.
const sql = postgres(databaseUrl, {
  ssl: "require",
  max: 1,
  prepare: false,
  idle_timeout: 5,
  connect_timeout: 15,
});

try {
  // Safety gate: only run against the production database.
  const PRODUCTION_MARKER_CANDIDATE = "d3b97364-d546-403d-b6b2-17f805b575b8";
  const marker = await sql`select count(*)::int as n from agam_candidates where id = ${PRODUCTION_MARKER_CANDIDATE}`;
  if (!marker[0] || marker[0].n !== 1) {
    console.error("Target database is NOT production (marker candidate not found). Aborting without changes.");
    process.exitCode = 1;
  } else {
    console.log("Target verified as production.");

    const here = dirname(fileURLToPath(import.meta.url));
    const migration = "0066_agam_background_questions.sql";
    const raw = readFileSync(join(here, "..", "supabase", "migrations", migration), "utf8");

    const statements = raw
      .split(/;\s*\n/)
      .map((s) =>
        s
          .split("\n")
          .filter((line) => !line.trim().startsWith("--"))
          .join("\n")
          .trim(),
      )
      .filter((s) => s.length > 0);

    await sql.begin(async (tx) => {
      for (const statement of statements) {
        await tx.unsafe(statement);
      }
    });
    console.log(`Applied ${statements.length} statements from ${migration}`);
  }
} finally {
  await sql.end({ timeout: 5 });
}
