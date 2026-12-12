import { chromium, devices, expect } from "@playwright/test";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
const password = readFileSync(".env", "utf8")
  .match(/^DEMO_PASSWORD=(.+)$/m)[1]
  .trim();
mkdirSync("docs/screenshots", { recursive: true });
const browser = await chromium.launch({ channel: "chromium" });
async function showConfirmed(page) {
  const response = page.waitForResponse(
    (r) =>
      r.url().includes("/api/appointments?") &&
      new URL(r.url()).searchParams.get("status") === "confirmed" &&
      r.status() === 200,
  );
  await page.getByLabel("Status", { exact: true }).selectOption("confirmed");
  const result = await (await response).json();
  await expect(page.locator(".appointments article")).toHaveCount(
    result.items.length,
  );
  if (result.items.length)
    await expect(page.locator(".appointments article .status")).toHaveText(
      result.items.map(() => "confirmed"),
    );
  else
    await expect(
      page.getByText("No appointments match these filters."),
    ).toBeVisible();
}
for (const [name, options] of [
  ["desktop", { viewport: { width: 1440, height: 1050 } }],
  ["phone", devices["Pixel 7"]],
]) {
  const page = await browser.newPage(options);
  await page.goto("http://127.0.0.1:5188");
  await page
    .getByRole("link", { name: "SlotDesk home", exact: true })
    .waitFor();
  await page.screenshot({
    path: `docs/screenshots/${name}-login.png`,
    fullPage: true,
    scale: "css",
    animations: "disabled",
  });
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.locator(".slots button").first().waitFor();
  await page.locator(".slots button").first().click();
  await page.screenshot({
    path: `docs/screenshots/${name}-booking.png`,
    fullPage: true,
    scale: "css",
    animations: "disabled",
  });
  if (name === "desktop") {
    await page
      .getByRole("button", { name: "Review appointment", exact: true })
      .click();
    await page.screenshot({
      path: "docs/screenshots/desktop-review.png",
      fullPage: true,
      animations: "disabled",
    });
    await page
      .getByRole("button", { name: "My appointments", exact: true })
      .click();
    await showConfirmed(page);
    await page.screenshot({
      path: "docs/screenshots/desktop-appointments.png",
      fullPage: true,
      animations: "disabled",
    });
  }
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  if (name === "desktop") {
    await page
      .getByLabel("Email", { exact: true })
      .selectOption("staff@example.test");
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "Staff schedule", exact: true }),
    ).toBeVisible();
    await showConfirmed(page);
    await page.screenshot({
      path: "docs/screenshots/desktop-staff.png",
      fullPage: true,
      animations: "disabled",
    });
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
  }
  await page.close();
}
const layout = [];
for (const width of [320, 393, 768, 1024, 1440]) {
  const page = await browser.newPage({
    viewport: { width, height: 900 },
    reducedMotion: "reduce",
  });
  async function check(view) {
    const dimensions = await page.evaluate(() => ({
      viewport: innerWidth,
      content: document.documentElement.scrollWidth,
    }));
    if (dimensions.content > dimensions.viewport) {
      console.log(
        view,
        width,
        await page.evaluate(() => ({
          scrollX,
          overflows: Array.from(document.querySelectorAll("body *"))
            .map((el) => ({
              tag: el.tagName,
              class: typeof el.className === "string" ? el.className : "svg",
              left: el.getBoundingClientRect().left,
              right: el.getBoundingClientRect().right + scrollX,
              width: el.getBoundingClientRect().width,
              scroll: el.scrollWidth,
              client: el.clientWidth,
            }))
            .filter(
              (r) =>
                r.width &&
                (r.right > innerWidth + 0.1 || r.scroll > r.client + 1),
            )
            .slice(0, 25),
        })),
      );
      await page.screenshot({
        path: ".local/frontend-overflow.png",
        fullPage: true,
        animations: "disabled",
      });
    }
    expect(
      dimensions.content,
      `${view} overflows at ${width}px`,
    ).toBeLessThanOrEqual(dimensions.viewport);
    layout.push({ width, view, horizontalOverflow: false });
  }
  await page.goto("http://127.0.0.1:5188");
  await expect(
    page.getByRole("button", { name: "Sign in", exact: true }),
  ).toBeVisible();
  await check("login");
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.locator(".slots button").first().waitFor();
  await page.locator(".slots button").first().click();
  if (width <= 700)
    await expect(
      page.getByRole("button", { name: "Review appointment", exact: true }),
    ).toBeInViewport();
  await check("booking");
  if (width === 320)
    await page.screenshot({
      path: ".local/frontend-320.png",
      fullPage: true,
      animations: "disabled",
    });
  const appointmentsResponse = page.waitForResponse(
    (r) => r.url().includes("/api/appointments?") && r.status() === 200,
  );
  await page
    .getByRole("button", { name: "My appointments", exact: true })
    .click();
  const data = await (await appointmentsResponse).json();
  await expect(page.locator(".appointments article")).toHaveCount(
    data.items.length,
  );
  await check("appointments");
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await page
    .getByLabel("Email", { exact: true })
    .selectOption("staff@example.test");
  await page.getByLabel("Password", { exact: true }).fill(password);
  const staffResponse = page.waitForResponse(
    (r) => r.url().includes("/api/appointments?") && r.status() === 200,
  );
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  const staffData = await (await staffResponse).json();
  await expect(page.locator(".appointments article")).toHaveCount(
    staffData.items.length,
  );
  await check("staff");
  for (const [tab, view, heading] of [
    ["Availability", "availability", "Your working week."],
    ["Services & providers", "catalog", "What you offer. Who delivers it."],
    ["Updates", "updates", /unread updates/],
    ["Account", "account", "Local time, wherever you are."],
  ]) {
    await page.getByRole("button", { name: tab, exact: true }).click();
    await expect(page.getByRole("heading", { name: heading })).toBeVisible();
    if (view === "catalog")
      await expect(page.locator(".catalog-card").first()).toBeVisible();
    if (view === "updates")
      await expect(
        page.getByText("Loading updates…", { exact: true }),
      ).toHaveCount(0);
    await check(view);
    if (width === 1440 && ["availability", "catalog"].includes(view))
      await page.screenshot({
        path: `docs/screenshots/desktop-${view}.png`,
        fullPage: true,
        animations: "disabled",
      });
    if (width === 320 && view === "availability")
      await page.screenshot({
        path: ".local/availability-320.png",
        fullPage: true,
        animations: "disabled",
      });
  }
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await page.close();
}
writeFileSync(
  ".local/frontend-layout.json",
  JSON.stringify(
    {
      at: new Date().toISOString(),
      source: execFileSync("git", ["rev-parse", "HEAD"], {
        encoding: "utf8",
      }).trim(),
      checks: layout,
    },
    null,
    2,
  ),
);
await browser.close();
console.log(
  "Captured real QA screens and passed 40 responsive checks (320–1440px), without booking or exposing credentials.",
);
