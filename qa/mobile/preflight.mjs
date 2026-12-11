import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
if (existsSync(".env"))
  process.env.DEMO_PASSWORD ||= readFileSync(".env", "utf8")
    .match(/^DEMO_PASSWORD=(.+)$/m)?.[1]
    .trim();
const failures = [];
for (const command of ["adb", "java"]) {
  try {
    execFileSync(command, command === "adb" ? ["version"] : ["-version"], {
      stdio: "pipe",
    });
    console.log(command + ": available");
  } catch {
    failures.push(command + " is missing from PATH");
  }
}
if (!process.env.ANDROID_HOME && !process.env.ANDROID_SDK_ROOT)
  failures.push("ANDROID_HOME/ANDROID_SDK_ROOT is unset");
const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
if (sdk && !existsSync(sdk))
  failures.push("Configured Android SDK directory does not exist");
try {
  const devices = execFileSync("adb", ["devices"], { encoding: "utf8" });
  if (!/\tdevice\b/.test(devices))
    failures.push("No ready Android device/emulator");
  else {
    const target = process.env.ANDROID_UDID
      ? ["-s", process.env.ANDROID_UDID]
      : [];
    if (
      execFileSync(
        "adb",
        [...target, "shell", "getprop", "sys.boot_completed"],
        { encoding: "utf8" },
      ).trim() !== "1"
    )
      failures.push("Android boot is incomplete");
    const chrome = execFileSync(
      "adb",
      [...target, "shell", "dumpsys", "package", "com.android.chrome"],
      { encoding: "utf8" },
    ).match(/versionName=(\d+)\.[\d.]+/);
    if (!chrome) failures.push("Android Chrome is missing");
    else if (
      process.env.CHROMEDRIVER_PATH &&
      existsSync(process.env.CHROMEDRIVER_PATH)
    ) {
      const driver = execFileSync(
        process.env.CHROMEDRIVER_PATH,
        ["--version"],
        { encoding: "utf8" },
      );
      if (!driver.includes("ChromeDriver " + chrome[1] + "."))
        failures.push("Chrome/ChromeDriver major versions differ");
    }
  }
} catch {}
if (
  !process.env.CHROMEDRIVER_PATH ||
  !existsSync(process.env.CHROMEDRIVER_PATH)
)
  failures.push("Set CHROMEDRIVER_PATH to the matching executable");
try {
  if (!(await fetch("http://127.0.0.1:5188/api/ready")).ok)
    failures.push("QA API is not ready through the web proxy");
} catch {
  failures.push("Start the QA web/API services on 5188 first");
}
if (!process.env.DEMO_PASSWORD)
  failures.push("DEMO_PASSWORD must be set for the device session");
if (failures.length) {
  console.error("BLOCKED: " + failures.join("; "));
  process.exitCode = 2;
} else
  console.log(
    "Preflight passed. Check Android Chrome/driver compatibility before starting the session.",
  );
