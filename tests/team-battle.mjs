import { chromium, devices } from "@playwright/test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { addTestPlayers } from "./fixtures.mjs";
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
    await page.locator(".game-grid,.regulars,.empty-scorebook").count(),
    0,
  );
  assert.equal(
    await page.getByText("YOUR NEXT TEE TIME", { exact: true }).count(),
    0,
  );
  assert.equal(
    await page
      .getByRole("button", { name: "Start new round", exact: true })
      .count(),
    1,
  );
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("button", { name: "Settings", exact: true })
    .click();
  await page.getByRole("button", { name: "Add", exact: true }).first().click();
  await page.getByLabel("Name", { exact: true }).fill("Morgan");
  await page.getByLabel("Handicap Index", { exact: true }).fill("12");
  await page.getByRole("button", { name: "Save player", exact: true }).click();
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await page
    .getByRole("button", { name: "Start new round", exact: true })
    .click();
  await page.getByRole("button", { name: /Battle Golf Power/ }).click();
  await page.getByLabel("Play as").selectOption("combined");
  await page.getByLabel("Handicap basis").selectOption("scratch");
  await page.getByRole("button", { name: "Off to the first tee" }).click();
  assert.equal(await page.locator(".pre-hole-player").count(), 2);
  assert.equal(
    await page.getByRole("button", { name: "Spin (1)", exact: true }).count(),
    2,
  );
  const reveal = page.getByRole("dialog", { name: "Battle Golf prize reveal" });
  for (const name of ["Team A", "Team B"]) {
    await page
      .locator(".pre-hole-player")
      .filter({ hasText: name })
      .getByRole("button", { name: "Spin (1)", exact: true })
      .click();
    await reveal
      .getByText(`${name} · shared team power-up`, { exact: true })
      .waitFor();
    await reveal
      .getByRole("button", { name: /Lovely. In the bag.|Active for the round/ })
      .click();
  }
  await page.getByRole("button", { name: "Start hole 1", exact: true }).click();
  await page.evaluate((catalogue) => {
    const d = JSON.parse(localStorage.getItem("flog.local.v1")),
      r = d.rounds[0];
    r.awards = r.awards.map((a) => {
      const p = catalogue.find(
        (p) => p.id === (a.player === "team-A" ? "mulligan" : "no-thanks"),
      );
      return { ...a, prize: catalogue.indexOf(p), prizeId: p.id, powerUp: p };
    });
    localStorage.setItem("flog.local.v1", JSON.stringify(d));
  }, catalogue);
  const resume = async () => {
    await page.reload();
    await page.getByRole("button", { name: /Continue round/ }).click();
  };
  await resume();
  const card = (name) =>
    page.locator(".player-score").filter({
      has: page.getByRole("button", {
        name: `${name} power-ups`,
        exact: true,
      }),
    });
  assert.equal(
    await card("Alex").locator(".power-up-badges img").getAttribute("src"),
    await card("Taylor").locator(".power-up-badges img").getAttribute("src"),
  );
  await page
    .getByRole("button", { name: "Taylor power-ups", exact: true })
    .click();
  await page.getByRole("heading", { name: "Team A’s power-ups" }).waitFor();
  await page
    .locator(".inventory-item")
    .filter({ hasText: "Mulligan" })
    .getByRole("button", { name: "Use", exact: true })
    .click();
  const use = page.getByRole("dialog");
  assert.equal(
    await use
      .getByRole("button", { name: "Use power-up", exact: true })
      .isDisabled(),
    true,
  );
  await use.getByLabel("Who is using this power-up?").selectOption("taylor");
  await use.getByRole("button", { name: "Use power-up", exact: true }).click();
  assert.equal(await page.locator(".inventory-item").count(), 0);
  await page.getByRole("button", { name: "Back to scoring" }).click();
  assert.equal(await card("Alex").locator(".power-up-badges img").count(), 0);
  await page.evaluate((catalogue) => {
    const d = JSON.parse(localStorage.getItem("flog.local.v1")),
      r = d.rounds[0],
      p = catalogue.find((p) => p.id === "reverse-mulligan");
    r.awards.push({
      id: "reverse",
      player: "team-A",
      key: "fixture-reverse",
      hole: 0,
      prize: catalogue.indexOf(p),
      prizeId: p.id,
      powerUp: p,
      revealed: true,
      used: false,
      expired: false,
    });
    localStorage.setItem("flog.local.v1", JSON.stringify(d));
  }, catalogue);
  await resume();
  await page
    .getByRole("button", { name: "Alex power-ups", exact: true })
    .click();
  await page
    .locator(".inventory-item")
    .filter({ hasText: "Reverse Mulligan" })
    .getByRole("button", { name: "Use", exact: true })
    .click();
  await use.getByLabel("Who is using this power-up?").selectOption("alex");
  await use.getByLabel("Choose another player").selectOption("sam");
  assert.equal(
    await use
      .getByLabel("Choose another player")
      .locator('option[value="taylor"]')
      .count(),
    0,
  );
  await use.getByRole("checkbox", { name: /Sam uses No thanks/ }).check();
  await use.getByRole("button", { name: "Use power-up", exact: true }).click();
  await page.getByRole("button", { name: "Back to scoring" }).click();
  for (const name of ["Alex", "Taylor"])
    await page.getByRole("button", { name: `Set ${name} to par` }).click();
  await page.getByRole("button", { name: "Increase Sam score" }).click();
  await page.getByRole("button", { name: "Increase Morgan score" }).click();
  await page.getByRole("button", { name: "Increase Morgan score" }).click();
  await page.getByRole("button", { name: "Standings", exact: true }).click();
  const leader = page.locator(".standings-panel .leader-row.leader");
  assert.equal(
    await leader.evaluate((e) => getComputedStyle(e).backgroundColor),
    "rgb(230, 237, 223)",
  );
  await page.getByRole("button", { name: "Back to the round" }).click();
  await page.getByRole("button", { name: "Next hole", exact: true }).click();
  assert.equal(
    await page.getByRole("button", { name: "Spin (1)", exact: true }).count(),
    1,
  );
  await page
    .locator(".pre-hole-player")
    .filter({ hasText: "Team B" })
    .getByRole("button", { name: "Spin (1)", exact: true })
    .click();
  await reveal
    .getByRole("button", { name: /Lovely. In the bag.|Active for the round/ })
    .click();
  await page.setViewportSize({ width: 320, height: 740 });
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
  );
  await page.screenshot({
    path: "artifacts/iphone-team-battle-pre-hole.png",
    fullPage: true,
    animations: "disabled",
    scale: "css",
  });
  await page.getByRole("button", { name: "Start hole 2", exact: true }).click();
  for (const name of ["Alex", "Sam", "Taylor", "Morgan"])
    await page.getByRole("button", { name: `Set ${name} to par` }).click();
  await page.getByRole("button", { name: "Next hole", exact: true }).click();
  assert.equal(await page.getByRole("button", { name: /Spin \(/ }).count(), 0);
  const stored = await page.evaluate(
    () => JSON.parse(localStorage.getItem("flog.local.v1")).rounds[0],
  );
  assert.equal(stored.awards.filter((a) => a.key === "loss-0").length, 1);
  assert.equal(
    stored.awards.find((a) => a.powerUp.id === "mulligan").usedBy,
    "taylor",
  );
  assert.equal(
    stored.awards.find((a) => a.powerUp.id === "no-thanks").used,
    true,
  );
  await page.getByRole("button", { name: "Exit round", exact: true }).click();
  await page
    .getByRole("button", { name: "Exit to front page", exact: true })
    .click();
  assert.equal(
    await page.getByRole("button", { name: /Continue round/ }).count(),
    1,
  );
  assert.equal(
    await page
      .getByRole("button", { name: "Start new round", exact: true })
      .count(),
    1,
  );
  assert.equal(await page.locator(".game-grid,.regulars").count(), 0);
  await page.screenshot({
    path: "artifacts/iphone-simple-home.png",
    fullPage: true,
    scale: "css",
  });
  await page.getByRole("button", { name: /Continue round/ }).click();
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await page
    .getByRole("button", { name: "Start new round", exact: true })
    .click();
  await page.getByRole("button", { name: "Off to the first tee" }).click();
  let rounds = await page.evaluate(
    () => JSON.parse(localStorage.getItem("flog.local.v1")).rounds,
  );
  assert.equal(rounds.length, 2);
  assert.equal(rounds[0].status, "active");
  assert.equal(rounds[1].status, "paused");
  assert.deepEqual(rounds[1].scores, stored.scores);
  await page.getByRole("button", { name: "History", exact: true }).click();
  await page.locator(".history-row").filter({ hasText: "Battle Golf" }).click();
  rounds = await page.evaluate(
    () => JSON.parse(localStorage.getItem("flog.local.v1")).rounds,
  );
  assert.equal(rounds.filter((r) => r.status === "active").length, 1);
  assert.equal(rounds.find((r) => r.status === "active").game, "Battle Golf");
  const base = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("flog.local.v1")),
  );
  for (const mode of ["best-ball", "scramble"]) {
    await page.evaluate((data) => {
      data.rounds = [];
      localStorage.setItem("flog.local.v1", JSON.stringify(data));
    }, base);
    await page.reload();
    await page
      .getByRole("button", { name: "Start new round", exact: true })
      .click();
    await page.getByRole("button", { name: /Battle Golf Power/ }).click();
    await page.getByLabel("Play as").selectOption(mode);
    await page.getByLabel("Handicap basis").selectOption("scratch");
    await page.getByLabel("Bonus spins", { exact: true }).uncheck();
    if (mode === "scramble")
      assert.equal(
        await page
          .getByLabel("Scramble groups")
          .locator('option[value="one"]')
          .count(),
        0,
      );
    await page.getByRole("button", { name: "Off to the first tee" }).click();
    assert.equal(await page.locator(".pre-hole-player").count(), 2);
    await page
      .getByRole("button", { name: "Start hole 1", exact: true })
      .click();
    if (mode === "scramble") {
      assert.equal(await page.locator(".player-score").count(), 2);
      await page.evaluate((catalogue) => {
        const data = JSON.parse(localStorage.getItem("flog.local.v1")),
          p = catalogue.find((p) => p.id === "mulligan");
        data.rounds[0].awards = [
          {
            id: "scramble-power",
            player: "team-A",
            key: "fixture",
            hole: 0,
            prize: catalogue.indexOf(p),
            prizeId: p.id,
            powerUp: p,
            revealed: true,
            used: false,
            expired: false,
          },
        ];
        localStorage.setItem("flog.local.v1", JSON.stringify(data));
      }, catalogue);
      await resume();
      await page
        .getByRole("button", { name: "Team A power-ups", exact: true })
        .click();
      await page
        .locator(".inventory-item")
        .getByRole("button", { name: "Use", exact: true })
        .click();
      await use
        .getByLabel("Who is using this power-up?")
        .selectOption("taylor");
      await use
        .getByRole("button", { name: "Use power-up", exact: true })
        .click();
      await page.getByRole("button", { name: "Back to scoring" }).click();
      await page.getByRole("button", { name: "Set Team A to par" }).click();
      await page.getByRole("button", { name: "Increase Team B score" }).click();
    } else {
      for (const name of ["Alex", "Sam", "Taylor", "Morgan"])
        await page.getByRole("button", { name: `Set ${name} to par` }).click();
      for (let i = 0; i < 2; i++) {
        await page.getByRole("button", { name: "Decrease Alex score" }).click();
        await page
          .getByRole("button", { name: "Increase Taylor score" })
          .click();
      }
      await page.getByRole("button", { name: "Decrease Sam score" }).click();
      await page.getByRole("button", { name: "Decrease Morgan score" }).click();
    }
    await page.getByRole("button", { name: "Next hole", exact: true }).click();
    assert.equal(
      await page.getByRole("button", { name: "Spin (1)", exact: true }).count(),
      1,
    );
    assert.equal(
      await page
        .locator(".pre-hole-player")
        .filter({ hasText: "Team B" })
        .getByRole("button", { name: "Spin (1)", exact: true })
        .count(),
      1,
    );
  }
  assert.deepEqual(errors, []);
  console.log(
    "PASS: simple Home, persistent team-coloured leaders, two team spins, shared inventory, member use, shared defence, losing-team-only spin, ties and refresh.",
  );
} finally {
  await browser.close();
}
