import { addTestPlayers } from "./fixtures.mjs";
import { chromium, devices } from "@playwright/test";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH ||
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
  args: ["--host-resolver-rules=MAP anthomps-mac.local 127.0.0.1"],
});
try {
  const context = await browser.newContext({ ...devices["iPhone 13"] });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const response = await page.goto("http://anthomps-mac.local:4173/");
  await addTestPlayers(page);
  assert.equal(response.status(), 200);
  assert.equal(await page.evaluate(() => isSecureContext), false);
  assert.equal(
    await page.evaluate(() => typeof crypto.randomUUID),
    "undefined",
  );
  await page
    .getByRole("button", { name: "Start a round", exact: true })
    .click();
  await page.getByRole("button", { name: "Off to the first tee" }).click();
  await page.getByRole("button", { name: "Increase Alex score" }).click();
  let saved = JSON.parse(
    await page.evaluate(() => localStorage.getItem("flog.local.v1")),
  );
  assert.match(
    saved.rounds[0].id,
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
  );
  await page.reload();
  await page.getByRole("button", { name: /Your round is right here/ }).click();
  assert.match(
    await page.getByRole("button", { name: "Set Alex to par" }).innerText(),
    /\+1/,
  );
  assert.deepEqual(errors, []);
  console.log(
    "PASS: allowed .local hostname, insecure HTTP round creation without randomUUID, scoring and recovery. DNS mapped to loopback; this does not verify iPhone network reachability.",
  );
} finally {
  await browser.close();
}
