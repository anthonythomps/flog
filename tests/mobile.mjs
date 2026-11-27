import { addTestPlayers } from "./fixtures.mjs";
import { chromium, devices } from "@playwright/test";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH ||
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
});
const context = await browser.newContext({
  ...devices["iPhone 13"],
  defaultBrowserType: undefined,
});
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.goto("http://localhost:5173", { waitUntil: "networkidle" });
await addTestPlayers(page);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: "artifacts/iphone-home.png", fullPage: true });
assert.equal(
  await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
  false,
);
await page.getByRole("button", { name: "Start a round", exact: true }).click();
await page.screenshot({ path: "artifacts/iphone-setup.png", fullPage: true });
await page.getByLabel("Handicap basis").selectOption("manual");
for (const [name, ph] of [
  ["Alex", "10"],
  ["Sam", "4"],
  ["Taylor", "20"],
])
  await page
    .getByRole("spinbutton", { name: `${name} playing handicap` })
    .fill(ph);
await page.getByRole("button", { name: "Off to the first tee" }).click();
assert.equal(
  await page.getByRole("button", { name: "Set Alex to par" }).innerText(),
  "—\nTap for par",
);
await page.getByRole("button", { name: "Increase Alex score" }).click();
const alexScore = page.getByRole("button", { name: "Set Alex to par" });
assert.equal(await alexScore.locator("strong").innerText(), "5");
assert.equal(await alexScore.locator("small").innerText(), "(+1)");
await page.getByRole("button", { name: "Decrease Alex score" }).click();
await page.getByRole("button", { name: "Decrease Alex score" }).click();
assert.equal(await alexScore.locator("strong").innerText(), "3");
assert.equal(await alexScore.locator("small").innerText(), "(-1)");
await page.getByRole("button", { name: "Increase Alex score" }).click();
await page.getByRole("button", { name: "Increase Alex score" }).click();
await page.getByRole("button", { name: "Set Sam to par" }).click();
await page.getByRole("button", { name: "Pick up Taylor" }).click();
await page.screenshot({ path: "artifacts/iphone-scoring.png", fullPage: true });
const saved = await page.evaluate(() => localStorage.getItem("flog.local.v1"));
assert.ok(saved);
await page.reload();
await page.getByRole("button", { name: /Your round is right here/ }).click();
assert.match(
  await page.getByRole("button", { name: "Set Alex to par" }).innerText(),
  /\+1/,
);
assert.match(
  await page.getByRole("button", { name: "Set Sam to par" }).innerText(),
  /4\s*\(par\)/,
);
assert.match(
  await page.getByRole("button", { name: "Set Taylor to par" }).innerText(),
  /P\/U/,
);
await page.getByRole("button", { name: "Exit round" }).click();
await page
  .getByRole("button", { name: "Exit to front page", exact: true })
  .click();
assert.equal(
  JSON.parse(await page.evaluate(() => localStorage.getItem("flog.local.v1")))
    .rounds[0].status,
  "paused",
);
await page.getByRole("button", { name: /Your round is right here/ }).click();
await page.getByRole("button", { name: "Standings", exact: true }).click();
await page.screenshot({
  path: "artifacts/iphone-standings.png",
  fullPage: true,
  scale: "css",
});
await page.getByRole("button", { name: "Scorecard", exact: true }).click();
await page.screenshot({
  path: "artifacts/iphone-scorecard.png",
  fullPage: true,
  scale: "css",
});
await page.getByRole("button", { name: "Home", exact: true }).click();
await page.getByRole("button", { name: /Try the prize reveal/ }).click();
await page.getByRole("button", { name: "Give it a spin" }).click();
await page.getByRole("button", { name: "Reveal now" }).click();
await page.screenshot({ path: "artifacts/iphone-prize.png", fullPage: true });
const prize = await page.evaluate(
  () => JSON.parse(localStorage.getItem("flog.local.v1")).demoAward.prize,
);
await page.reload();
await page.getByRole("button", { name: /Try the prize reveal/ }).click();
await page.getByRole("button", { name: "Reveal saved prize" }).click();
assert.equal(
  await page.evaluate(
    () => JSON.parse(localStorage.getItem("flog.local.v1")).demoAward.prize,
  ),
  prize,
);
await page.getByRole("button", { name: "Reveal now" }).click();
await page
  .getByRole("button", { name: /Lovely. In the bag.|Active for the round/ })
  .click();
assert.equal(
  await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
  false,
);
await page.setViewportSize({ width: 320, height: 740 });
await page.getByRole("button", { name: "Home", exact: true }).click();
assert.equal(
  await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
  false,
);
await page.screenshot({ path: "artifacts/iphone-320.png", fullPage: true });
await page.setViewportSize({ width: 1440, height: 1100 });
await page.screenshot({ path: "artifacts/desktop-home.png", fullPage: true });
// Exit choices preserve scores when cancelled/paused and remove only the chosen round.
await page.setViewportSize({ width: 390, height: 844 });
await page.getByRole("button", { name: /Your round is right here/ }).click();
const beforeExit = await page.evaluate(() =>
  localStorage.getItem("flog.local.v1"),
);
await page.getByRole("button", { name: "Exit round", exact: true }).click();
await page
  .getByRole("dialog")
  .getByRole("button", { name: "Keep playing", exact: true })
  .click();
assert.equal(
  await page.evaluate(() => localStorage.getItem("flog.local.v1")),
  beforeExit,
);
await page.getByRole("button", { name: "Exit round", exact: true }).click();
await page.screenshot({
  path: "artifacts/iphone-exit-options.png",
  scale: "css",
});
await page
  .getByRole("button", { name: "Exit and delete round", exact: true })
  .click();
await page.getByRole("button", { name: "Keep round", exact: true }).click();
assert.equal(
  await page.evaluate(() => localStorage.getItem("flog.local.v1")),
  beforeExit,
);
await page.keyboard.press("Escape");
assert.equal(await page.getByRole("dialog").count(), 0);
await page.getByRole("button", { name: "Exit round", exact: true }).click();
await page
  .getByRole("button", { name: "Exit and delete round", exact: true })
  .click();
await page.getByRole("button", { name: "Delete round", exact: true }).click();
let afterDelete = JSON.parse(
  await page.evaluate(() => localStorage.getItem("flog.local.v1")),
);
const beforeDelete = JSON.parse(beforeExit);
assert.equal(afterDelete.rounds.length, beforeDelete.rounds.length - 1);
assert.deepEqual(afterDelete.players, beforeDelete.players);
assert.deepEqual(afterDelete.courses, beforeDelete.courses);
assert.deepEqual(afterDelete.demoAward, beforeDelete.demoAward);
await page.reload();
assert.equal(
  await page.getByRole("button", { name: /Your round is right here/ }).count(),
  0,
);
assert.equal(
  JSON.parse(await page.evaluate(() => localStorage.getItem("flog.local.v1")))
    .rounds.length,
  0,
);
assert.deepEqual(errors, []);
await browser.close();
console.log(
  "PASS: iPhone scoring, blank/par/pickup, refresh recovery, exit/resume, standings, scorecard, prize persistence and 320px overflow.",
);
