import { test, expect, Page } from "@playwright/test";
import { readFileSync } from "node:fs";
const password =
  process.env.DEMO_PASSWORD ||
  readFileSync(".env", "utf8")
    .match(/^DEMO_PASSWORD=(.+)$/m)![1]
    .trim();
async function login(page: Page, account = "a@example.test") {
  await page.goto("/");
  await page.getByLabel("Email", { exact: true }).selectOption(account);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
}
async function choose(page: Page) {
  await expect(page.locator(".slots button").first()).toBeVisible();
  await page.locator(".slots button").first().click();
  await page
    .getByRole("button", { name: "Review appointment", exact: true })
    .click();
}

test("W09 password visibility, date navigation and filter reset", async ({
  page,
}) => {
  await page.goto("/");
  const passwordField = page.getByLabel("Password", { exact: true });
  await passwordField.fill("visibility-check-only");
  await page
    .getByRole("button", { name: "Show password", exact: true })
    .click();
  await expect(passwordField).toHaveAttribute("type", "text");
  await expect(passwordField).toHaveValue("visibility-check-only");
  await page
    .getByRole("button", { name: "Hide password", exact: true })
    .click();
  await expect(passwordField).toHaveAttribute("type", "password");
  await login(page);
  await expect(page.locator(".slots button").first()).toBeVisible();
  const date = page.getByLabel("Date", { exact: true });
  const original = await date.inputValue();
  await page.locator(".slots button").first().click();
  await expect(
    page.getByRole("button", { name: "Review appointment", exact: true }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "Next date", exact: true }).click();
  const next = new Date(original + "T12:00:00Z");
  next.setUTCDate(next.getUTCDate() + 1);
  await expect(date).toHaveValue(next.toISOString().slice(0, 10));
  await expect(
    page.getByRole("button", { name: "Review appointment", exact: true }),
  ).toBeDisabled();
  await page
    .getByRole("button", { name: "Previous date", exact: true })
    .click();
  await expect(date).toHaveValue(original);
  await expect(page.locator(".slots button").first()).toBeVisible();
  await page
    .getByRole("button", { name: "My appointments", exact: true })
    .click();
  await page.getByLabel("Period", { exact: true }).selectOption("past");
  await page.getByLabel("Status", { exact: true }).selectOption("cancelled");
  await page
    .getByRole("button", { name: "Clear filters", exact: true })
    .click();
  await expect(page.getByLabel("Period", { exact: true })).toHaveValue(
    "upcoming",
  );
  await expect(page.getByLabel("Status", { exact: true })).toHaveValue("all");
});
test("W01 book, reload, reschedule, cancel, release and rebook", async ({
  page,
}) => {
  test.setTimeout(60000); // Two full booking flows, persistence and native-dialog checks.
  await login(page);
  await choose(page);
  await page
    .getByRole("button", { name: "Confirm booking", exact: true })
    .click();
  await expect(
    page.getByRole("status", { name: "Appointment update" }),
  ).toContainText("confirmed");
  const ref = (await page.locator(".success").innerText()).match(/#(\d+)/)![1];
  const id = `appointment-${ref}`;
  await page.reload();
  await page
    .getByRole("button", { name: "My appointments", exact: true })
    .click();
  await page.getByLabel("Status", { exact: true }).selectOption("confirmed");
  await expect(page.getByTestId(id!)).toBeVisible();
  await page
    .getByTestId(id!)
    .getByRole("button", { name: "Reschedule", exact: true })
    .click();
  await choose(page);
  await page.getByRole("button", { name: "Confirm reschedule" }).click();
  await expect(
    page.getByRole("status", { name: "Appointment update" }),
  ).toContainText("rescheduled");
  await page
    .getByTestId(id!)
    .getByRole("button", { name: "Cancel appointment" })
    .click();
  await expect(
    page.getByRole("button", { name: "Keep appointment" }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page
    .getByTestId(id!)
    .getByRole("button", { name: "Cancel appointment" })
    .click();
  await page.getByRole("button", { name: "Keep appointment" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page
    .getByTestId(id!)
    .getByRole("button", { name: "Cancel appointment" })
    .click();
  await page.getByRole("button", { name: "Confirm cancellation" }).click();
  await expect(
    page.getByRole("status", { name: "Appointment update" }),
  ).toContainText("cancelled");
  await page.getByLabel("Status", { exact: true }).selectOption("cancelled");
  await expect(page.locator(".appointments article").first()).toContainText(
    "cancelled",
  );
  await page
    .getByRole("button", { name: "Book an appointment", exact: true })
    .click();
  await choose(page);
  await page
    .getByRole("button", { name: "Confirm booking", exact: true })
    .click();
  await expect(
    page.getByRole("status", { name: "Appointment update" }),
  ).toContainText("confirmed");
  await page
    .locator(".appointments article")
    .first()
    .getByRole("button", { name: "Cancel appointment" })
    .click();
  await page.getByRole("button", { name: "Confirm cancellation" }).click();
});
test("W05 new booking stays visible after a Past filter", async ({ page }) => {
  await login(page);
  await page
    .getByRole("button", { name: "My appointments", exact: true })
    .click();
  await page.getByLabel("Period", { exact: true }).selectOption("past");
  await page
    .getByRole("button", { name: "Book an appointment", exact: true })
    .click();
  await choose(page);
  await page
    .getByRole("button", { name: "Confirm booking", exact: true })
    .click();
  await expect(page.locator(".success")).toContainText("confirmed");
  const ref = (await page.locator(".success").innerText()).match(/#(\d+)/)![1];
  await expect(page.getByTestId(`appointment-${ref}`)).toBeVisible();
  await page
    .getByTestId(`appointment-${ref}`)
    .getByRole("button", { name: "Cancel appointment" })
    .click();
  await page.getByRole("button", { name: "Confirm cancellation" }).click();
});
test("W02 customer isolation, staff access and explicit Cairo time", async ({
  page,
  request,
}) => {
  await login(page, "b@example.test");
  await expect(page.locator(".slots button").first()).toBeVisible();
  const token = await page.evaluate(() =>
    localStorage.getItem("slotdesk-token"),
  );
  const day = await page.getByLabel("Date", { exact: true }).inputValue();
  const times = await (
    await request.get(
      `http://127.0.0.1:8188/api/slots?service_id=1&provider_id=1&day=${day}`,
      { headers: { Authorization: `Bearer ${token}` } },
    )
  ).json();
  const cairoTime = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Cairo",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(times[0].starts_at));
  await expect(page.locator(".slots button").first()).toHaveText(cairoTime);
  await expect(
    page.getByRole("button", { name: "Staff schedule", exact: true }),
  ).toHaveCount(0);
  await expect(page.getByText(/All times are shown/)).toContainText(
    "Africa/Cairo",
  );
  await page.getByRole("button", { name: "Sign out" }).click();
  await login(page, "staff@example.test");
  await expect(
    page.getByRole("button", { name: "Staff schedule", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Book an appointment", exact: true }),
  ).toHaveCount(0);
  await page.getByLabel("Provider filter").selectOption("1");
  await page.getByLabel("Status", { exact: true }).selectOption("cancelled");
});
test("W03 keyboard, bad credentials, failed availability and recovery", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByLabel("Password", { exact: true }).fill("incorrect");
  await page.getByLabel("Password", { exact: true }).press("Enter");
  await expect(page.getByRole("alert")).toContainText("incorrect");
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Password", { exact: true }).press("Enter");
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
  await page.route("**/api/slots?**", (route) =>
    route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({
        error: { message: "Controlled availability outage" },
      }),
    }),
  );
  await page.getByLabel("Provider", { exact: true }).selectOption("2");
  await expect(page.getByRole("alert")).toContainText(
    "Controlled availability outage",
  );
  await page.unroute("**/api/slots?**");
  await page.getByRole("button", { name: "Refresh availability" }).click();
  await expect(page.locator(".slots button").first()).toBeVisible();
  await expect(page.getByLabel("Provider", { exact: true })).toHaveValue("2");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test("W04 stale availability conflict keeps choices and allows recovery", async ({
  page,
  request,
}) => {
  await login(page);
  await choose(page);
  const token = (
    await request.post("http://127.0.0.1:8188/api/session", {
      data: { email: "b@example.test", password },
    })
  ).json();
  const headers = { Authorization: "Bearer " + (await token).token };
  const day = await page.getByLabel("Date", { exact: true }).inputValue();
  const slots = await (
    await request.get(
      `http://127.0.0.1:8188/api/slots?service_id=1&provider_id=1&day=${day}`,
      { headers },
    )
  ).json();
  const raced = await request.post("http://127.0.0.1:8188/api/appointments", {
    headers,
    data: { service_id: 1, slot_id: slots[0].id },
  });
  expect(raced.status()).toBe(201);
  const appointment = await raced.json();
  try {
    await page
      .getByRole("button", { name: "Confirm booking", exact: true })
      .click();
    await expect(page.getByRole("alert")).toContainText("just booked");
    await expect(page.getByLabel("Date", { exact: true })).toHaveValue(day);
    await expect(
      page.getByRole("button", { name: "Review appointment", exact: true }),
    ).toBeDisabled();
    const future = await (
      await request.get(
        "http://127.0.0.1:8188/api/slots?service_id=1&provider_id=1",
        { headers },
      )
    ).json();
    const next = future.find((s: { date: string }) => s.date !== day);
    await page.getByLabel("Date", { exact: true }).fill(next.date);
    await expect(page.locator(".slots button").first()).toBeVisible();
  } finally {
    await request.post(
      `http://127.0.0.1:8188/api/appointments/${appointment.id}/cancel`,
      { headers },
    );
  }
});
test("W06 pagination and filters reset the page", async ({ page, request }) => {
  const auth = await (
    await request.post("http://127.0.0.1:8188/api/session", {
      data: { email: "b@example.test", password },
    })
  ).json();
  const headers = { Authorization: `Bearer ${auth.token}` };
  const available = await (
    await request.get(
      "http://127.0.0.1:8188/api/slots?service_id=1&provider_id=2",
      { headers },
    )
  ).json();
  const ids: number[] = [];
  try {
    for (const slot of available
      .filter((_: unknown, i: number) => i % 2 === 0)
      .slice(0, 6)) {
      const r = await request.post("http://127.0.0.1:8188/api/appointments", {
        headers,
        data: { service_id: 1, slot_id: slot.id },
      });
      expect(r.status()).toBe(201);
      ids.push((await r.json()).id);
    }
    await login(page, "b@example.test");
    await page
      .getByRole("button", { name: "My appointments", exact: true })
      .click();
    await page.getByLabel("Status", { exact: true }).selectOption("confirmed");
    await expect(page.locator(".appointments article")).toHaveCount(5);
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await expect(page.locator(".pagination")).toContainText("Page 2");
    await expect(page.locator(".appointments article")).toHaveCount(1);
    await page.getByLabel("Period", { exact: true }).selectOption("past");
    await expect(
      page.getByText("No appointments match these filters."),
    ).toBeVisible();
    await page.getByLabel("Period", { exact: true }).selectOption("upcoming");
    await expect(page.locator(".pagination")).toContainText("Page 1");
  } finally {
    for (const id of ids)
      await request.post(
        `http://127.0.0.1:8188/api/appointments/${id}/cancel`,
        { headers },
      );
    await request.delete("http://127.0.0.1:8188/api/session", { headers });
  }
});
test("W07 a revoked session returns to login and recovers", async ({
  page,
  request,
}) => {
  await login(page);
  await expect(page.locator(".slots button").first()).toBeVisible();
  const token = await page.evaluate(() =>
    localStorage.getItem("slotdesk-token"),
  );
  await request.delete("http://127.0.0.1:8188/api/session", {
    headers: { Authorization: `Bearer ${token}` },
  });
  await page.getByLabel("Provider", { exact: true }).selectOption("2");
  await expect(page.getByRole("alert")).toContainText("expired");
  await expect(
    page.getByRole("button", { name: "Sign in", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.locator(".slots button").first()).toBeVisible();
});
test("W08 controlled slow availability cannot overwrite newer choices", async ({
  page,
}) => {
  await login(page);
  await expect(page.locator(".slots button").first()).toBeVisible();
  const day = await page.getByLabel("Date", { exact: true }).inputValue();
  let release!: () => void, entered!: () => void, done!: () => void;
  const held = new Promise<void>((r) => (release = r));
  const started = new Promise<void>((r) => (entered = r));
  const finished = new Promise<void>((r) => (done = r));
  await page.route("**/api/slots?**", async (route) => {
    if (!route.request().url().includes("provider_id=2"))
      return route.continue();
    entered();
    await held;
    try {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([
          { id: 999999, starts_at: `${day}T21:59:00Z`, date: day },
        ]),
      });
    } catch {
      /* cancellation is expected */
    }
    done();
  });
  await page.getByLabel("Provider", { exact: true }).selectOption("2");
  await started;
  await expect(
    page.getByRole("button", { name: "Review appointment", exact: true }),
  ).toBeDisabled();
  await page.getByLabel("Provider", { exact: true }).selectOption("1");
  await expect(page.locator(".slots button").first()).toBeVisible();
  release();
  await finished;
  await expect(page.getByLabel("Provider", { exact: true })).toHaveValue("1");
  await expect(
    page.locator(".slots button").filter({ hasText: "23:59" }),
  ).toHaveCount(0);
});
