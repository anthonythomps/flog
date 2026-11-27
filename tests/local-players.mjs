import { chromium, devices } from "@playwright/test";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH ||
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
});
try {
  const context = await browser.newContext({ ...devices["iPhone 13"] }),
    page = await context.newPage(),
    errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://localhost:5173", { waitUntil: "networkidle" });
  assert.equal(await page.locator(".regular").count(), 0);
  assert.equal(
    await page.getByText("YOUR NEXT TEE TIME", { exact: true }).count(),
    0,
  );
  await page
    .getByRole("button", { name: "Start new round", exact: true })
    .click();
  assert.equal(
    await page
      .getByRole("button", { name: "Off to the first tee" })
      .isDisabled(),
    true,
  );
  await page.getByRole("button", { name: "Add or edit players" }).click();
  for (const [name, hi] of [
    ["Local Golfer 1", "12.3"],
    ["Local Golfer 2", "7.4"],
  ]) {
    await page
      .getByRole("button", { name: "Add", exact: true })
      .first()
      .click();
    await page.getByLabel("Name", { exact: true }).fill(name);
    await page.getByLabel("Handicap Index", { exact: true }).fill(hi);
    await page
      .getByRole("button", { name: "Save player", exact: true })
      .click();
  }
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await page
    .getByRole("button", { name: "Start new round", exact: true })
    .click();
  await page.getByRole("button", { name: "Off to the first tee" }).click();
  await page.getByRole("button", { name: "Set Local Golfer 1 to par" }).click();
  const stored = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("flog.local.v1")),
  );
  assert.equal(stored.players.length, 2);
  assert.equal(stored.rounds.length, 1);
  await page.reload();
  await page.getByRole("button", { name: /Continue round/ }).click();
  assert.equal(await page.locator(".player-score").count(), 2);
  assert.equal(
    await page
      .getByRole("button", { name: "Set Local Golfer 1 to par" })
      .locator("strong")
      .innerText(),
    "4",
  );
  assert.deepEqual(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("flog.local.v1")).players,
    ),
    stored.players,
  );
  const clean = await browser.newContext({ ...devices["iPhone 13"] }),
    other = await clean.newPage();
  await other.goto("http://localhost:5173", { waitUntil: "networkidle" });
  assert.equal(await other.locator(".regular").count(), 0);
  assert.equal(
    await other.getByText("Local Golfer 1", { exact: true }).count(),
    0,
  );
  await clean.close();
  assert.deepEqual(errors, []);
  console.log(
    "PASS: empty installs, adding local players, saved round and profile recovery, and isolation from another browser.",
  );
} finally {
  await browser.close();
}
