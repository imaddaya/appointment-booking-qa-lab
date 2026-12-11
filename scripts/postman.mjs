import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
const password =
  process.env.DEMO_PASSWORD ||
  readFileSync(".env", "utf8")
    .match(/^DEMO_PASSWORD=(.+)$/m)[1]
    .trim();
mkdirSync(".local", { recursive: true });
const environment = {
  name: "Local runtime only",
  values: [
    { key: "baseUrl", value: "http://127.0.0.1:8188", enabled: true },
    { key: "demoPassword", value: password, enabled: true, type: "secret" },
  ],
};
writeFileSync(".local/postman.env.json", JSON.stringify(environment));
const { POSTMAN_API_KEY: unused, ...localEnv } = process.env;
const result = spawnSync(
  process.execPath,
  [
    "node_modules/postman-cli/bin/postman.js",
    "collection",
    "run",
    "qa/api/postman/slotdesk.postman_collection.json",
    "-e",
    ".local/postman.env.json",
    "--reporters",
    "cli",
  ],
  { stdio: "inherit", env: { ...localEnv, POSTMAN_DISABLE_TELEMETRY: "1" } },
);
if (result.error) {
  console.error(result.error.message);
  process.exit(2);
}
process.exit(result.status ?? 2);
