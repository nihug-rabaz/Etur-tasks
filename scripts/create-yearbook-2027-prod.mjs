import { execSync } from "child_process";
import { randomBytes } from "crypto";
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

// Mirrors YEARBOOK_MONTHS in src/modules/agam/lib/yearbook-months.ts
const YEARBOOK_MONTHS = [
  { month: 2, name: "פברואר" },
  { month: 5, name: "מאי" },
  { month: 8, name: "אוגוסט" },
  { month: 11, name: "נובמבר" },
];
const COHORT_YEAR = 2027;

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
    console.error("Target database is NOT production. Aborting without changes.");
    process.exitCode = 1;
  } else {
    await sql.begin(async (tx) => {
      const existing = await tx`
        select id, name, to_char(cycle_date, 'YYYY-MM-DD') as cd from agam_cycles
        where archived = false and cohort_year = ${COHORT_YEAR}`;
      const covered = new Set(
        existing.map((c) => Number((c.cd ?? "").slice(5, 7))).filter((m) => YEARBOOK_MONTHS.some((s) => s.month === m)),
      );
      let created = 0;
      for (const slot of YEARBOOK_MONTHS) {
        if (covered.has(slot.month)) continue;
        if (existing.some((c) => c.name === slot.name)) continue;
        const cycleDate = `${COHORT_YEAR}-${String(slot.month).padStart(2, "0")}-01`;
        await tx`
          insert into agam_cycles (name, cycle_date, cohort_year, notes, schedule, created_by_id, invite_slug)
          values (${slot.name}, ${cycleDate}, ${COHORT_YEAR}, null, '{}'::jsonb, null, ${randomBytes(6).toString("base64url")})`;
        created += 1;
      }
      console.log(`Yearbook ${COHORT_YEAR}: existing=${existing.length}, created=${created}`);
    });
  }
} finally {
  await sql.end({ timeout: 5 });
}
