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
  assert.equal(
    await page
      .getByRole("checkbox", { name: "Bonus spins", exact: true })
      .count(),
    0,
  );
  await page.getByRole("button", { name: /Battle Golf House/ }).click();
  const bonus = page.getByRole("checkbox", {
    name: "Bonus spins",
    exact: true,
  });
  assert.equal(await bonus.isChecked(), true);
  await bonus.uncheck();
  await page.getByLabel("Handicap basis").selectOption("scratch");
  await page.screenshot({
    path: "artifacts/iphone-bonus-spin-setup.png",
    fullPage: true,
    scale: "css",
  });
  await page.getByRole("button", { name: "Off to the first tee" }).click();
  assert.equal(await page.getByRole("button", { name: /Spin \(/ }).count(), 0);
  await page.getByRole("button", { name: "Start hole 1", exact: true }).click();
  for (const name of ["Alex", "Sam", "Taylor"])
    await page.getByRole("button", { name: `Set ${name} to par` }).click();
  await page.getByRole("button", { name: "Next hole", exact: true }).click();
  assert.equal(await page.getByRole("button", { name: /Spin \(/ }).count(), 0);
  await page.reload();
  await page.getByRole("button", { name: /Your round is right here/ }).click();
  assert.equal(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("flog.local.v1")).rounds[0].bonusSpins,
    ),
    false,
  );
  await page.getByRole("button", { name: "Start hole 2", exact: true }).click();
  await page.getByRole("button", { name: "Set Alex to par" }).click();
  await page.getByRole("button", { name: "Increase Sam score" }).click();
  await page.getByRole("button", { name: "Increase Taylor score" }).click();
  await page.getByRole("button", { name: "Increase Taylor score" }).click();
  await page.getByRole("button", { name: "Next hole", exact: true }).click();
  assert.equal(
    await page.getByRole("button", { name: "Spin (1)", exact: true }).count(),
    1,
  );
  await page
    .locator(".pre-hole-player")
    .filter({ hasText: "Taylor" })
    .getByRole("button", { name: "Spin (1)", exact: true })
    .click();
  await page
    .getByRole("dialog", { name: "Battle Golf prize reveal" })
    .getByRole("button", { name: /Lovely. In the bag.|Active for the round/ })
    .click();
  for (const h of [7, 13]) {
    await page
      .getByRole("button", { name: `Go to hole ${h}`, exact: true })
      .click();
    assert.equal(
      await page.getByRole("button", { name: /Spin \(/ }).count(),
      0,
    );
  }
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await addTestPlayers(page);
  await page
    .getByRole("button", { name: "Start a round", exact: true })
    .click();
  await page.getByRole("button", { name: /Battle Golf House/ }).click();
  assert.equal(await bonus.isChecked(), true);
  await page.getByRole("button", { name: "Off to the first tee" }).click();
  assert.equal(
    await page.getByRole("button", { name: "Spin (1)", exact: true }).count(),
    3,
  );
  assert.deepEqual(errors, []);
  console.log(
    "PASS: bonus spins default on, off at holes 1/7/13, saved setting after refresh, loss spins unaffected.",
  );
} finally {
  await browser.close();
}
