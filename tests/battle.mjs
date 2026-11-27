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
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://localhost:5173/", { waitUntil: "networkidle" });
  await addTestPlayers(page);
  await page
    .getByRole("button", { name: "Start a round", exact: true })
    .click();
  await page.getByRole("button", { name: /Battle Golf House/ }).click();
  await page.getByRole("button", { name: "Off to the first tee" }).click();
  await page.evaluate((catalogue) => {
    const data = JSON.parse(localStorage.getItem("flog.local.v1"));
    const r = data.rounds[0];
    r.startedHoles = [0];
    r.awards = [
      "reverse-mulligan",
      "bigger-holes",
      "pick-me",
      "thats-my-ball",
      "swapsies",
    ].map((id) => ({
      id,
      player: "alex",
      key: "fixture-" + id,
      prize: catalogue.findIndex((p) => p.id === id),
      prizeId: id,
      powerUp: catalogue.find((p) => p.id === id),
      hole: 0,
      used: false,
      expired: false,
      revealed: true,
    }));
    localStorage.setItem("flog.local.v1", JSON.stringify(data));
  }, catalogue);
  await page.reload();
  await page.getByRole("button", { name: /Your round is right here/ }).click();
  await page
    .getByRole("button", { name: "Alex power-ups", exact: true })
    .click();
  const inventory = page.locator(".inventory-player").first();
  const bigger = inventory
    .locator(".inventory-item")
    .filter({ hasText: "Bigger Holes" });
  assert.match(await bigger.innerText(), /Active for round/);
  assert.match(await bigger.innerText(), /putter length/);
  assert.equal(
    await bigger.getByRole("button", { name: "Use", exact: true }).count(),
    0,
  );
  for (const [id, name, target] of [
    ["reverse-mulligan", "Reverse Mulligan", "sam"],
    ["pick-me", "Pick me!", "taylor"],
    ["thats-my-ball", "That’s My Ball", "alex"],
    ["swapsies", "Swapsies", "sam"],
  ]) {
    await inventory
      .locator(".inventory-item")
      .filter({ hasText: name })
      .getByRole("button", { name: "Use", exact: true })
      .click();
    const dialog = page.getByRole("dialog");
    const confirm = dialog.getByRole("button", {
      name: "Use power-up",
      exact: true,
    });
    assert.equal(await confirm.isDisabled(), true);
    const selector = dialog.getByRole("combobox");
    assert.equal(
      await selector.locator('option[value="alex"]').count(),
      id === "thats-my-ball" ? 1 : 0,
    );
    await selector.selectOption(target);
    if (id === "reverse-mulligan")
      await page.screenshot({
        path: "artifacts/iphone-reverse-mulligan.png",
        scale: "css",
      });
    await confirm.click();
    const a = await page.evaluate(
      (id) =>
        JSON.parse(localStorage.getItem("flog.local.v1")).rounds[0].awards.find(
          (a) => a.id === id,
        ),
      id,
    );
    assert.equal(a.used, true);
    assert.equal(a.targetPlayer, target);
    assert.equal(a.usedOnHole, 0);
  }
  await page.reload();
  await page.getByRole("button", { name: /Your round is right here/ }).click();
  await page
    .getByRole("button", { name: "Alex power-ups", exact: true })
    .click();
  assert.equal(await inventory.locator(".inventory-item").count(), 1);
  assert.equal(
    await inventory
      .locator(".inventory-item")
      .filter({ hasText: "Bigger Holes" })
      .count(),
    1,
  );
  for (const name of [
    "Reverse Mulligan",
    "Pick me!",
    "That’s My Ball",
    "Swapsies",
  ])
    assert.equal(
      await inventory
        .locator(".inventory-item")
        .filter({ hasText: name })
        .count(),
      0,
    );
  const data = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("flog.local.v1")),
  );
  assert.equal(data.rounds[0].awards.filter((a) => a.used).length, 4);
  assert.ok(
    Object.values(data.rounds[0].scores).every((scores) =>
      scores.every((s) => s === null),
    ),
  );
  await page.setViewportSize({ width: 320, height: 740 });
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
  );
  await page.screenshot({
    path: "artifacts/iphone-battle-new-inventory.png",
    fullPage: true,
    scale: "css",
  });
  assert.deepEqual(errors, []);
  console.log(
    "PASS: Bigger Holes auto-activation, Reverse Mulligan/Pick me!/That’s My Ball eligible target selection, one-use tracking, saved rules and refresh recovery.",
  );
} finally {
  await browser.close();
}
