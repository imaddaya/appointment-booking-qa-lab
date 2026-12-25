import assert from "node:assert/strict";
import { createServer } from "node:http";
import { remote } from "webdriverio";

const calls = [];
let currentUrl = "";
const server = createServer(async (req, res) => {
  let body = "";
  for await (const part of req) body += part;
  const data = body ? JSON.parse(body) : {};
  calls.push({ method: req.method, path: req.url, data });
  let value = null;
  if (req.method === "POST" && req.url === "/session") {
    value = {
      sessionId: "synthetic-session",
      capabilities: { browserName: "chrome", browserVersion: "132.0.0" },
    };
  } else if (req.url.endsWith("/url")) {
    if (req.method === "POST") currentUrl = data.url;
    else value = currentUrl;
  } else if (req.url.endsWith("/element")) {
    value = { "element-6066-11e4-a52e-4f735466cecf": "synthetic-element" };
  } else if (req.url.endsWith("/elements")) {
    value = [{ "element-6066-11e4-a52e-4f735466cecf": "synthetic-element" }];
  } else if (req.url.endsWith("/execute/sync")) {
    value = data.script.includes("style?.display") ? { value: "block" } : true;
  } else if (req.url.endsWith("/displayed")) value = true;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify({ value }));
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
let browser;
try {
  browser = await remote({
    hostname: "127.0.0.1",
    port: server.address().port,
    path: "/",
    logLevel: "silent",
    capabilities: { browserName: "chrome" },
  });
  await browser.url("http://127.0.0.1/slotdesk-fixture");
  assert.equal(await browser.getUrl(), "http://127.0.0.1/slotdesk-fixture");
  const button = await browser.$("button=Sign in");
  await button.waitForDisplayed({ timeout: 1000 });
  await button.click();
  await browser.refresh();
  assert.ok(
    calls.some(
      (call) =>
        (call.path.endsWith("/element") || call.path.endsWith("/elements")) &&
        call.data.using === "xpath" &&
        call.data.value.includes("Sign in"),
    ),
  );
  assert.ok(calls.some((call) => call.path.endsWith("/click")));
  assert.ok(calls.some((call) => call.path.endsWith("/refresh")));
  await browser.deleteSession();
  browser = null;
  assert.ok(calls.some((call) => call.method === "DELETE"));
  console.log(
    "WebdriverIO W3C contract passed: session, URL, text selector, display wait, click, refresh and cleanup. Controlled local HTTP server; no Android-device claim.",
  );
} finally {
  if (browser) await browser.deleteSession();
  await new Promise((resolve) => server.close(resolve));
}
