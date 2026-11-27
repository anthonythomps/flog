import { chromium, devices } from "@playwright/test";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { addTestPlayers } from "./fixtures.mjs";
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH ||
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
});
try {
  const page = await browser.newPage({
    ...devices["iPhone 13"],
    reducedMotion: "reduce",
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://localhost:5173", { waitUntil: "networkidle" });
  await addTestPlayers(page);
  await page
    .getByRole("button", { name: "Start new round", exact: true })
    .click();
  await page.getByRole("button", { name: /Battle Golf Power/ }).click();
  await page.getByLabel("Handicap basis").selectOption("scratch");
  await page.getByRole("button", { name: "Off to the first tee" }).click();
  const activity = async () =>
    page.getByRole("button", { name: "Activity", exact: true }).click();
  const play = async () =>
    page
      .locator(".round-tabs")
      .getByRole("button", { name: "Play", exact: true })
      .click();
  const data = async () =>
    page.evaluate(() => JSON.parse(localStorage.getItem("flog.local.v1")));
  await activity();
  await page
    .getByRole("heading", { name: "Round activity", exact: true })
    .waitFor();
  assert.equal(await page.locator(".activity-moment").count(), 1);
  await play();
  const collect = async () => {
    const reveal = page.getByRole("dialog", {
      name: "Battle Golf prize reveal",
    });
    await reveal
      .getByRole("button", {
        name: /Lovely\. In the bag\.|Active for the round/,
      })
      .click();
  };
  for (let i = 0; i < 3; i++) {
    await page
      .locator(".pre-hole-player")
      .nth(i)
      .getByRole("button", { name: "Spin (1)", exact: true })
      .click();
    const r = (await data()).rounds[0];
    const last = r.activity.at(-1);
    assert.equal(last.kind, "spin");
    assert.equal(last.powerUp, undefined);
    await collect();
  }
  await page.getByRole("button", { name: "Start hole 1", exact: true }).click();
  for (const name of ["Alex", "Sam", "Taylor"])
    await page.getByRole("button", { name: `Set ${name} to par` }).click();
  await page.getByRole("button", { name: /Increase Sam/ }).click();
  await page.getByRole("button", { name: "Next hole", exact: true }).click();
  await activity();
  await page
    .getByText("Sam earned a loss spin before the next hole.", { exact: true })
    .waitFor();
  await play();
  await page
    .locator(".pre-hole-player")
    .filter({ hasText: "Sam" })
    .getByRole("button", { name: "Spin (1)", exact: true })
    .click();
  await collect();
  await activity();
  const allCount = await page.locator(".activity-moment").count();
  await page.getByLabel("Show activity").selectOption("0");
  assert.ok((await page.locator(".activity-moment").count()) < allCount);
  assert.equal(
    await page.locator(".activity-meta").filter({ hasText: "Hole 2" }).count(),
    0,
  );
  await page.getByLabel("Show activity").selectOption("all");
  await mkdir("artifacts", { recursive: true });
  await page.screenshot({
    path: "artifacts/iphone-battle-activity.png",
    fullPage: true,
    scale: "css",
    animations: "disabled",
  });
  await page.setViewportSize({ width: 320, height: 740 });
  await page.reload();
  await page.getByRole("button", { name: /Continue round/ }).click();
  await activity();
  assert.equal(await page.locator(".topbar").count(), 1);
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
  );
  await page.screenshot({
    path: "artifacts/iphone-battle-activity-320.png",
    fullPage: false,
    scale: "css",
    animations: "disabled",
  });
  await page.locator(".activity-moment").last().scrollIntoViewIfNeeded();
  assert.ok(await page.locator(".activity-moment").last().isVisible());
  await page.screenshot({
    path: "artifacts/iphone-battle-activity-bottom-320.png",
    scale: "css",
    animations: "disabled",
  });
  const before = (await data()).rounds[0].activity;
  await page.getByRole("button", { name: "Exit round", exact: true }).click();
  await page
    .getByRole("button", { name: "Exit to front page", exact: true })
    .click();
  await page.reload();
  await page.getByRole("button", { name: /Continue round/ }).click();
  await activity();
  assert.deepEqual((await data()).rounds[0].activity, before);
  assert.equal(await page.locator(".activity-moment").count(), allCount);
  // Complete the remaining scores as a fixture, then finish through the real UI.
  await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem("flog.local.v1")),
      r = data.rounds[0];
    r.hole = 17;
    r.startedHoles = Array.from({ length: 18 }, (_, h) => h);
    r.players.forEach((p) => {
      r.scores[p.id] = r.tee.holes.map((h) => h.par);
    });
    localStorage.setItem("flog.local.v1", JSON.stringify(data));
  });
  await page.reload();
  await page.getByRole("button", { name: /Continue round/ }).click();
  await page.getByRole("button", { name: "Finish round", exact: true }).click();
  await page
    .getByRole("button", { name: "Finish & see results", exact: true })
    .click();
  await activity();
  await page
    .getByRole("heading", { name: "Round finished", exact: true })
    .waitFor();
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("button", { name: "History", exact: true })
    .click();
  await page.locator(".history-row").first().click();
  await activity();
  await page
    .getByRole("heading", { name: "Round finished", exact: true })
    .waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "PASS: real spins/reveals, loss-spin reason, hole filter, 320px layout, saved pause/refresh, final results and History activity.",
  );
} finally {
  await browser.close();
}
