import { chromium, devices } from "@playwright/test";
import assert from "node:assert/strict";
import { readFile, mkdir } from "node:fs/promises";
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
  await page.getByRole("button", { name: "Off to the first tee" }).click();
  await page.evaluate((catalogue) => {
    const data = JSON.parse(localStorage.getItem("flog.local.v1"));
    const r = data.rounds[0];
    r.startedHoles = [0];
    r.awards = [
      ["im-the-caddy", "alex"],
      ["ill-take-that", "alex"],
      ["mulligan", "alex"],
      ["no-thanks", "sam"],
      ["return-to-sender", "sam"],
      ["return-to-sender", "sam"],
    ].map(([id, player], i) => ({
      id: `reflection-${i}`,
      player,
      key: `reflection-${i}`,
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
    await page.getByRole("button", { name: /Continue round/ }).click();
  };
  await resume();
  await page
    .getByRole("button", { name: "Sam power-ups", exact: true })
    .click();
  const inventory = page.locator(".inventory-player");
  const reactionItem = inventory
    .locator(".inventory-item")
    .filter({ hasText: "Return to sender" });
  assert.match(await reactionItem.innerText(), /Rare · One use/);
  assert.match(await reactionItem.innerText(), /×2/);
  assert.equal(
    await reactionItem
      .getByRole("button", { name: "Use", exact: true })
      .count(),
    0,
  );
  await page
    .getByRole("button", { name: "Alex power-ups", exact: true })
    .click();
  const use = async (name) =>
    inventory
      .locator(".inventory-item")
      .filter({ hasText: name })
      .getByRole("button", { name: "Use", exact: true })
      .click();
  await use("I’m the caddy");
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Choose another player").selectOption("sam");
  const block = dialog.getByRole("checkbox", { name: /Sam uses No thanks/ });
  const reflect = dialog.getByRole("checkbox", {
    name: /Sam uses Return to sender/,
  });
  await block.check();
  await reflect.check();
  assert.equal(await block.isChecked(), false);
  await block.check();
  assert.equal(await reflect.isChecked(), false);
  await reflect.check();
  await dialog
    .getByLabel("Club for the original player’s next shot")
    .selectOption("Putter");
  await dialog.getByText("Back to Alex", { exact: true }).waitFor();
  await page.setViewportSize({ width: 320, height: 740 });
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
  );
  await mkdir("artifacts", { recursive: true });
  await page.screenshot({
    path: "artifacts/iphone-return-to-sender.png",
    fullPage: true,
    scale: "css",
  });
  await dialog
    .getByRole("button", { name: "Use power-up", exact: true })
    .click();
  let awards = await page.evaluate(
    () => JSON.parse(localStorage.getItem("flog.local.v1")).rounds[0].awards,
  );
  assert.equal(awards[0].targetPlayer, "alex");
  assert.equal(awards[0].usedBy, "sam");
  assert.equal(awards[0].selectedClub, "Putter");
  assert.equal(awards[0].reflectedBy, "reflection-4");
  assert.equal(awards[3].used, false);
  await resume();
  await page
    .getByRole("button", { name: "Alex power-ups", exact: true })
    .click();
  await use("I’ll take that");
  await dialog.getByLabel("Choose another player").selectOption("sam");
  await dialog
    .getByRole("checkbox", { name: /Sam uses Return to sender/ })
    .check();
  const choices = dialog.getByLabel("Power-up to steal in return");
  assert.deepEqual(
    await choices
      .locator("option")
      .evaluateAll((options) => options.map((o) => o.value)),
    ["", "reflection-2"],
  );
  await choices.selectOption("reflection-2");
  await dialog
    .getByRole("button", { name: "Use power-up", exact: true })
    .click();
  await resume();
  awards = await page.evaluate(
    () => JSON.parse(localStorage.getItem("flog.local.v1")).rounds[0].awards,
  );
  assert.equal(awards[2].player, "sam");
  assert.equal(awards[1].reflectedBy, "reflection-5");
  assert.equal(
    awards.filter((a) => a.prizeId === "return-to-sender" && !a.used).length,
    0,
  );
  await page.getByRole("button", { name: "Activity", exact: true }).click();
  await page
    .getByText("Sam reflected Alex’s I’m the caddy", { exact: true })
    .waitFor();
  await page
    .getByText("Sam reflected Alex’s I’ll take that", { exact: true })
    .waitFor();
  await page
    .getByText("Sam stole Mulligan from Alex", { exact: true })
    .waitFor();
  assert.equal(await page.locator(".activity-reflect").count(), 2);
  assert.deepEqual(errors, []);
  console.log(
    "PASS: Rare reaction-only inventory, duplicate count, exclusive defence choice, reflected club/theft, 320px layout and refresh recovery.",
  );
} finally {
  await browser.close();
}
