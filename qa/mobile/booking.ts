import { remote } from "webdriverio";
import { mkdirSync, readFileSync } from "node:fs";
process.env.DEMO_PASSWORD ||= readFileSync(".env", "utf8")
  .match(/^DEMO_PASSWORD=(.+)$/m)?.[1]
  .trim();
if (!process.env.DEMO_PASSWORD)
  throw Error("Set DEMO_PASSWORD locally; do not commit it");
const browser = await remote({
  hostname: "127.0.0.1",
  port: 4723,
  path: "/",
  logLevel: "warn",
  capabilities: {
    platformName: "Android",
    browserName: "Chrome",
    "appium:automationName": "UiAutomator2",
    "appium:deviceName": process.env.ANDROID_DEVICE || "Android",
    "appium:udid": process.env.ANDROID_UDID,
    "appium:chromedriverExecutable": process.env.CHROMEDRIVER_PATH,
  },
});
try {
  await browser.url(process.env.ANDROID_WEB_URL || "http://10.0.2.2:5188");
  await browser.$("select").selectByAttribute("value", "b@example.test");
  await browser.$("input[type=password]").setValue(process.env.DEMO_PASSWORD);
  await browser.$("button=Sign in").click();
  await browser.$("button=Sign out").waitForDisplayed({ timeout: 15000 });
  await browser.$(".slots button").waitForDisplayed({ timeout: 15000 });
  await browser.$(".slots button").click();
  await browser.$("button=Review appointment").click();
  await browser.$("button=Confirm booking").click();
  await browser.$(".success").waitForDisplayed({ timeout: 15000 });
  const reference = (await browser.$(".success").getText()).match(/#(\d+)/)![1];
  const ref = `appointment-${reference}`;
  await browser.refresh();
  await browser.$("button=My appointments").waitForDisplayed();
  await browser.$("button=My appointments").click();
  await browser
    .$('select[aria-label="Status"]')
    .selectByAttribute("value", "confirmed");
  await browser.$(`[data-testid="${ref}"]`).waitForDisplayed();
  await browser.$(`[data-testid="${ref}"] button=Cancel appointment`).click();
  await browser.$("button=Confirm cancellation").click();
  await browser.waitUntil(
    async () => (await browser.$(".success").getText()).includes("cancelled"),
    { timeout: 15000 },
  );
  mkdirSync(".local/mobile", { recursive: true });
  await browser.saveScreenshot(".local/mobile/android-booking.png");
  console.log(
    "Android Chrome: booking, reload persistence and cancellation passed.",
  );
} finally {
  await browser.deleteSession();
}
