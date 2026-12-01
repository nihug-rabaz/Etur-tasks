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
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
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

const sql = postgres(databaseUrl, {
  ssl: "require",
  max: 1,
  prepare: false,
  idle_timeout: 5,
  connect_timeout: 15,
});

try {
  const marker = await sql`select count(*)::int as n from agam_candidates where id = ${"d3b97364-d546-403d-b6b2-17f805b575b8"}`;
  if (!marker[0] || marker[0].n !== 1) {
    console.error("Target database is NOT production. Aborting without changes.");
    process.exitCode = 1;
  } else {
    console.log("Target verified as production.");
    const result = await sql.begin(async (tx) => {
      const deletedEmpty2027 = await tx`
        delete from public.agam_cycles c
        where c.archived = false
          and c.cohort_year = 2027
          and not exists (select 1 from public.agam_candidates cand where cand.cycle_id = c.id)
        returning c.id, c.name
      `;
      const updated2026 = await tx`
        update public.agam_cycles
        set cohort_year = 2027,
            cycle_date = case when cycle_date is not null then (cycle_date + interval '1 year')::date else null end,
            updated_at = now()
        where archived = false
          and cohort_year = 2026
        returning id, name, to_char(cycle_date, 'YYYY-MM-DD') as cycle_date
      `;
      return { deletedEmpty2027, updated2026 };
    });
    console.log(`Removed ${result.deletedEmpty2027.length} empty 2027 cycles.`);
    console.log(`Moved ${result.updated2026.length} active 2026 cycles to 2027:`, result.updated2026);
  }
} finally {
  await sql.end({ timeout: 5 });
}
