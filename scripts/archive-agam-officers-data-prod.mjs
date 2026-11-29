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
    // In CI DATABASE_URL is provided by the workflow environment.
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
  const PRODUCTION_MARKER_CANDIDATE = "d3b97364-d546-403d-b6b2-17f805b575b8";
  const marker = await sql`select count(*)::int as n from agam_candidates where id = ${PRODUCTION_MARKER_CANDIDATE}`;
  if (!marker[0] || marker[0].n !== 1) {
    console.error("Target database is NOT production (marker candidate not found). Aborting without changes.");
    process.exitCode = 1;
  } else {
    console.log("Target verified as production.");

    const result = await sql.begin(async (tx) => {
      const archivedCycles = await tx`
        update public.agam_cycles
        set archived = true, updated_at = now()
        where archived = false
        returning id
      `;
      const archivedCandidates = await tx`
        update public.agam_candidates
        set archived = true, updated_at = now()
        where archived = false
        returning id
      `;
      return {
        cycles: archivedCycles.length,
        candidates: archivedCandidates.length,
      };
    });

    console.log(`Archived ${result.cycles} cycles and ${result.candidates} candidates in agam.`);
  }
} finally {
  await sql.end({ timeout: 5 });
}
