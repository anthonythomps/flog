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
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const resume = async () => {
    await page.reload();
    await page
      .getByRole("button", { name: /Your round is right here/ })
      .click();
  };
  await page.goto("http://localhost:5173", { waitUntil: "networkidle" });
  await page
    .getByRole("button", { name: "Start a round", exact: true })
    .click();
  assert.equal(await page.getByText("How handicaps work").count(), 0);
  await page.getByLabel("Format allowance").selectOption("100");
  await page.getByRole("button", { name: /Wayneball Three/ }).click();
  await page.getByLabel("Handicap basis").selectOption("scratch");
  await page.getByRole("button", { name: "Off to the first tee" }).click();
  await page.getByRole("button", { name: /Go solo/ }).click();
  await page.getByRole("button", { name: "Set Anthony to par" }).click();
  const row = page.locator(".player-score").first();
  assert.equal(await row.locator(".points-value strong").innerText(), "4");
  assert.match(await row.locator(".points-value").innerText(), /×2 solo/);
  assert.equal(await page.locator(".tee-meta").count(), 0);
  await page.getByRole("button", { name: "Increase Anthony score" }).click();
  assert.equal(await row.locator(".points-value strong").innerText(), "2");
  await page.screenshot({
    path: "artifacts/iphone-wayne-live.png",
    fullPage: true,
  });
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page
    .getByRole("button", { name: "Start a round", exact: true })
    .click();
  await page.getByRole("button", { name: /Battle Golf House/ }).click();
  await page.getByRole("button", { name: "Off to the first tee" }).click();
  assert.equal(await page.locator(".score-entry").count(), 0);
  assert.equal(
    await page
      .getByRole("button", { name: "Start hole 1", exact: true })
      .isDisabled(),
    true,
  );
  await page
    .getByRole("button", { name: "Spin (1)", exact: true })
    .first()
    .click();
  const stored = await page.evaluate(
    () => JSON.parse(localStorage.getItem("flog.local.v1")).rounds[0].awards[0],
  );
  await resume();
  await page
    .getByRole("button", { name: /Reveal Anthony’s saved prize/ })
    .click();
  const dialog = page.getByRole("dialog", { name: "Battle Golf prize reveal" });
  await dialog
    .getByRole("button", { name: /Lovely. In the bag.|Active for the round/ })
    .click();
  for (let i = 0; i < 2; i++) {
    await page
      .getByRole("button", { name: "Spin (1)", exact: true })
      .first()
      .click();
    await dialog
      .getByRole("button", { name: /Lovely. In the bag.|Active for the round/ })
      .click();
  }
  await page.screenshot({
    path: "artifacts/iphone-battle-pre-hole.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Start hole 1", exact: true }).click();
  await resume();
  assert.equal(await page.locator(".score-entry").count(), 1);
  assert.equal(
    await page.getByText("As it stands", { exact: true }).count(),
    0,
  );
  await page
    .getByRole("button", { name: "Anthony power-ups", exact: true })
    .click();
  await page.locator(".inventory-face").waitFor();
  assert.equal(await page.locator(".inventory-item").count(), 1);
  await page.setViewportSize({ width: 320, height: 740 });
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
  );
  await page.screenshot({
    path: "artifacts/iphone-battle-flipped.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Back to scoring" }).click();
  for (const name of ["Anthony", "Nick", "Rich"])
    await page.getByRole("button", { name: `Set ${name} to par` }).click();
  await page
    .getByRole("button", { name: "Lock hole & award loss spins" })
    .click();
  await page.getByRole("button", { name: "Next hole", exact: true }).click();
  assert.equal(await page.locator(".score-entry").count(), 0);
  const saved = await page.evaluate(
    () => JSON.parse(localStorage.getItem("flog.local.v1")).rounds[0],
  );
  assert.equal(saved.awards[0].id, stored.id);
  assert.equal(saved.awards[0].prizeId, stored.prizeId);
  assert.deepEqual(errors, []);
  console.log(
    "PASS: setup cleanup, 100% allowance, live solo points, saved pre-hole spins, player inventory and 320px layout.",
  );
} finally {
  await browser.close();
}
