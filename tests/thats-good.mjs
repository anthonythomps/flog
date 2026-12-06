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
    const data = JSON.parse(localStorage.getItem("flog.local.v1")),
      r = data.rounds[0];
    r.startedHoles = [0];
    r.awards = [0, 1].map((i) => ({
      id: `good-${i}`,
      player: "alex",
      key: `good-${i}`,
      hole: 0,
      prize: catalogue.findIndex((p) => p.id === "thats-good"),
      prizeId: "thats-good",
      powerUp: {
        ...catalogue.find((p) => p.id === "thats-good"),
        rule: "On the green, record two putts. Timing needs agreement; demo only.",
      },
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
  const openBag = async () =>
    page.getByRole("button", { name: "Alex power-ups", exact: true }).click();
  const inventory = page.locator(".inventory-player");
  const card = inventory
    .locator(".inventory-item")
    .filter({ hasText: "That’s Good" });
  const use = async () => {
    await card.getByRole("button", { name: "Use", exact: true }).click();
    const dialog = page.getByRole("dialog");
    assert.doesNotMatch(await dialog.innerText(), /demo only|needs agreement/);
    await dialog
      .getByRole("button", { name: "Use power-up", exact: true })
      .click();
  };
  await resume();
  await openBag();
  assert.match(await card.innerText(), /×2/);
  await use();
  assert.equal(await card.count(), 1);
  assert.doesNotMatch(await card.innerText(), /×2|Used/);
  assert.match(
    await inventory.locator(".inventory-capacity").innerText(),
    /1 \/ 6/,
  );
  await resume();
  await openBag();
  assert.equal(await card.count(), 1);
  await use();
  assert.equal(await card.count(), 0);
  assert.match(
    await inventory.locator(".inventory-capacity").innerText(),
    /0 \/ 6/,
  );
  await resume();
  await openBag();
  assert.equal(await inventory.locator(".inventory-item").count(), 0);
  await page.getByRole("button", { name: "Activity", exact: true }).click();
  assert.equal(
    await page
      .getByRole("heading", { name: "Alex used That’s Good", exact: true })
      .count(),
    2,
  );
  await mkdir("artifacts", { recursive: true });
  await page.screenshot({
    path: "artifacts/iphone-thats-good-used.png",
    scale: "css",
  });
  assert.deepEqual(errors, []);
  console.log(
    "PASS: legacy That’s Good cards can be used; one copy is removed at a time, slots are freed, Activity records each use and refresh preserves consumption.",
  );
} finally {
  await browser.close();
}
