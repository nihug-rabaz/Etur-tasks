#!/usr/bin/env node
/**
 * Read-only smoke checks against a deployed (or local) Etur-tasks.
 * Never signs in and never writes, so it is safe to run against production.
 *
 *   node scripts/smoke.mjs https://test.etur.rabaz.co.il
 *   node scripts/smoke.mjs https://etur.rabaz.co.il --expect-commit=<sha>   (waits until the new deploy answers)
 *   node scripts/smoke.mjs https://etur.rabaz.co.il --health-only           (uptime check)
 *
 * A preview behind Vercel deployment protection needs VERCEL_AUTOMATION_BYPASS_SECRET (Vercel → project
 * → Settings → Deployment Protection → Protection Bypass for Automation). Without it the script exits 3.
 *
 * Exit code 0 = all checks passed, 1 = at least one failed. Writes a Markdown summary to
 * $GITHUB_STEP_SUMMARY when it runs in GitHub Actions.
 */
import fs from "node:fs";

const args = process.argv.slice(2);
const base = (args.find((a) => !a.startsWith("--")) ?? process.env.SMOKE_BASE_URL ?? "").replace(/\/$/, "");
const expectCommit = args.find((a) => a.startsWith("--expect-commit="))?.split("=")[1]?.slice(0, 7) ?? null;
const healthOnly = args.includes("--health-only");
if (!base) {
  console.error("usage: node scripts/smoke.mjs <base-url> [--expect-commit=<sha>] [--health-only]");
  process.exit(2);
}

const TIMEOUT_MS = 20000;
const bypass = process.env.VERCEL_AUTOMATION_BYPASS_SECRET?.trim() || null;

