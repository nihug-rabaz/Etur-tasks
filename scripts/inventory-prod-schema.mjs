import { execSync } from "child_process";
import { readFileSync } from "fs";
import { resolve } from "path";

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
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1);
      }
      if (!process.env[key]) process.env[key] = value;
    }
  } catch {
    // CI provides DATABASE_URL.
  }
}

loadEnvLocal();
const databaseUrl = (process.env.DATABASE_URL || "").trim();
if (!databaseUrl || databaseUrl === "[SENSITIVE]") {
  console.error("Missing DATABASE_URL");
  process.exit(1);
}

const sql = postgres(databaseUrl, { ssl: "require", max: 1, prepare: false, idle_timeout: 5, connect_timeout: 15 });

try {
  const marker = await sql`select count(*)::int as n from agam_candidates where id = ${"d3b97364-d546-403d-b6b2-17f805b575b8"}`;
  if (!marker[0] || marker[0].n !== 1) {
    console.error("Target database is NOT production. Aborting.");
    process.exitCode = 1;
  } else {
    const cols = await sql`
      select table_name, column_name from information_schema.columns
      where table_schema = 'public'
      order by table_name, ordinal_position`;
    console.log("SCHEMA_INVENTORY_BEGIN");
    for (const c of cols) console.log(`${c.table_name}.${c.column_name}`);
    const tables = await sql`
      select table_name, table_type from information_schema.tables
      where table_schema = 'public' order by table_name`;
    console.log("TABLES_BEGIN");
    for (const t of tables) console.log(`${t.table_name} ${t.table_type}`);
    console.log("SCHEMA_INVENTORY_END");
  }
} finally {
  await sql.end({ timeout: 5 });
}
