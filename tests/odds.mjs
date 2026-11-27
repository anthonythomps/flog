import { chromium, devices } from "@playwright/test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const catalogue = JSON.parse(
  await readFile(
    new URL("../src/data/power-ups.json", import.meta.url),
    "utf8",
  ),
);
const odds = JSON.parse(
  await readFile(
    new URL("../src/data/battle-odds.json", import.meta.url),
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
  const context = await browser.newContext({
    ...devices["iPhone 13"],
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://localhost:5173/", { waitUntil: "networkidle" });
  await page
    .getByRole("button", { name: "Start a round", exact: true })
    .click();
  await page.getByRole("button", { name: /Battle Golf House/ }).click();
  await page.getByLabel("We agree these prototype rules").check();
  await page.getByRole("button", { name: "Off to the first tee" }).click();
  await page.evaluate(
    ({ catalogue, odds }) => {
      const d = JSON.parse(localStorage.getItem("flog.local.v1"));
      d.rounds[0].awards = ["tee-up", "bigger-holes", "mulligan"].map((id) => ({
        id,
        prizeId: id,
        powerUp: catalogue.find((p) => p.id === id),
        prize: catalogue.findIndex((p) => p.id === id),
        player: "anthony",
        key: "fixture-" + id,
        hole: 0,
        used: false,
        expired: false,
        revealed: true,
        draw: { pool: catalogue, tierOdds: odds },
      }));
      localStorage.setItem("flog.local.v1", JSON.stringify(d));
    },
    { catalogue, odds },
  );
  await page.reload();
  await page.getByRole("button", { name: /Your round is right here/ }).click();
  const anthony = page.locator(".inventory-player").first();
  await anthony.getByRole("button", { name: "Spin (1)", exact: true }).click();
  let dialog = page.getByRole("dialog", { name: "Battle Golf prize reveal" });
  await dialog.locator('.prize-wheel[data-spinning="false"]').waitFor();
  const slices = dialog.locator(".wheel-slice");
  assert.equal(await slices.count(), catalogue.length - 2);
  for (const id of ["tee-up", "bigger-holes"])
    assert.equal(
      await dialog.locator(`.wheel-slice[data-prize-id="${id}"]`).count(),
      0,
    );
  assert.equal(
    await dialog.locator('.wheel-slice[data-prize-id="mulligan"]').count(),
    1,
  );
  const shares = await slices.evaluateAll((nodes) =>
    Object.fromEntries(
      ["Basic", "Enhanced", "Legendary"].map((t) => [
        t,
        nodes
          .filter((n) => n.dataset.tier === t)
          .reduce((sum, n) => sum + Number(n.dataset.chance) * 100, 0),
      ]),
    ),
  );
  for (const t of Object.keys(odds))
    assert.ok(Math.abs(shares[t] - odds[t]) < 1e-8);
  await page.screenshot({
    path: "artifacts/iphone-weighted-owned-wheel.png",
    scale: "css",
  });
  await dialog
    .getByRole("button", { name: /Lovely. In the bag.|Active for the round/ })
    .click();
  await page.reload();
  await page.getByRole("button", { name: /Your round is right here/ }).click();
  await page
    .locator(".inventory-player")
    .nth(1)
    .getByRole("button", { name: "Spin (1)", exact: true })
    .click();
  dialog = page.getByRole("dialog", { name: "Battle Golf prize reveal" });
  await dialog.locator('.prize-wheel[data-spinning="false"]').waitFor();
  assert.equal(await dialog.locator(".wheel-slice").count(), catalogue.length);
  assert.equal(
    await dialog.locator('.wheel-slice[data-prize-id="tee-up"]').count(),
    1,
  );
  assert.equal(
    await dialog.locator('.wheel-slice[data-prize-id="bigger-holes"]').count(),
    1,
  );
  await dialog
    .getByRole("button", { name: /Lovely. In the bag.|Active for the round/ })
    .click();
  // Demo owns its own collection and the next preview really removes a won round-long prize.
  await page.evaluate(
    ({ catalogue, odds }) => {
      const d = JSON.parse(localStorage.getItem("flog.local.v1"));
      const p = catalogue.find((p) => p.id === "bigger-holes");
      const a = {
        id: "demo-bigger",
        player: "demo",
        key: "demo",
        prizeId: p.id,
        prize: catalogue.findIndex((x) => x.id === p.id),
        powerUp: p,
        hole: 0,
        used: false,
        expired: false,
        revealed: true,
        draw: { pool: catalogue, tierOdds: odds },
      };
      d.demoAward = a;
      d.demoAwards = [a];
      localStorage.setItem("flog.local.v1", JSON.stringify(d));
    },
    { catalogue, odds },
  );
  await page.reload();
  await page.getByRole("button", { name: /Try the prize reveal/ }).click();
  assert.equal(
    await page.locator(".wheel-slice").count(),
    catalogue.length - 1,
  );
  assert.equal(
    await page.locator('.wheel-slice[data-prize-id="bigger-holes"]').count(),
    0,
  );
  await page.getByRole("button", { name: "Give it a spin" }).click();
  dialog = page.getByRole("dialog", { name: "Battle Golf prize reveal" });
  await dialog.locator('.prize-wheel[data-spinning="false"]').waitFor();
  assert.equal(
    await dialog.locator('.wheel-slice[data-prize-id="bigger-holes"]').count(),
    0,
  );
  await dialog
    .getByRole("button", { name: /Lovely. In the bag.|Active for the round/ })
    .click();
  await page.getByRole("button", { name: "Reset demo", exact: true }).click();
  assert.equal(await page.locator(".wheel-slice").count(), catalogue.length);
  await page.setViewportSize({ width: 320, height: 740 });
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
  );
  assert.deepEqual(errors, []);
  console.log(
    "PASS: tier odds match visible angles, owned round-long prizes disappear per player, consumables remain, demo collection persists and resets.",
  );
} finally {
  await browser.close();
}