async function get(path, { redirect = "manual" } = {}) {
  const started = Date.now();
  const res = await fetch(base + path, {
    redirect,
    headers: {
      "user-agent": "etur-smoke/1",
      ...(bypass ? { "x-vercel-protection-bypass": bypass } : {}),
    },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const text = await res.text();
  return { status: res.status, location: res.headers.get("location"), text, ms: Date.now() - started };
}

/** Each check returns null when it passes, or a short reason when it fails. */
const checks = [
  {
    name: "health: app and database answer",
    run: async () => {
      const r = await get("/api/health");
      if (r.status !== 200) return `status ${r.status} ${r.text.slice(0, 120)}`;
      const body = JSON.parse(r.text);
      if (!body.ok) return `db=${body.db}`;
      if (body.dbMs > 5000) return `database slow: ${body.dbMs}ms`;
      return null;
    },
  },
  {
    name: "login page renders",
    skip: healthOnly,
    run: async () => {
      const r = await get("/login");
      if (r.status !== 200) return `status ${r.status}`;
      if (!/<html/i.test(r.text)) return "no html";
      return null;
    },
  },
  {
    name: "home redirects a signed-out visitor to login",
    skip: healthOnly,
    run: async () => {
      const r = await get("/");
      if (![302, 303, 307, 308].includes(r.status)) return `status ${r.status}`;
      if (!r.location?.includes("/login")) return `redirects to ${r.location}`;
      return null;
    },
  },
  {
    name: "Google sign-in provider configured",
    skip: healthOnly,
    run: async () => {
      const r = await get("/api/auth/providers");
      if (r.status !== 200) return `status ${r.status}`;
      if (!r.text.includes("google")) return "google provider missing";
      return null;
    },
  },
  ...[
    ["/agam/login", "officers app: candidate login page renders"],
    ["/agam/evaluator", "officers app: evaluator entry page renders"],
  ].map(([path, name]) => ({
    name,
    skip: healthOnly,
    run: async () => {
      const r = await get(path);
      return r.status === 200 ? null : `status ${r.status}`;
    },
  })),
  ...[
    "/api/profile",
    "/api/tasks/changes",
    "/api/agam/timeline",
    "/api/agam/settings",
    "/api/dev-feedback/pending",
  ].map((path) => ({
    name: `API ${path} refuses a signed-out caller (401, not 500)`,
    skip: healthOnly,
    run: async () => {
      const r = await get(path);
      return r.status === 401 || r.status === 403 ? null : `status ${r.status}`;
    },
  })),
  {
    // The local sign-in without Google (src/lib/auth/dev-login.ts) must never answer on a deployed site.
    // Skipped on localhost, where it is allowed to work.
    name: "dev sign-in is closed (/api/dev/login → 404)",
    skip: healthOnly || ["localhost", "127.0.0.1"].includes(new URL(base).hostname),
    run: async () => {
      const r = await get("/api/dev/login");
      return r.status === 404 ? null : `status ${r.status} — the dev sign-in may be open, roll back`;
    },
  },
  {
    name: "static file served (בה״ד 1 checklist PDF)",
    skip: healthOnly,
    run: async () => {
      const r = await get("/docs/bahad1-checklist.pdf");
      return r.status === 200 ? null : `status ${r.status}`;
    },
  },
];

async function waitForCommit() {
  // A fresh deploy can take a little while to receive traffic; wait up to ~3 minutes.
  for (let attempt = 1; attempt <= 18; attempt += 1) {
    try {
      const r = await get("/api/health");
      const commit = JSON.parse(r.text).commit;
      if (commit && commit === expectCommit) return null;
      if (r.status === 200 && !commit) {
        console.log("deploy does not report its commit (VERCEL_GIT_COMMIT_SHA unset); not waiting for it");
        return null;
      }
      console.log(`waiting for commit ${expectCommit} (serving ${commit ?? "unknown"})…`);
    } catch (error) {
      console.log(`waiting for deploy (${error.message})…`);
    }
    await new Promise((resolve) => setTimeout(resolve, 10000));
  }
  return `still not serving commit ${expectCommit} after 3 minutes`;
}

// Behind Vercel protection without the bypass key every check would fail; say so plainly instead.
const probe = await fetch(base + "/api/health", {
  redirect: "manual",
  headers: bypass ? { "x-vercel-protection-bypass": bypass } : {},
  signal: AbortSignal.timeout(TIMEOUT_MS),
}).catch(() => null);
if (probe && probe.status >= 300 && probe.status < 400 && probe.headers.get("location")?.includes("vercel.com/sso")) {
  console.error(
    `${base} is behind Vercel deployment protection` +
      (bypass ? " and the bypass key was refused." : ". Set VERCEL_AUTOMATION_BYPASS_SECRET to check it."),
  );
  process.exit(bypass ? 1 : 3);
}

const results = [];
if (expectCommit) {
  const reason = await waitForCommit();
  results.push({ name: `serving commit ${expectCommit}`, reason, ms: 0 });
}
for (const check of checks.filter((c) => !c.skip)) {
  const started = Date.now();
  let reason;
  try {
    reason = await check.run();
  } catch (error) {
    reason = error?.name === "TimeoutError" ? `no answer within ${TIMEOUT_MS / 1000}s` : String(error?.message ?? error);
  }
  results.push({ name: check.name, reason, ms: Date.now() - started });
}

const failed = results.filter((r) => r.reason);
for (const r of results) console.log(`${r.reason ? "FAIL" : "ok  "}  ${r.name}${r.reason ? ` — ${r.reason}` : ""}  (${r.ms}ms)`);
console.log(`\n${base}: ${results.length - failed.length}/${results.length} passed`);

if (process.env.GITHUB_STEP_SUMMARY) {
  const lines = [
    `### Smoke checks — ${base}`,
    "",
    "| | Check | Detail |",
    "|---|---|---|",
    ...results.map((r) => `| ${r.reason ? "❌" : "✅"} | ${r.name} | ${r.reason ?? `${r.ms}ms`} |`),
    "",
  ];
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join("\n"));
}

process.exit(failed.length ? 1 : 0);
