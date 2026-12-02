import { execSync } from "child_process";
import { readFileSync } from "fs";
import { resolve } from "path";

async function loadPostgres() {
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
