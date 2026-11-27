import { addTestPlayers } from "./fixtures.mjs";
import { chromium, devices } from "@playwright/test";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH ||
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
});
try {
  const context = await browser.newContext({
    ...devices["iPhone 13"],
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://localhost:5173/", { waitUntil: "networkidle" });
  await addTestPlayers(page);
  await page
    .getByRole("button", { name: "Start a round", exact: true })
    .click();
  assert.equal(await page.getByLabel("Handicap basis").inputValue(), "rated");
  for (const name of ["Alex", "Sam", "Taylor"]) {
    const selector = page.getByLabel(`${name} tees`, { exact: true });
    assert.equal(await selector.inputValue(), "yellow");
    assert.deepEqual(await selector.locator("option").allTextContents(), [
      "Yellow",
      "White",
      "Red",
    ]);
  }
  assert.equal(
    await page.getByLabel("Default tees", { exact: true }).count(),
    0,
  );
  await page.getByLabel("Sam tees", { exact: true }).selectOption("white");
  await page.getByLabel("Taylor tees", { exact: true }).selectOption("red");
  await page.screenshot({
    path: "artifacts/iphone-individual-tees-setup.png",
    fullPage: true,
    scale: "css",
  });
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
  );
  await page.getByRole("button", { name: "Off to the first tee" }).click();
  let store = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("flog.local.v1")),
  );
  assert.deepEqual(
    store.rounds[0].players.map((p) => [p.name, p.tee.id, p.ph]),
    [
      ["Alex", "yellow", 10],
      ["Sam", "white", 5],
      ["Taylor", "red", 15],
    ],
  );
  for (const name of ["Alex", "Sam", "Taylor"])
    await page.getByRole("button", { name: `Set ${name} to par` }).click();
  const rows = page.locator(".player-score");
  for (const [index, yards, points] of [
    [0, 325, 3],
    [1, 329, 2],
    [2, 317, 3],
  ]) {
    assert.match(
      await page.locator(".hole-tee").nth(index).innerText(),
      new RegExp(`${yards} yds`),
    );
    assert.equal(
      await rows.nth(index).locator(".points-value strong").innerText(),
      String(points),
    );
  }
  await page.screenshot({
    path: "artifacts/iphone-individual-tees-scoring.png",
    fullPage: true,
    scale: "css",
  });
  await page.getByRole("button", { name: "Scorecard", exact: true }).click();
  const samColumn = page.getByRole("columnheader", { name: "Sam White" });
  await samColumn.waitFor();
  assert.equal(
    await page.getByRole("columnheader", { name: "Taylor Red" }).count(),
    1,
  );
  await page.screenshot({
    path: "artifacts/iphone-individual-tees-card.png",
    fullPage: true,
    scale: "css",
  });
  await page.reload();
  await page.getByRole("button", { name: /Your round is right here/ }).click();
  assert.match(
    await page.locator(".hole-tee").nth(1).innerText(),
    /White[\s\S]*329 yds/,
  );
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("button", { name: "Settings", exact: true })
    .click();
  await page.getByRole("button", { name: "Edit", exact: true }).last().click();
  await page.getByRole("button", { name: "White", exact: true }).click();
  assert.equal(
    await page.getByLabel("Course rating", { exact: true }).inputValue(),
    "63.2",
  );
  assert.equal(
    await page.getByLabel("Slope", { exact: true }).inputValue(),
    "106",
  );
  assert.equal(
    await page
      .getByRole("checkbox", { name: /I verified these ratings/ })
      .isChecked(),
    true,
  );
  await page.getByLabel("Hole 1 yards", { exact: true }).fill("333");
  await page.getByRole("button", { name: "Save course" }).click();
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await page.getByRole("button", { name: /Your round is right here/ }).click();
  assert.match(await page.locator(".hole-tee").nth(1).innerText(), /329 yds/);
  await page.setViewportSize({ width: 320, height: 740 });
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
  );
  // Older on-device course data upgrades once; old rounds keep shared tees and ratings.
  store = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("flog.local.v1")),
  );
  delete store.appliedUpdates;
  store.courses[0].tees = store.courses[0].tees
    .filter((t) => t.id !== "red")
    .map((t) => ({ ...t, rating: null, slope: null, verified: false }));
  const legacy = structuredClone(store.rounds[0]);
  legacy.id = "legacy";
  legacy.players.forEach((p) => {
    delete p.tee;
    delete p.parAdjustment;
  });
  legacy.tee.rating = null;
  legacy.tee.slope = null;
  legacy.tee.verified = false;
  store.rounds = [legacy];
  await page.evaluate(
    (s) => localStorage.setItem("flog.local.v1", JSON.stringify(s)),
    store,
  );
  await page.reload();
  await page
    .getByRole("button", { name: "Start a round", exact: true })
    .click();
  await page.getByRole("button", { name: "Resume round", exact: true }).click();
  await page.getByRole("button", { name: "Exit round", exact: true }).click();
  await page
    .getByRole("button", { name: "Exit to front page", exact: true })
    .click();
  store = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("flog.local.v1")),
  );
  assert.deepEqual(
    store.courses[0].tees.map((t) => [t.id, t.rating, t.slope, t.verified]),
    [
      ["yellow", 62.3, 104, true],
      ["white", 63.2, 106, true],
      ["red", 64.1, 109, true],
    ],
  );
  assert.equal(store.rounds[0].tee.rating, null);
  assert.equal(store.rounds[0].players[0].tee, undefined);
  const unrated = await context.newPage();
  await unrated.goto("http://localhost:5173/", { waitUntil: "networkidle" });
  const fixture = structuredClone(store);
  fixture.rounds = [];
  fixture.courses[0].tees.find((t) => t.id === "white").verified = false;
  await unrated.evaluate(
    (d) => localStorage.setItem("flog.local.v1", JSON.stringify(d)),
    fixture,
  );
  await unrated.reload();
  await unrated
    .getByRole("button", { name: "Start a round", exact: true })
    .click();
  await unrated.getByLabel("Sam tees", { exact: true }).selectOption("white");
  assert.equal(
    await unrated
      .getByRole("button", { name: "Off to the first tee" })
      .isDisabled(),
    true,
  );
  assert.equal(
    await unrated.getByLabel("Handicap basis").inputValue(),
    "rated",
  );
  await unrated.getByLabel("Handicap basis").selectOption("scratch");
  assert.equal(
    await unrated
      .getByRole("button", { name: "Off to the first tee" })
      .isEnabled(),
    true,
  );
  await unrated.close();
  assert.deepEqual(errors, []);
  console.log(
    "PASS: individual tees, tee-specific calculated handicaps/points/yardage, saved snapshots, 320px layout, verified ratings and legacy device migration.",
  );
} finally {
  await browser.close();
}
