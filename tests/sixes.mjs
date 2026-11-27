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
  await page.getByRole("button", { name: /Sixes Three players/ }).click();
  const taylor = page
    .locator(".setup-player")
    .filter({ hasText: "Taylor" })
    .getByRole("checkbox");
  await taylor.uncheck();
  assert.equal(
    await page
      .getByRole("button", { name: "Off to the first tee" })
      .isDisabled(),
    true,
  );
  await page
    .getByText("Sixes needs exactly three players.", { exact: true })
    .waitFor();
  await taylor.check();
  await page.getByLabel("Handicap basis").selectOption("scratch");
  await page.setViewportSize({ width: 320, height: 740 });
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
  );
  await page.screenshot({
    path: "artifacts/iphone-sixes-setup.png",
    fullPage: true,
    scale: "css",
  });
  await page.getByRole("button", { name: "Off to the first tee" }).click();
  const rows = page.locator(".player-score");
  const setScore = async (name, value) => {
    await page.getByRole("button", { name: `Set ${name} to par` }).click();
    const button = page.getByRole("button", { name: `Set ${name} to par` });
    let current = Number(await button.locator("strong").innerText());
    while (current !== value) {
      await page
        .getByRole("button", {
          name: `${current < value ? "Increase" : "Decrease"} ${name} score`,
        })
        .click();
      current += current < value ? 1 : -1;
    }
  };
  for (let h = 0; h < 18; h++) {
    const cases = [
        [3, 4, 5],
        [4, 4, 5],
        [4, 5, 5],
        [4, 4, 4],
      ],
      expected = [
        [4, 2, 0],
        [3, 3, 0],
        [4, 1, 1],
        [2, 2, 2],
      ];
    for (let i = 0; i < 3; i++) {
      const name = ["Alex", "Sam", "Taylor"][i];
      if (h < 4) await setScore(name, cases[h][i]);
      else
        await page.getByRole("button", { name: `Set ${name} to par` }).click();
      if (h === 0 && i < 2)
        assert.equal(
          await rows.nth(i).locator(".points-value strong").innerText(),
          "—",
        );
    }
    if (h < 4)
      assert.deepEqual(
        await rows.locator(".points-value strong").allTextContents(),
        expected[h].map(String),
      );
    if (h === 0) {
      await page.screenshot({
        path: "artifacts/iphone-sixes-scoring.png",
        fullPage: true,
        scale: "css",
      });
      await page
        .getByRole("button", { name: "Scorecard", exact: true })
        .click();
      const first = page.locator("tbody tr").first();
      for (const pts of ["4 pts", "2 pts", "0 pts"])
        assert.match(await first.innerText(), new RegExp(pts));
      await page
        .getByRole("button", { name: "Play", exact: true })
        .first()
        .click();
      await page.reload();
      await page
        .getByRole("button", { name: /Your round is right here/ })
        .click();
      assert.deepEqual(
        await rows.locator(".points-value strong").allTextContents(),
        ["4", "2", "0"],
      );
    }
    if (h < 17)
      await page
        .getByRole("button", { name: "Next hole", exact: true })
        .click();
  }
  await page.getByRole("button", { name: "Finish round", exact: true }).click();
  await page.getByRole("button", { name: "Finish & see results" }).click();
  await page.getByText("Alex takes the honours", { exact: true }).waitFor();
  const standings = page.locator(".standings-panel > .leader-row");
  assert.deepEqual(
    await standings
      .locator("b")
      .evaluateAll((nodes) =>
        nodes.map((n) => n.firstChild.textContent.trim()),
      ),
    ["41", "36", "31"],
  );
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
  );
  await page.screenshot({
    path: "artifacts/iphone-sixes-results.png",
    fullPage: true,
    scale: "css",
  });
  await page.getByRole("button", { name: "History", exact: true }).click();
  await page.locator(".history-row").filter({ hasText: "Sixes" }).click();
  await page.getByText("Alex takes the honours", { exact: true }).waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "PASS: Sixes setup validation, all four tie outcomes, incomplete scores, scorecard points, refresh, 18-hole results, saved history and 320px layout.",
  );
} finally {
  await browser.close();
}
