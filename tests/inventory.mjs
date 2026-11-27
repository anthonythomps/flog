import { addTestPlayers } from "./fixtures.mjs";
import { chromium, devices } from "@playwright/test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const catalogue = JSON.parse(
  await readFile(
    new URL("../src/data/power-ups.json", import.meta.url),
    "utf8",
  ),
);
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH ||
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
});
try {
  const ctx = await browser.newContext({
      ...devices["iPhone 13"],
      reducedMotion: "reduce",
    }),
    page = await ctx.newPage(),
    errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://localhost:5173", { waitUntil: "networkidle" });
  await addTestPlayers(page);
  assert.equal(
    await page
      .locator(".topbar")
      .getByRole("button", { name: "Settings", exact: true })
      .count(),
    0,
  );
  assert.equal(
    await page
      .getByRole("navigation", { name: "Main navigation" })
      .getByRole("button", { name: "Settings", exact: true })
      .count(),
    1,
  );
  await page
    .getByRole("button", { name: "Start a round", exact: true })
    .click();
  await page.getByRole("button", { name: /Battle Golf House/ }).click();
  await page.getByRole("button", { name: "Off to the first tee" }).click();
  await page.evaluate((catalogue) => {
    const data = JSON.parse(localStorage.getItem("flog.local.v1")),
      r = data.rounds[0];
    r.startedHoles = [0];
    r.players.forEach((p) => (p.ph = 0));
    r.awards = [
      "mulligan",
      "mulligan",
      "one-man-scramble",
      "one-man-scramble",
      "chuck-it",
      "pick-2",
    ].map((id, i) => ({
      id: `bag-${i}`,
      player: "alex",
      key: `fixture-${i}`,
      hole: 0,
      prize: catalogue.findIndex((p) => p.id === id),
      prizeId: id,
      powerUp: catalogue.find((p) => p.id === id),
      used: false,
      expired: i === 2,
      revealed: true,
    }));
    for (const player of ["sam", "taylor"])
      r.awards.push({
        id: player,
        key: "scheduled-0",
        player,
        hole: 0,
        prize: 0,
        prizeId: "mulligan",
        powerUp: catalogue[0],
        used: false,
        expired: false,
        revealed: true,
      });
    localStorage.setItem("flog.local.v1", JSON.stringify(data));
  }, catalogue);
  const resume = async () => {
    await page.reload();
    await page
      .getByRole("button", { name: /Your round is right here/ })
      .click();
  };
  await resume();
  assert.equal(
    await page
      .locator(".player-score")
      .first()
      .locator(".power-up-badges .power-count")
      .count(),
    2,
  );
  assert.equal(
    await page
      .locator(".player-score")
      .first()
      .locator(".power-up-badges > span")
      .count(),
    4,
  );
  await page
    .getByRole("button", { name: "Alex power-ups", exact: true })
    .click();
  const inv = page.locator(".inventory-player");
  const scramble = inv
    .locator(".inventory-item")
    .filter({ hasText: "1 Man Scramble" });
  assert.match(await scramble.innerText(), /×2/);
  assert.equal(
    await scramble
      .getByRole("button", { name: "Use", exact: true })
      .isEnabled(),
    true,
  );
  await page.setViewportSize({ width: 320, height: 740 });
  await page.screenshot({
    path: "artifacts/iphone-duplicate-powers.png",
    fullPage: true,
    scale: "css",
  });
  await page.getByRole("button", { name: "Back to scoring" }).click();
  await page.getByRole("button", { name: "Go to hole 2", exact: true }).click();
  const alex = page.locator(".pre-hole-player").first();
  assert.equal(
    await alex
      .getByRole("button", { name: "Spin (1)", exact: true })
      .isEnabled(),
    true,
  );
  await alex.getByRole("button", { name: "Spin (1)", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Battle Golf prize reveal" });
  await dialog
    .getByRole("button", { name: "Choose what to keep", exact: true })
    .click();
  await page.screenshot({
    path: "artifacts/iphone-full-bag-choice.png",
    scale: "css",
  });
  await resume();
  await page.getByRole("button", { name: /Reveal Alex’s saved prize/ }).click();
  await dialog
    .getByRole("button", { name: "Choose what to keep", exact: true })
    .click();
  await dialog
    .getByRole("button", { name: "Replace Mulligan (one of 2)", exact: true })
    .click();
  let saved = await page.evaluate(
    () => JSON.parse(localStorage.getItem("flog.local.v1")).rounds[0],
  );
  assert.equal(saved.awards.find((a) => a.id === "bag-0").discarded, true);
  assert.equal(
    saved.awards.filter(
      (a) => a.player === "alex" && !a.used && !a.discarded && !a.pendingChoice,
    ).length,
    6,
  );
  assert.equal(saved.awards.find((a) => a.id === "bag-2").expired, false);
  await page.getByRole("button", { name: "Start hole 2", exact: true }).click();
  // Restore a due spin at a scheduled hole, then discard the new result.
  await page.getByRole("button", { name: "Go to hole 7", exact: true }).click();
  await page
    .locator(".pre-hole-player")
    .first()
    .getByRole("button", { name: "Spin (1)", exact: true })
    .click();
  await dialog
    .getByRole("button", { name: "Choose what to keep", exact: true })
    .click();
  await dialog
    .getByRole("button", { name: "Throw away new power-up", exact: true })
    .click();
  saved = await page.evaluate(
    () => JSON.parse(localStorage.getItem("flog.local.v1")).rounds[0],
  );
  assert.equal(saved.awards.at(-1).discarded, true);
  assert.equal(
    saved.awards.filter(
      (a) => a.player === "alex" && !a.used && !a.discarded && !a.pendingChoice,
    ).length,
    6,
  );
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
  );
  await page
    .getByRole("button", { name: "Go to hole 13", exact: true })
    .click();
  await page.getByLabel("Use Pick 2 · keep both spins").check();
  await page
    .locator(".pre-hole-player")
    .first()
    .getByRole("button", { name: "Spin (1)", exact: true })
    .click();
  await dialog
    .getByRole("button", { name: /Lovely. In the bag.|Active for the round/ })
    .click();
  await dialog
    .getByRole("button", { name: "Choose what to keep", exact: true })
    .click();
  await dialog
    .getByRole("button", { name: "Throw away new power-up", exact: true })
    .click();
  saved = await page.evaluate(
    () => JSON.parse(localStorage.getItem("flog.local.v1")).rounds[0],
  );
  assert.equal(
    saved.awards.filter(
      (a) => a.player === "alex" && !a.used && !a.discarded && !a.pendingChoice,
    ).length,
    6,
  );
  assert.deepEqual(errors, []);
  console.log(
    "PASS: six-item bag, grouped duplicate counts, restored expired cards, spin at capacity, replace/discard choices and refresh recovery, bottom-only Settings.",
  );
} finally {
  await browser.close();
}
