import { chromium, devices } from "@playwright/test";
import { readFileSync, mkdirSync } from "node:fs";
const password = readFileSync(".env", "utf8")
  .match(/^DEMO_PASSWORD=(.+)$/m)[1]
  .trim();
mkdirSync("docs/screenshots", { recursive: true });
const browser = await chromium.launch({ channel: "chromium" });
for (const [name, options] of [
  ["desktop", { viewport: { width: 1440, height: 1050 } }],
  ["phone", devices["Pixel 7"]],
]) {
  const page = await browser.newPage(options);
  await page.goto("http://127.0.0.1:5188");
  if (name === "desktop")
    await page.screenshot({
      path: "docs/screenshots/desktop-login.png",
      fullPage: true,
    });
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.locator(".slots button").first().waitFor();
  await page.screenshot({
    path: `docs/screenshots/${name}-booking.png`,
    fullPage: true,
  });
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await page.close();
}
await browser.close();
console.log(
  "Captured real QA app screenshots without booking or exposing credentials.",
);
