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
    const settings = await sql`select active_cycle_id from agam_org_settings limit 1`;
    console.log("org_settings.active_cycle_id =", settings[0]?.active_cycle_id ?? "(none)");

    const cycles = await sql`
      select id, name, archived, cycle_date, created_at,
        (select count(*)::int from agam_candidates c where c.cycle_id = cy.id) as candidates
      from agam_cycles cy order by created_at desc limit 10`;
    console.log("== cycles (latest 10)");
    for (const c of cycles) {
      console.log(JSON.stringify({ id: c.id, name: c.name, archived: c.archived, cycle_date: c.cycle_date, created_at: c.created_at, candidates: c.candidates }));
    }

    const rows = await sql`
      select cand.id, cand.full_name, cand.archived, cand.status, cand.cycle_id, cy.name as cycle_name,
        cy.archived as cycle_archived, cand.linked_user_id is not null as linked,
        cand.created_at, cand.updated_at,
        jsonb_typeof(cand.questionnaire_data) as qtype,
        (select count(*)::int from jsonb_object_keys(coalesce(cand.questionnaire_data, '{}'::jsonb))) as qkeys
      from agam_candidates cand
      left join agam_cycles cy on cy.id = cand.cycle_id
      order by cand.created_at desc limit 15`;
    console.log("== candidates (latest 15)");
    for (const r of rows) {
      console.log(JSON.stringify(r));
    }
  }
} finally {
  await sql.end({ timeout: 5 });
}
