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
    console.error("Target database is NOT production. Aborting without changes.");
    process.exitCode = 1;
  } else {
    console.log("Target verified as production.");
    const cycles = await sql`
      select cy.id, cy.name, cy.cohort_year, cy.archived,
        (select count(*)::int from agam_candidates c where c.cycle_id = cy.id) as candidates
      from agam_cycles cy where cy.archived = false and cy.cohort_year = 2027 order by cy.cycle_date`;
    console.log("2027 cycles before:", JSON.stringify(cycles));
    if (!cycles.some((c) => c.name === "פברואר")) {
      console.error("No February 2027 cycle found. Aborting without changes.");
      process.exitCode = 1;
    } else {
      const deleted = await sql.begin(async (tx) => {
        const affected = await tx`
          select c.id, c.full_name, cy.name as cycle_name
          from agam_candidates c join agam_cycles cy on cy.id = c.cycle_id
          where cy.archived = false and cy.cohort_year = 2027 and cy.name <> 'פברואר'`;
        console.log("Candidates that will lose their cycle:", JSON.stringify(affected));
        return tx`
          delete from agam_cycles
          where archived = false and cohort_year = 2027 and name <> 'פברואר'
          returning name`;
      });
      console.log("Deleted cycles:", JSON.stringify(deleted));
      const after = await sql`select name, cohort_year from agam_cycles where archived = false and cohort_year = 2027`;
      console.log("2027 cycles after:", JSON.stringify(after));
    }
  }
} finally {
  await sql.end({ timeout: 5 });
}
