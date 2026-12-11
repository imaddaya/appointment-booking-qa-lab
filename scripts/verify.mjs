import { spawnSync } from "node:child_process";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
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
const compose = ["compose", "--env-file", ".env", "-f", "infra/compose.yaml"];
const results = [];
const testedCommit = spawnSync("git", ["rev-parse", "HEAD"], {
  encoding: "utf8",
}).stdout.trim();
const dirty = Boolean(
  spawnSync("git", ["status", "--porcelain"], {
    encoding: "utf8",
  }).stdout.trim(),
);
function run(name, command, args) {
  console.log("\n" + name);
  const r = spawnSync(command, args, {
    cwd: root,
    env: process.env,
    stdio: "inherit",
  });
  results.push({ name, status: r.status === 0 ? "passed" : "failed" });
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
        pending: ["Appium Android device run", "Jira import/retest"],
      },
      null,
      2,
    ),
  );
  if (r.error || r.status !== 0)
    throw Error(name + " failed" + (r.error ? ": " + r.error.message : ""));
}
const npmCli = process.env.npm_execpath;
if (!npmCli) throw Error("Run npm run verify so the local npm CLI is selected");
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
  "-v",
  `${root}/backend:/app`,
  "qa-api",
  "sh",
  "-c",
  "ruff check src tests migrations && ruff format --check src tests migrations && pytest -q",
]);
run("Postman CLI against QA", process.execPath, ["scripts/postman.mjs"]);
run("Playwright real web/API/database", process.execPath, [
  "node_modules/@playwright/test/cli.js",
  "test",
  "-c",
  "qa/web/playwright.config.ts",
]);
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
for (const [name, args] of [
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
  ],
  ["k6 read load", ["run", "/scripts/read.js"]],
  ["k6 contention", ["run", "/scripts/contention.js"]],
])
  run(name, "docker", [...compose, "run", "--rm", "--no-deps", "k6", ...args]);
console.log(
  "\nAll available non-device checks passed. NOT RUN: Appium Android (SDK/device required); Jira (deferred by owner).",
);
