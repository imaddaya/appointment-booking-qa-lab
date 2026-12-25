import { chromium, expect, request } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
const origin = process.env.WEB_URL || "http://127.0.0.1:3112";
const api = process.env.API_URL || "http://127.0.0.1:5112";
const password = process.env.DEMO_PASSWORD || "UpgradeDemo123!";
const client = await request.newContext({ baseURL: api });
const auth = await client.post("/api/session", {
  data: { email: "a@example.test", password },
});
expect(auth.ok()).toBeTruthy();
const headers = { Authorization: "Bearer " + (await auth.json()).token };
const available = await (
  await client.get(
    "/api/slots?provider_id=1&service_id=1&duration_minutes=30",
    { headers },
  )
).json();
const secondAuth = await client.post("/api/session", {
  data: { email: "b@example.test", password },
});
expect(secondAuth.ok()).toBeTruthy();
const secondHeaders = {
  Authorization: "Bearer " + (await secondAuth.json()).token,
};
const secondAvailable = await (
  await client.get(
    "/api/slots?provider_id=1&service_id=1&duration_minutes=30",
    { headers: secondHeaders },
  )
).json();
const eligible = new Set(secondAvailable.map((slot) => slot.id));
const selected = available.find((slot) => eligible.has(slot.id));
expect(selected).toBeTruthy();
const booked = await client.post("/api/appointments", {
  headers,
  data: {
    service_id: 1,
    slot_id: selected.id,
    duration_minutes: 30,
    description: "Synthetic waitlist demonstration",
  },
});
expect(booked.status()).toBe(201);
const appointment = await booked.json();
const out = fileURLToPath(
  new URL("../../docs/screenshots/waitlist", import.meta.url),
);
await mkdir(out, { recursive: true });
const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1280, height: 1000 },
  recordVideo: { dir: out, size: { width: 1280, height: 1000 } },
});
const page = await context.newPage();
try {
  await page.goto(origin);
  await page
    .getByLabel("Email", { exact: true })
    .selectOption("b@example.test");
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page
    .getByRole("button", { name: "Waitlist & offers", exact: true })
    .click();
  const label = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Cairo",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(selected.starts_at));
  await page
    .locator("li")
    .filter({ hasText: label })
    .getByRole("button", { name: "Join waitlist", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Leave waitlist", exact: true }),
  ).toBeVisible();
  const cancelled = await client.post(
    `/api/appointments/${appointment.id}/cancel`,
    { headers },
  );
  expect(cancelled.status()).toBe(200);
  await page.getByRole("button", { name: "Refresh offers" }).click();
  await expect(
    page.getByRole("button", { name: "Accept offer", exact: true }),
  ).toBeVisible();
  await page.screenshot({ path: out + "/offered-slot.png", fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: out + "/offered-slot-mobile.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.getByRole("button", { name: "Accept offer", exact: true }).click();
  await expect(
    page.getByText("Offer accepted. Your appointment is in My appointments."),
  ).toBeVisible();
  await page.reload();
  await page
    .getByRole("button", { name: "Waitlist & offers", exact: true })
    .click();
  await expect(
    page
      .locator("article.panel")
      .first()
      .getByText("accepted", { exact: true }),
  ).toBeVisible();
  console.log(
    "PASS: actual API reservation, browser join, cancellation offer, acceptance and reload.",
  );
} finally {
  await context.close();
  await browser.close();
  await client.dispose();
}
