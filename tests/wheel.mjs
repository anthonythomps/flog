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
  const context = await browser.newContext({
    ...devices["iPhone 13"],
    reducedMotion: "no-preference",
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://localhost:5173/", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /Try the prize reveal/ }).click();
  assert.equal(await page.locator(".wheel-slice").count(), catalogue.length);
  assert.equal(await page.locator(".reel,.slot-machine").count(), 0);
  for (const p of catalogue) {
    const slice = page.locator(`.wheel-slice[data-prize-id="${p.id}"]`);
    assert.equal(await slice.locator("image").count(), 1);
    assert.equal(
      (await slice.locator("tspan").allTextContents()).join(" "),
      p.name,
    );
    const response = await page.request.get("http://localhost:5173/" + p.image);
    assert.equal(response.status(), 200);
  }
  await page.screenshot({
    path: "artifacts/iphone-wheel-demo.png",
    fullPage: true,
    scale: "css",
  });
  await page
    .getByRole("button", { name: "Give it a spin", exact: true })
    .click();
  const dialog = page.getByRole("dialog", { name: "Battle Golf prize reveal" }),
    wheel = dialog.locator(".prize-wheel");
  const saved = await page.evaluate(
    () => JSON.parse(localStorage.getItem("flog.local.v1")).demoAward,
  );
  const first = Number(await wheel.getAttribute("data-rotation"));
  await page.waitForTimeout(700);
  const second = Number(await wheel.getAttribute("data-rotation"));
  assert.ok(second > first);
  assert.equal(await wheel.getAttribute("data-spinning"), "true");
  await page.screenshot({
    path: "artifacts/iphone-wheel-spinning.png",
    scale: "css",
  });
  await dialog
    .locator('.prize-wheel[data-spinning="false"]')
    .waitFor({ timeout: 7000 });
  assert.equal(await wheel.getAttribute("data-current-prize"), saved.prizeId);
  assert.equal(
    await dialog
      .locator(".wheel-slice.is-winner")
      .getAttribute("data-prize-id"),
    saved.prizeId,
  );
  assert.equal(
    await dialog.locator(".wheel-featured h3").innerText(),
    saved.powerUp.name,
  );
  const claim = dialog.getByRole("button", {
    name: /Lovely. In the bag.|Active for the round/,
  });
  assert.equal(await claim.isVisible(), true);
  await page.screenshot({
    path: "artifacts/iphone-wheel-result.png",
    scale: "css",
  });
  await page.setViewportSize({ width: 320, height: 740 });
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
  );
  const box = await claim.boundingBox();
  assert.ok(box && box.y + box.height <= 740);
  await page.screenshot({
    path: "artifacts/iphone-wheel-320.png",
    scale: "css",
  });
  // Interrupt an unclaimed award, then reveal the same persisted prize.
  await page.reload();
  await page.getByRole("button", { name: /Try the prize reveal/ }).click();
  await page.getByRole("button", { name: "Reveal saved prize" }).click();
  assert.equal(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("flog.local.v1")).demoAward.id,
    ),
    saved.id,
  );
  await page.getByRole("button", { name: "Reveal now", exact: true }).click();
  assert.equal(
    await page
      .getByRole("dialog")
      .locator(".prize-wheel")
      .getAttribute("data-current-prize"),
    saved.prizeId,
  );
  // Reduced motion skips rotation and lands the same mathematically selected segment.
  const reduced = await browser.newContext({
    ...devices["iPhone 13"],
    reducedMotion: "reduce",
  });
  const rp = await reduced.newPage();
  await rp.goto("http://localhost:5173/", { waitUntil: "networkidle" });
  await rp.getByRole("button", { name: /Try the prize reveal/ }).click();
  await rp.getByRole("button", { name: "Give it a spin" }).click();
  await rp
    .getByRole("dialog")
    .locator('.prize-wheel[data-spinning="false"]')
    .waitFor({ timeout: 2000 });
  const reducedAward = await rp.evaluate(
    () => JSON.parse(localStorage.getItem("flog.local.v1")).demoAward,
  );
  assert.equal(
    await rp
      .getByRole("dialog")
      .locator(".prize-wheel")
      .getAttribute("data-current-prize"),
    reducedAward.prizeId,
  );
  assert.deepEqual(errors, []);
  console.log(
    "PASS: one illustrated tier-coloured wheel, actual rotation and saved-prize landing, 320px claim visibility, quick reveal, refresh persistence and reduced motion.",
  );
} finally {
  await browser.close();
}
