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
  await page
    .getByRole("button", { name: "Start a round", exact: true })
    .click();
  await page.getByRole("button", { name: /Battle Golf House/ }).click();
  await page.getByRole("button", { name: "Off to the first tee" }).click();
  await page.evaluate((catalogue) => {
    const data = JSON.parse(localStorage.getItem("flog.local.v1")),
      r = data.rounds[0];
    r.startedHoles = [0];
    r.awards = [
      ["ill-take-that", "alex"],
      ["ill-take-that", "alex"],
      ["you-decide", "alex"],
      ["pick-2", "alex"],
      ["chuck-it", "alex"],
      ["im-the-caddy", "alex"],
      ["mulligan", "sam"],
      ["no-thanks", "sam"],
    ].map(([id, player], i) => ({
      id: `fixture-${i}`,
      player,
      key: i === 6 ? "scheduled-0" : `fixture-${i}`,
      hole: 0,
      prize: catalogue.findIndex((p) => p.id === id),
      prizeId: id,
      powerUp: catalogue.find((p) => p.id === id),
      revealed: true,
      used: false,
      expired: false,
    }));
    localStorage.setItem("flog.local.v1", JSON.stringify(data));
  }, catalogue);
  const resume = async () => {
    await page.reload();
    await page
      .getByRole("button", { name: /Your round is right here/ })
      .click();
  };
  await resume();
  await page
    .getByRole("button", { name: "Alex power-ups", exact: true })
    .click();
  const inv = page.locator(".inventory-player");
  const use = async (name) =>
    inv
      .locator(".inventory-item")
      .filter({ hasText: name })
      .getByRole("button", { name: "Use", exact: true })
      .first()
      .click();
  const dialog = page.getByRole("dialog");
  await use("I’ll take that");
  await dialog.getByLabel("Choose another player").selectOption("sam");
  await dialog.getByLabel("Power-up to steal").selectOption("fixture-6");
  await dialog.getByRole("checkbox", { name: /Sam uses No thanks/ }).check();
  await dialog
    .getByRole("button", { name: "Use power-up", exact: true })
    .click();
  const blocked = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("flog.local.v1")).rounds[0].awards.find(
      (a) => a.id === "fixture-0",
    ),
  );
  assert.equal(blocked.blockedBy, "fixture-7");
  const thefts = inv
    .locator(".inventory-item")
    .filter({ hasText: "I’ll take that" });
  assert.equal(await thefts.count(), 1);
  assert.doesNotMatch(await thefts.innerText(), /×2/);
  await use("I’ll take that");
  await dialog.getByLabel("Choose another player").selectOption("sam");
  await dialog.getByLabel("Power-up to steal").selectOption("fixture-6");
  await dialog
    .getByRole("button", { name: "Use power-up", exact: true })
    .click();
  await inv.getByText("Stolen from Sam", { exact: true }).waitFor();
  assert.equal(
    await inv
      .locator(".inventory-item")
      .filter({ hasText: "I’ll take that" })
      .count(),
    0,
  );
  await use("I’m the caddy");
  await dialog.getByLabel("Choose another player").selectOption("sam");
  await dialog.getByLabel("Club for their next shot").selectOption("Putter");
  await dialog
    .getByRole("button", { name: "Use power-up", exact: true })
    .click();
  assert.equal(
    await inv
      .locator(".inventory-item")
      .filter({ hasText: "I’m the caddy" })
      .count(),
    0,
  );
  await page
    .getByRole("button", { name: "Sam power-ups", exact: true })
    .click();
  await inv.getByText(/No power-ups in your bag/).waitFor();
  assert.equal(await inv.locator(".inventory-item").count(), 0);
  await page
    .getByRole("button", { name: "Alex power-ups", exact: true })
    .click();
  await use("You decide");
  await dialog.getByLabel("Choose your power-up").selectOption("bigger-holes");
  await page.setViewportSize({ width: 320, height: 740 });
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
  );
  await page.screenshot({
    path: "artifacts/iphone-you-decide.png",
    scale: "css",
  });
  await dialog
    .getByRole("button", { name: "Use power-up", exact: true })
    .click();
  const bigger = inv
    .locator(".inventory-item")
    .filter({ hasText: "Bigger Holes" });
  assert.match(await bigger.innerText(), /Active for round/);
  await use("Chuck it");
  await dialog
    .getByRole("button", { name: "Use power-up", exact: true })
    .click();
  assert.equal(
    await inv
      .locator(".inventory-item")
      .filter({ hasText: "Pick 2" })
      .getByRole("button", { name: "Use", exact: true })
      .count(),
    0,
  );
  await page.screenshot({
    path: "artifacts/iphone-new-powers.png",
    fullPage: true,
    scale: "css",
  });
  await resume();
  await page
    .getByRole("button", { name: "Alex power-ups", exact: true })
    .click();
  await inv.getByText("Stolen from Sam", { exact: true }).waitFor();
  await page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem("flog.local.v1"));
    data.rounds[0].hole = 1;
    localStorage.setItem("flog.local.v1", JSON.stringify(data));
  });
  await resume();
  await page.getByLabel("Use Pick 2 · keep both spins").check();
  await page
    .locator(".pre-hole-player")
    .first()
    .getByRole("button", { name: "Spin (1)", exact: true })
    .click();
  let saved = await page.evaluate(
    () => JSON.parse(localStorage.getItem("flog.local.v1")).rounds[0],
  );
  const gained = saved.awards.filter(
    (a) =>
      (a.key === "scheduled-0" && (a.earnedBy ?? a.player) === "alex") ||
      a.key === "bonus-fixture-3",
  );
  assert.equal(gained.length, 2);
  assert.equal(saved.awards.find((a) => a.id === "fixture-3").used, true);
  // Refresh with both prizes saved; neither draw should be regenerated.
  await resume();
  await page
    .getByRole("button", { name: /Reveal Alex’s saved prize/ })
    .first()
    .click();
  for (let i = 0; i < 2; i++)
    await page
      .getByRole("dialog", { name: "Battle Golf prize reveal" })
      .getByRole("button", { name: /Lovely. In the bag.|Active for the round/ })
      .click();
  saved = await page.evaluate(
    () => JSON.parse(localStorage.getItem("flog.local.v1")).rounds[0],
  );
  for (const a of gained)
    assert.equal(saved.awards.find((x) => x.id === a.id).revealed, true);
  assert.equal(saved.awards.length, 11);
  assert.equal(
    saved.awards.filter(
      (a) => (a.earnedBy ?? a.player) === "sam" && a.key === "scheduled-0",
    ).length,
    1,
  );
  assert.deepEqual(errors, []);
  console.log(
    "PASS: theft, No thanks defence, manual prize choice, caddy club, Chuck it, pre-spin Pick 2, two saved reveals, recovery and 320px layout.",
  );
} finally {
  await browser.close();
}
