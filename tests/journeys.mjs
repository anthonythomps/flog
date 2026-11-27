import { addTestPlayers } from "./fixtures.mjs";
import { chromium, devices } from "@playwright/test";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH ||
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
});
const ctx = await browser.newContext({
  ...devices["iPhone 13"],
  reducedMotion: "reduce",
});
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.goto("http://localhost:5173", { waitUntil: "networkidle" });
await addTestPlayers(page);
await page.getByRole("button", { name: "Start a round", exact: true }).click();
await page.getByLabel("Handicap basis").selectOption("scratch");
await page.getByRole("button", { name: "Off to the first tee" }).click();
for (let h = 0; h < 18; h++) {
  for (const name of ["Alex", "Sam", "Taylor"])
    await page.getByRole("button", { name: `Set ${name} to par` }).click();
  if (h < 17)
    await page.getByRole("button", { name: "Next hole", exact: true }).click();
}
await page.getByRole("button", { name: "Finish round", exact: true }).click();
await page.getByRole("button", { name: "Finish & see results" }).click();
await page.getByText("Alex & Sam & Taylor share the win").waitFor();
await page.screenshot({ path: "artifacts/iphone-results.png", fullPage: true });
let stored = await page.evaluate(() =>
  JSON.parse(localStorage.getItem("flog.local.v1")),
);
assert.equal(stored.rounds[0].status, "complete");
assert.equal(stored.rounds[0].scores.alex[17], 5);
await page.getByRole("button", { name: "History", exact: true }).click();
await page.getByRole("heading", { name: "Player records" }).waitFor();
await page
  .getByRole("navigation", { name: "Main navigation" })
  .getByRole("button", { name: "Settings", exact: true })
  .click();
await page.getByRole("button", { name: "Edit", exact: true }).first().click();
await page.getByLabel("Name", { exact: true }).fill("Al");
await page.getByLabel("Handicap Index", { exact: true }).fill("15.1");
await page.getByRole("button", { name: "Save player" }).click();
stored = await page.evaluate(() =>
  JSON.parse(localStorage.getItem("flog.local.v1")),
);
assert.equal(stored.players[0].name, "Al");
assert.equal(stored.rounds[0].players[0].name, "Alex");
assert.equal(stored.rounds[0].players[0].hi, 15);
await page.getByRole("button", { name: "Add", exact: true }).first().click();
await page.getByLabel("Name", { exact: true }).fill("Morgan");
await page.getByLabel("Handicap Index", { exact: true }).fill("12");
await page.getByRole("button", { name: "Save player" }).click();
await page.getByRole("button", { name: "Edit", exact: true }).last().click();
await page.getByLabel("Hole 1 yards", { exact: true }).fill("326");
await page.getByRole("button", { name: "Save course" }).click();
stored = await page.evaluate(() =>
  JSON.parse(localStorage.getItem("flog.local.v1")),
);
assert.equal(stored.courses[0].tees[0].holes[0].yards, 326);
assert.equal(stored.rounds[0].tee.holes[0].yards, 325);
await page.getByRole("button", { name: "Play", exact: true }).click();
await page.getByLabel("Play as").selectOption("scramble");
await page.getByRole("button", { name: "Off to the first tee" }).click();
await page.getByRole("button", { name: "Set Team A to par" }).click();
await page.getByRole("button", { name: "Increase Team B score" }).click();
stored = await page.evaluate(() =>
  JSON.parse(localStorage.getItem("flog.local.v1")),
);
assert.equal(stored.rounds[0].players.length, 2);
assert.equal(stored.rounds[0].players[0].members.length, 2);
await page.reload();
await page.getByRole("button", { name: /Your round is right here/ }).click();
await page.getByRole("button", { name: "Set Team A to par" }).waitFor();
// A fresh device for every distinctive rules interaction.
const base = stored;
base.rounds = [];
base.players = base.players.slice(0, 3);
base.players[0].name = "Alex";
async function fresh() {
  await page.evaluate(
    (d) => localStorage.setItem("flog.local.v1", JSON.stringify(d)),
    base,
  );
  await page.reload();
  await page
    .getByRole("button", { name: "Start a round", exact: true })
    .click();
}
await fresh();
await page.getByRole("button", { name: /One Club Spin/ }).click();
await page.getByRole("button", { name: "Off to the first tee" }).click();
for (let i = 0; i < 3; i++)
  await page
    .getByRole("button", { name: "Spin club", exact: true })
    .first()
    .click();
let clubData = await page.evaluate(
  () => JSON.parse(localStorage.getItem("flog.local.v1")).rounds[0].clubs,
);
assert.equal(Object.keys(clubData).length, 3);
await page.reload();
await page.getByRole("button", { name: /Your round is right here/ }).click();
assert.deepEqual(
  await page.evaluate(
    () => JSON.parse(localStorage.getItem("flog.local.v1")).rounds[0].clubs,
  ),
  clubData,
);
await fresh();
await page.getByRole("button", { name: /Wayneball Three/ }).click();
await page.getByRole("button", { name: "Off to the first tee" }).click();
await page.getByRole("button", { name: /Go solo/ }).click();
for (const name of ["Alex", "Sam", "Taylor"])
  await page.getByRole("button", { name: `Set ${name} to par` }).click();
await page.getByRole("button", { name: "Standings", exact: true }).click();
await page.getByText("Wayneball pts").first().waitFor();
await fresh();
await page.getByRole("button", { name: /Battle Golf House/ }).click();
await page.getByRole("button", { name: "Off to the first tee" }).click();
for (let i = 0; i < 3; i++) {
  await page
    .getByRole("button", { name: "Spin (1)", exact: true })
    .first()
    .click();
  await page
    .getByRole("button", { name: /Lovely. In the bag.|Active for the round/ })
    .click();
}
await page.getByRole("button", { name: "Start hole 1", exact: true }).click();
await page.getByRole("button", { name: "Set Alex to par" }).click();
await page.getByRole("button", { name: "Increase Sam score" }).click();
await page.getByRole("button", { name: "Increase Taylor score" }).click();
await page.getByRole("button", { name: "Increase Taylor score" }).click();
await page.getByRole("button", { name: "Increase Taylor score" }).click();
await page.getByRole("button", { name: "Next hole", exact: true }).click();
assert.equal(
  await page.getByRole("button", { name: "Spin (1)", exact: true }).count(),
  1,
);
await page
  .getByRole("button", { name: "Spin (1)", exact: true })
  .first()
  .click();
await page
  .getByRole("button", { name: /Lovely. In the bag.|Active for the round/ })
  .click();
stored = await page.evaluate(() =>
  JSON.parse(localStorage.getItem("flog.local.v1")),
);
assert.equal(stored.rounds[0].awards.length, 4);
assert.equal(stored.rounds[0].settled[0], 0);
await page.setViewportSize({ width: 320, height: 740 });
assert.equal(
  await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
  false,
);
await page.screenshot({ path: "artifacts/iphone-battle.png", fullPage: true });
assert.deepEqual(errors, []);
await browser.close();
console.log(
  "PASS: 18-hole finish, shared results, history, player/course edits preserve snapshots, four-player scramble, One Club recovery, Wayneball and Battle loss-spin inventory.",
);
