#!/usr/bin/env node
/**
 * Demo data for the officers module (agam) on the DEV database only.
 * One cycle in progress + 15 fictional candidates with mixed statuses, so the
 * dev preview looks like a real working cycle when shown live.
 *
 *   node scripts/seed-agam-demo.mjs           # create (skips if the demo cycle exists)
 *   node scripts/seed-agam-demo.mjs --reset   # delete the demo cycle + its candidates, then create
 *
 * Reads DATABASE_URL from the environment or .env.local and refuses any host that is not Neon.
 */
import fs from "node:fs";
import { randomBytes } from "node:crypto";
import postgres from "postgres";

const DEMO_CYCLE_NAME = "מחזור הדגמה";

function databaseUrl() {
  let url = process.env.DATABASE_URL;
  if (!url && fs.existsSync(".env.local")) {
    const line = fs
      .readFileSync(".env.local", "utf8")
      .split(/\r?\n/)
      .find((l) => l.startsWith("DATABASE_URL="));
    url = line?.slice("DATABASE_URL=".length);
  }
  if (!url) throw new Error("DATABASE_URL not set");
  return url.trim().replace(/^["']|["']$/g, "").replace(/[?&]channel_binding=[^&]*/, "");
}

const url = databaseUrl();
if (!new URL(url).hostname.endsWith("neon.tech")) {
  console.error("Refusing: this script only writes to the dev (Neon) database.");
  process.exit(1);
}

const sql = postgres(url, { max: 1, prepare: false });

const day = (offset) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
};

// Cycle in progress: selection day two weeks ago, prep day next week.
const schedule = {
  hasbara: day(-35),
  selection_day: day(-14),
  fitness_test: day(-7),
  prep_day: day(7),
  fitness_theory_test: day(14),
  mabdak: day(21),
  smach_start: day(35),
  smach_end: day(49),
  raan_interviews: day(56),
  bahad1_intake: day(70),
};

const commands = ["צפון", "דרום", "מרכז", "פיקוד העורף", "זרוע היבשה", "חיל האוויר", "חיל הים"];
const people = [
  ["אביתר כהן", "passed", "green"],
  ["נריה לוי", "passed", "green"],
  ["יהונתן מזרחי", "pending", "green"],
  ["אלחנן פרץ", "pending", "orange"],
  ["שילה ביטון", "pending", "green"],
  ["הראל דהן", "not_passed", "red"],
  ["עמיחי אברהם", "pending", "orange"],
  ["ידידיה פרידמן", "passed", "green"],
  ["אוריה שפירא", "pending", "green"],
  ["נתנאל אזולאי", "pending", "red"],
  ["מעיין גולן", "pending", "orange"],
  ["בניה וקנין", "passed", "green"],
  ["אהרון סלומון", "pending", "green"],
  ["שקד חדד", "not_passed", "orange"],
  ["יאיר רוזנברג", "pending", "green"],
];

try {
  const existing = await sql`select id from agam_cycles where name = ${DEMO_CYCLE_NAME}`;
  if (existing.length && !process.argv.includes("--reset")) {
    console.log("Demo cycle already exists — nothing to do (use --reset to recreate).");
    process.exit(0);
  }
  await sql.begin(async (tx) => {
    for (const row of existing) {
      await tx`delete from agam_candidates where cycle_id = ${row.id}`;
      await tx`delete from agam_cycles where id = ${row.id}`;
    }
    const [cycle] = await tx`
      insert into agam_cycles (name, cycle_date, cohort_year, notes, schedule, invite_slug)
      values (${DEMO_CYCLE_NAME}, ${schedule.selection_day}, ${new Date().getUTCFullYear() + 1},
              ${"נתוני הדגמה — שמות בדויים"}, ${JSON.stringify(schedule)}::text::jsonb,
              ${randomBytes(6).toString("base64url")})
      returning id`;
    let i = 0;
    for (const [fullName, status, rankColor] of people) {
      i += 1;
      await tx`
        insert into agam_candidates
          (full_name, personal_number, phone, status, cycle_id, command, planning_index, dapar,
           rank_color, needs_sakmar, mabdak_approval, medical_issue, internet_test, kahas, tash, cycle_rank)
        values
          (${fullName}, ${String(9000000 + i * 137)}, ${"050-0000" + String(100 + i).padStart(3, "0")},
           ${status}, ${cycle.id}, ${commands[i % commands.length]}, ${520 + ((i * 37) % 180)},
           ${50 + ((i * 7) % 40)}, ${rankColor}, ${i % 4 === 0}, ${status !== "not_passed"},
           ${i % 6 === 0}, ${i % 3 !== 0}, ${40 + (i % 4)}, ${1 + (i % 7)}, ${i})`;
    }
    console.log(`Created "${DEMO_CYCLE_NAME}" with ${people.length} candidates.`);
  });
} finally {
  await sql.end();
}
