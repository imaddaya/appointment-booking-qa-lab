import { test, expect, Page } from "@playwright/test";
import { readFileSync } from "node:fs";
const password =
  process.env.DEMO_PASSWORD ||
  readFileSync(".env", "utf8")
    .match(/^DEMO_PASSWORD=(.+)$/m)![1]
    .trim();
const base = "http://127.0.0.1:8188/api";
async function login(page: Page, email: string, pw = password) {
  await page.goto("/");
  await page
    .getByLabel("Email", { exact: true })
    .selectOption(email.endsWith("@example.test") ? email : "custom");
  if (!email.endsWith("@example.test"))
    await page.getByLabel("Account email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(pw);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
}
async function nav(page: Page, name: string) {
  await page.getByRole("button", { name, exact: true }).click();
}
test("W10 complete business setup, provider hours, customer booking and retained history", async ({
  page,
  request,
  browser,
}) => {
  test.setTimeout(150000);
  const key = Date.now() + "-" + test.info().project.name;
  const serviceName = "Clinic " + key,
    providerName = "Specialist " + key,
    email = "provider-" + key + "@example.invalid",
    pw = "Private-setup-" + key;
  const staffAuth = await (
      await request.post(base + "/session", {
        data: { email: "staff@example.test", password },
      })
    ).json(),
    sh = { Authorization: "Bearer " + staffAuth.token };
  const customerAuth = await (
      await request.post(base + "/session", {
        data: { email: "b@example.test", password },
      })
    ).json(),
    ch = { Authorization: "Bearer " + customerAuth.token };
  let sid = 0,
    pid = 0,
    aid = 0;
  const providerPage = await browser.newPage({
    baseURL: "http://127.0.0.1:5188",
  });
  const customerPage = await browser.newPage({
    baseURL: "http://127.0.0.1:5188",
  });
  try {
    await login(page, "staff@example.test");
    await nav(page, "Services & providers");
    await nav(page, "Add service");
    await page.getByLabel("Service name", { exact: true }).fill(serviceName);
    await page
      .getByLabel("Service description", { exact: true })
      .fill("A detailed hardware troubleshooting consultation.");
    await page.getByRole("checkbox", { name: "60 min", exact: true }).check();
    await page
      .getByRole("combobox", { name: "Delivery", exact: true })
      .selectOption("in_person");
    await page
      .getByLabel("Meeting location", { exact: true })
      .fill("Workshop 12, Central Avenue");
    await nav(page, "Save service");
    await expect(
      page.getByRole("status", { name: "Appointment update" }),
    ).toContainText("Service created");
    sid = (
      await (
        await request.get(base + "/services?manage=true", { headers: sh })
      ).json()
    ).find((s: any) => s.name === serviceName).id;
    await nav(page, "Providers");
    await nav(page, "Add provider");
    await page.getByLabel("Provider name", { exact: true }).fill(providerName);
    await page.getByLabel("Provider email", { exact: true }).fill(email);
    await page.getByLabel("Initial password").fill(pw);
    await page
      .getByLabel("Initial working & display time zone", { exact: true })
      .selectOption("UTC");
    await page
      .getByRole("checkbox", { name: serviceName, exact: true })
      .check();
    await nav(page, "Save provider");
    await expect(
      page.getByRole("status", { name: "Appointment update" }),
    ).toContainText("Set their working hours");
    pid = (
      await (
        await request.get(base + "/providers?manage=true", { headers: sh })
      ).json()
    ).find((p: any) => p.name === providerName).id;
    const empty = await (
      await request.get(`${base}/slots?service_id=${sid}&provider_id=${pid}`, {
        headers: ch,
      })
    ).json();
    expect(empty).toEqual([]);
    await login(providerPage, email, pw);
    await expect(
      providerPage.getByRole("button", {
        name: "Services & providers",
        exact: true,
      }),
    ).toHaveCount(0);
    await nav(providerPage, "Availability");
    await expect(
      providerPage.getByRole("heading", { name: "Your working week." }),
    ).toBeVisible();
    for (const fieldset of await providerPage.locator(".day-editor").all())
      await fieldset.getByRole("button", { name: "Add time window" }).click();
    await nav(providerPage, "Save working hours");
    await expect(
      providerPage.getByRole("status", { name: "Appointment update" }),
    ).toContainText("Working hours saved");
    const later = new Date(Date.now() + 15 * 86400000)
      .toISOString()
      .slice(0, 10);
    await providerPage.getByLabel("From date", { exact: true }).fill(later);
    await providerPage.getByLabel("Through date", { exact: true }).fill(later);
    await providerPage.getByLabel("Reason / note").fill("Annual leave");
    await nav(providerPage, "Save date exception");
    await expect(
      providerPage.locator(".exception-row").filter({ hasText: later }),
    ).toContainText("Closed");
    const date = new Date(Date.now() + 14 * 86400000)
      .toISOString()
      .slice(0, 10);
    await login(customerPage, "b@example.test");
    await customerPage
      .getByLabel("Service", { exact: true })
      .selectOption(String(sid));
    await customerPage
      .getByLabel("Session length", { exact: true })
      .selectOption("60");
    await customerPage.getByLabel("Date", { exact: true }).fill(date);
    await customerPage
      .getByLabel("What is this appointment about?", { exact: false })
      .fill(
        "My laptop loses Wi-Fi every ten minutes. Please diagnose the adapter and explain the repair options.",
      );
    await expect(customerPage.locator(".slots button").first()).toBeVisible();
    await customerPage.locator(".slots button").first().click();
    await nav(customerPage, "Review appointment");
    await expect(
      customerPage.getByRole("complementary", { name: "Appointment summary" }),
    ).toContainText("60 minutes");
    await expect(
      customerPage.getByRole("complementary", { name: "Appointment summary" }),
    ).toContainText("Workshop 12");
    await nav(customerPage, "Confirm booking");
    await expect(customerPage.locator(".success")).toContainText("confirmed");
    aid = Number(
      (await customerPage.locator(".success").innerText()).match(/#(\d+)/)![1],
    );
    const card = customerPage.getByTestId("appointment-" + aid);
    await expect(card).toContainText("My laptop loses Wi-Fi");
    await nav(providerPage, "My schedule");
    await providerPage
      .getByLabel("Search appointments", { exact: true })
      .fill("My laptop loses Wi-Fi");
    const assigned = providerPage.getByTestId("appointment-" + aid);
    await expect(assigned).toBeVisible();
    await assigned.getByText("Appointment details", { exact: true }).click();
    await assigned
      .getByLabel("Joining instructions", { exact: true })
      .fill("Bring your laptop and its charger. Ask for reception on arrival.");
    await assigned
      .getByRole("button", { name: "Save joining instructions" })
      .click();
    await expect(providerPage.locator(".success")).toContainText("updated");
    await nav(customerPage, "Refresh appointments");
    await card.getByText("Appointment details", { exact: true }).click();
    await expect(card.locator(".details-body")).toContainText(
      "Bring your laptop",
    );
    await card
      .getByRole("button", { name: "Delete appointment", exact: true })
      .click();
    await expect(customerPage.getByRole("dialog")).toContainText(
      "Staff and the provider keep",
    );
    await nav(customerPage, "Confirm deletion");
    await expect(card).toHaveCount(0);
    await expect(customerPage.locator(".success")).toContainText("removed");
    const retained = await request.get(base + "/appointments/" + aid, {
      headers: sh,
    });
    expect(retained.ok()).toBeTruthy();
    expect(await retained.json()).toMatchObject({
      status: "cancelled",
      customer_hidden: true,
      description: expect.stringContaining("Wi-Fi"),
    });
    expect(
      (
        await request.get(base + "/appointments/" + aid, { headers: ch })
      ).status(),
    ).toBe(404);
    expect(
      await (
        await request.get(
          `${base}/slots?service_id=${sid}&provider_id=${pid}&day=${later}`,
          { headers: ch },
        )
      ).json(),
    ).toEqual([]);
    await nav(page, "Services & providers");
    await nav(page, "Services");
    const serviceCard = page.locator(".catalog-card").filter({
      has: page.getByRole("heading", { name: serviceName, exact: true }),
    });
    await serviceCard
      .getByRole("button", { name: "Edit service", exact: true })
      .click();
    await page
      .getByRole("checkbox", {
        name: "Available for new bookings",
        exact: true,
      })
      .uncheck();
    await nav(page, "Save service");
    await expect(
      page.getByRole("button", { name: "Add service", exact: true }),
    ).toBeEnabled();
    await expect(serviceCard).toHaveCount(0);
    await page
      .getByLabel("Catalog status", { exact: true })
      .selectOption("inactive");
    const nextCatalogPage = page.getByRole("button", {
      name: "Next",
      exact: true,
    });
    while (
      (await serviceCard.count()) === 0 &&
      (await nextCatalogPage.isEnabled())
    )
      await nextCatalogPage.click();
    await expect(serviceCard).toContainText("Archived");
    await serviceCard
      .getByRole("button", { name: "Edit service", exact: true })
      .click();
    await page
      .getByRole("checkbox", {
        name: "Available for new bookings",
        exact: true,
      })
      .check();
    await nav(page, "Save service");
    await page
      .getByLabel("Catalog status", { exact: true })
      .selectOption("active");
    await expect(serviceCard).toContainText("Active");
  } finally {
    if (aid)
      await request.post(base + "/appointments/" + aid + "/cancel", {
        headers: sh,
        data: { reason: "QA cleanup" },
      });
    if (!pid)
      pid =
        (
          await (
            await request.get(base + "/providers?manage=true", { headers: sh })
          ).json()
        ).find((p: any) => p.name === providerName)?.id || 0;
    if (pid && sid)
      await request.put(base + "/providers/" + pid, {
        headers: sh,
        data: { name: providerName, service_ids: [sid], active: false },
      });
    if (!sid)
      sid =
        (
          await (
            await request.get(base + "/services?manage=true", { headers: sh })
          ).json()
        ).find((s: any) => s.name === serviceName)?.id || 0;
    if (sid) {
      const s = (
        await (
          await request.get(base + "/services?manage=true", { headers: sh })
        ).json()
      ).find((s: any) => s.id === sid);
      const { id, duration_minutes, ...body } = s;
      await request.put(base + "/services/" + sid, {
        headers: sh,
        data: { ...body, active: false },
      });
    }
    await providerPage.close();
    await customerPage.close();
    await request.delete(base + "/session", { headers: sh });
    await request.delete(base + "/session", { headers: ch });
  }
});
test("W11 profile time-zone changes preserve the booked instant", async ({
  page,
  request,
}) => {
  const auth = await (
      await request.post(base + "/session", {
        data: { email: "a@example.test", password },
      })
    ).json(),
    headers = { Authorization: "Bearer " + auth.token };
  let aid = 0;
  try {
    const slots = await (
      await request.get(base + "/slots?service_id=1&provider_id=1", { headers })
    ).json();
    const booking = await request.post(base + "/appointments", {
      headers,
      data: {
        service_id: 1,
        slot_id: slots[0].id,
        description: "Time zone verification " + Date.now(),
      },
    });
    expect(booking.status()).toBe(201);
    const a = await booking.json();
    aid = a.id;
    await login(page, "a@example.test");
    await nav(page, "Account");
    await page
      .getByLabel("Time zone", { exact: true })
      .selectOption("Asia/Tokyo");
    await nav(page, "Save profile");
    await expect(page.getByText(/All times are shown/)).toContainText(
      "Asia/Tokyo",
    );
    await nav(page, "My appointments");
    const card = page.getByTestId("appointment-" + aid);
    await expect(card).toContainText(
      new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Tokyo",
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(a.starts_at)),
    );
    expect(
      (
        await (
          await request.get(base + "/appointments/" + aid, { headers })
        ).json()
      ).starts_at,
    ).toBe(a.starts_at);
  } finally {
    await request.patch(base + "/me", {
      headers,
      data: { name: auth.user.name, timezone: auth.user.timezone },
    });
    if (aid)
      await request.post(base + "/appointments/" + aid + "/cancel", {
        headers,
      });
    await request.delete(base + "/session", { headers });
  }
});
test("W12 slow appointment search cannot replace newer results", async ({
  page,
  request,
}) => {
  const auth = await (
      await request.post(base + "/session", {
        data: { email: "a@example.test", password },
      })
    ).json(),
    headers = { Authorization: "Bearer " + auth.token };
  let aid = 0;
  let release!: () => void;
  const held = new Promise<void>((r) => (release = r));
  let entered!: () => void;
  const started = new Promise<void>((r) => (entered = r));
  let finished!: () => void;
  const done = new Promise<void>((r) => (finished = r));
  try {
    const slots = await (
      await request.get(base + "/slots?service_id=1&provider_id=1", { headers })
    ).json();
    const booking = await request.post(base + "/appointments", {
      headers,
      data: {
        service_id: 1,
        slot_id: slots[0].id,
        description: "Search regression current result",
      },
    });
    expect(booking.status()).toBe(201);
    const a = await booking.json();
    aid = a.id;
    await login(page, "a@example.test");
    await nav(page, "My appointments");
    await expect(page.getByTestId("appointment-" + aid)).toBeVisible();
    await page.route("**/api/appointments?**", async (route) => {
      if (new URL(route.request().url()).searchParams.get("q") !== "hold-old")
        return route.continue();
      entered();
      await held;
      try {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            items: [
              { ...a, description: "STALE RESPONSE SHOULD NEVER APPEAR" },
            ],
            total: 1,
            page: 1,
            page_size: 5,
          }),
        });
      } catch {
        /* aborted request */
      }
      finished();
    });
    await page
      .getByLabel("Search appointments", { exact: true })
      .fill("hold-old");
    await started;
    await page
      .getByLabel("Search appointments", { exact: true })
      .fill("Search regression current result");
    await expect(page.getByTestId("appointment-" + aid)).toContainText(
      "Search regression current result",
    );
    release();
    await done;
    await expect(
      page.getByText("STALE RESPONSE SHOULD NEVER APPEAR"),
    ).toHaveCount(0);
  } finally {
    release?.();
    if (aid)
      await request.post(base + "/appointments/" + aid + "/cancel", {
        headers,
      });
    await request.delete(base + "/session", { headers });
  }
});
test("W13 staff books and moves a customer appointment with an audited reason", async ({
  page,
  request,
}) => {
  test.setTimeout(60000);
  const auth = await (
      await request.post(base + "/session", {
        data: { email: "staff@example.test", password },
      })
    ).json(),
    headers = { Authorization: "Bearer " + auth.token };
  let aid = 0;
  try {
    await login(page, "staff@example.test");
    await nav(page, "Book for a customer");
    await page
      .getByLabel("Find a customer", { exact: true })
      .fill("a@example.test");
    await page.getByLabel("Customer", { exact: true }).selectOption("1");
    await page
      .getByLabel("What is this appointment about?", { exact: false })
      .fill("Staff-assisted printer troubleshooting");
    await page.locator(".slots button").first().click();
    await nav(page, "Review appointment");
    await nav(page, "Confirm booking");
    await expect(page.locator(".success")).toContainText("confirmed");
    aid = Number(
      (await page.locator(".success").innerText()).match(/#(\d+)/)![1],
    );
    const card = page.getByTestId("appointment-" + aid);
    await expect(card).toBeVisible();
    await card.getByRole("button", { name: "Reschedule", exact: true }).click();
    await page.getByLabel("Provider", { exact: true }).selectOption("2");
    await page.locator(".slots button").first().click();
    await expect(
      page.getByRole("button", { name: "Review appointment", exact: true }),
    ).toBeDisabled();
    await page
      .getByLabel("Reason for moving this appointment", { exact: true })
      .fill("Maya is unavailable; customer agreed to meet Omar.");
    await nav(page, "Review appointment");
    await nav(page, "Confirm reschedule");
    await expect(page.locator(".success")).toContainText("rescheduled");
    await expect(card).toContainText("Omar Nabil");
    await card.getByText("Appointment details", { exact: true }).click();
    await expect(card).toContainText("customer agreed");
    await card
      .getByRole("button", { name: "Cancel appointment", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Confirm cancellation", exact: true }),
    ).toBeDisabled();
    await page
      .getByLabel("Cancellation reason", { exact: true })
      .fill("Customer resolved the issue before the appointment.");
    await nav(page, "Confirm cancellation");
    await expect(page.locator(".success")).toContainText("cancelled");
  } finally {
    if (aid)
      await request.post(base + "/appointments/" + aid + "/cancel", {
        headers,
        data: { reason: "QA cleanup" },
      });
    await request.delete(base + "/session", { headers });
  }
});
test("W14 customer registration, profile and password change through the interface", async ({
  page,
  request,
}) => {
  test.setTimeout(60000);
  const key = Date.now() + "-" + test.info().project.name,
    email = "customer-" + key + "@example.invalid",
    pw = "Initial-Password-" + key,
    newpw = "Changed-Password-" + key;
  await page.goto("/");
  await nav(page, "Create a customer account");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Your name", { exact: true }).fill("QA New Customer");
  await page.getByLabel("Time zone", { exact: false }).fill("Europe/London");
  await page.getByLabel("Password", { exact: true }).fill(pw);
  await nav(page, "Create account");
  await expect(page.getByRole("button", { name: "Sign out" })).toBeVisible();
  await nav(page, "My appointments");
  await expect(
    page.getByText("No appointments match these filters."),
  ).toBeVisible();
  await nav(page, "Account");
  await page.getByLabel("Current password", { exact: true }).fill(pw);
  await page.getByLabel("New password", { exact: true }).fill(newpw);
  await nav(page, "Change password & sign out");
  await expect(
    page.getByRole("button", { name: "Sign in", exact: true }),
  ).toBeVisible();
  await login(page, email, newpw);
  await nav(page, "Account");
  await expect(page.getByLabel("Time zone", { exact: true })).toHaveValue(
    "Europe/London",
  );
  expect(
    (
      await request.post(base + "/session", { data: { email, password: pw } })
    ).status(),
  ).toBe(401);
});
