import { spawnSync } from "node:child_process";
import { readFileSync, mkdirSync, writeFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
process.chdir(root);
mkdirSync(".local", { recursive: true });
const secret =
  process.env.DEMO_PASSWORD ||
  readFileSync(".env", "utf8")
    .match(/^DEMO_PASSWORD=(.+)$/m)?.[1]
    .trim();
if (!secret) throw Error("Run setup first");
process.env.DEMO_PASSWORD = secret;
if (typeof process.getuid === "function") {
  process.env.SLOTDESK_UID = String(process.getuid());
  process.env.SLOTDESK_GID = String(process.getgid());
}
const compose = ["compose", "--env-file", ".env", "-f", "infra/compose.yaml"];
if (process.env.SLOTDESK_COMPOSE_OVERRIDE)
  compose.push("-f", process.env.SLOTDESK_COMPOSE_OVERRIDE);
const results = [];
const testedCommit = spawnSync("git", ["rev-parse", "HEAD"], {
  encoding: "utf8",
}).stdout.trim();
const dirty = Boolean(
  spawnSync("git", ["status", "--porcelain"], {
    encoding: "utf8",
  }).stdout.trim(),
);
function run(name, command, args, validate = () => {}, extraEnv = {}) {
  console.log("\n" + name);
  const r = spawnSync(command, args, {
    cwd: root,
    env: { ...process.env, ...extraEnv },
    stdio: "inherit",
  });
  let validationError;
  if (!r.error && r.status === 0) {
    try {
      validate();
    } catch (error) {
      validationError = error;
    }
  }
  results.push({
    name,
    status:
      !r.error && r.status === 0 && !validationError ? "passed" : "failed",
  });
  writeFileSync(
    ".local/verification.json",
    JSON.stringify(
      {
        at: new Date().toISOString(),
        testedCommit,
        dirty,
        node: process.version,
        platform: process.platform,
        results,
        scope: ["web", "API", "PostgreSQL", "browser emulation", "performance"],
        defectRecords: "docs/JIRA.md",
      },
      null,
      2,
    ),
  );
  if (r.error || r.status !== 0 || validationError)
    throw Error(
      name +
        " failed" +
        (r.error || validationError
          ? ": " + (r.error || validationError).message
          : ""),
    );
}
const npmCli = process.env.npm_execpath;
if (!npmCli) throw Error("Run npm run verify so the local npm CLI is selected");
run("QA dependency compatibility", process.execPath, [
  "qa/mobile/tooling-smoke.mjs",
]);
run("Frontend format", process.execPath, [
  npmCli,
  "--prefix",
  "frontend",
  "run",
  "format:check",
]);
run("Frontend TypeScript/build", process.execPath, [
  npmCli,
  "--prefix",
  "frontend",
  "run",
  "build",
]);
run("Start isolated demo and QA services", "docker", [
  ...compose,
  "--profile",
  "qa",
  "up",
  "-d",
  "--build",
]);
for (const port of [8187, 8188]) {
  let ready = false;
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(`http://127.0.0.1:${port}/api/ready`)).ok) {
        ready = true;
        break;
      }
    } catch {}
    await new Promise((r) => setTimeout(r, 1000));
  }
  if (!ready) throw Error(`API ${port} did not become ready`);
}
run("Backend lint, format, PostgreSQL behavior tests", "docker", [
  ...compose,
  "run",
  "--rm",
  "--no-deps",
  "-e",
  "PYTHONPATH=/app/src",
  "-v",
  `${root}/backend:/app`,
  "qa-api",
  "sh",
  "-c",
  "ruff check src tests migrations && ruff format --check src tests migrations && alembic check && pytest -q",
]);
run("Postman CLI against QA", process.execPath, ["scripts/postman.mjs"]);
run("Playwright real web/API/database", process.execPath, [
  "node_modules/@playwright/test/cli.js",
  "test",
  "-c",
  "qa/web/playwright.config.ts",
]);
run(
  "Waitlist real reservation, offer, acceptance and mobile layout",
  process.execPath,
  ["frontend/scripts/verify-waitlist.mjs"],
  undefined,
  { WEB_URL: "http://127.0.0.1:5188", API_URL: "http://127.0.0.1:8188" },
);
const sql = spawnSync(
  "docker",
  [
    ...compose,
    "exec",
    "-T",
    "db",
    "psql",
    "-U",
    "slotdesk",
    "-d",
    "slotdesk_test",
    "-v",
    "ON_ERROR_STOP=1",
  ],
  { input: readFileSync("qa/sql/invariants.sql"), encoding: "utf8" },
);
console.log(sql.stdout);
if (sql.status !== 0) {
  console.error(sql.stderr);
  throw Error("SQL invariants failed");
}
results.push({ name: "SQL invariants", status: "passed" });
for (const [name, args, report] of [
  [
    "k6 smoke",
    [
      "run",
      "-e",
      "VUS=1",
      "-e",
      "DURATION=3s",
      "-e",
      "SUMMARY_NAME=k6-smoke",
      "/scripts/read.js",
    ],
    "k6-smoke.json",
  ],
  ["k6 read load", ["run", "/scripts/read.js"], "k6-read.json"],
  ["k6 contention", ["run", "/scripts/contention.js"], "k6-contention.json"],
]) {
  const started = Date.now();
  run(
    name,
    "docker",
    [...compose, "run", "--rm", "--no-deps", "k6", ...args],
    () => {
      const file = path.join(".local", report);
      if (statSync(file).mtimeMs < started - 1000)
        throw Error("Stale k6 summary: " + report);
      const data = JSON.parse(readFileSync(file, "utf8"));
      if (Object.keys(data).length !== 1 || !data.metrics)
        throw Error("Expected metrics-only k6 summary");
    },
  );
}
console.log(
  "\nAll configured automated checks passed. Summaries saved to .local/.",
);
