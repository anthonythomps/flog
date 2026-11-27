import { chromium, devices } from "@playwright/test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { addTestPlayers } from "./fixtures.mjs";
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH ||
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
});
try {
  const context = await browser.newContext({ ...devices["iPhone 13"] }),
    page = await context.newPage(),
    errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://localhost:5173", { waitUntil: "networkidle" });
  await addTestPlayers(page);
  const settings = async () =>
    page
      .getByRole("navigation", { name: "Main navigation" })
      .getByRole("button", { name: "Settings", exact: true })
      .click();
  await settings();
  await page.getByRole("button", { name: "Edit", exact: true }).first().click();
  const editor = page.locator("form.modal");
  assert.equal(await editor.locator(".avatar").innerText(), "A");
  const png = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 1200;
    c.height = 800;
    const x = c.getContext("2d");
    x.fillStyle = "#759d82";
    x.fillRect(0, 0, 1200, 800);
    x.fillStyle = "#f1cc8b";
    x.beginPath();
    x.arc(600, 400, 250, 0, Math.PI * 2);
    x.fill();
    return c.toDataURL("image/png").split(",")[1];
  });
  await editor.getByLabel("Player photo").setInputFiles({
    name: "avatar.png",
    mimeType: "image/png",
    buffer: Buffer.from(png, "base64"),
  });
  await page.waitForFunction(
    () =>
      document.querySelector(".player-photo-editor img")?.naturalWidth === 192,
  );
  await page.screenshot({
    path: "artifacts/iphone-photo-editor.png",
    scale: "css",
    animations: "disabled",
  });
  await editor
    .getByRole("button", { name: "Save player", exact: true })
    .click();
  let data = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("flog.local.v1")),
  );
  const photoId = data.players[0].avatarId,
    url = data.photos[photoId];
  assert.match(url, /^data:image\/jpeg;base64,/);
  assert.ok(url.length < 100000);
  assert.equal(Object.keys(data.photos).length, 1);
  await page.getByRole("button", { name: "Add", exact: true }).first().click();
  await page.getByLabel("Name", { exact: true }).fill("Morgan");
  await page.getByLabel("Handicap Index", { exact: true }).fill("12");
  await page.getByRole("button", { name: "Save player", exact: true }).click();
  assert.equal(
    await page
      .locator(".manage-row")
      .first()
      .locator("img")
      .getAttribute("src"),
    url,
  );
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await page
    .getByRole("button", { name: "Start new round", exact: true })
    .click();
  await page.getByLabel("Play as").selectOption("combined");
  assert.equal(await page.locator(".setup-player.team-A").count(), 2);
  assert.equal(await page.locator(".setup-player.team-B").count(), 2);
  await page.setViewportSize({ width: 320, height: 740 });
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
  );
  await page.screenshot({
    path: "artifacts/iphone-team-setup.png",
    fullPage: true,
    scale: "css",
    animations: "disabled",
  });
  await page.getByRole("button", { name: "Off to the first tee" }).click();
  const rows = page.locator(".player-score");
  assert.equal(await rows.filter({ hasText: "Team A" }).count(), 2);
  assert.equal(await rows.filter({ hasText: "Team B" }).count(), 2);
  assert.equal(
    await page.getByText("As it stands", { exact: true }).count(),
    0,
  );
  assert.notEqual(
    await page
      .locator(".player-score.team-A")
      .first()
      .evaluate((e) => getComputedStyle(e).backgroundColor),
    await page
      .locator(".player-score.team-B")
      .first()
      .evaluate((e) => getComputedStyle(e).backgroundColor),
  );
  assert.equal(await rows.first().locator("img").getAttribute("src"), url);
  assert.equal(await rows.nth(1).locator(".avatar").innerText(), "S");
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
  );
  for (const name of ["Alex", "Sam", "Taylor", "Morgan"])
    await page.getByRole("button", { name: `Set ${name} to par` }).click();
  const scoreBox = await rows.first().locator(".points-value").boundingBox(),
    cardBox = await rows.first().boundingBox();
  assert.ok(scoreBox.x + scoreBox.width <= cardBox.x + cardBox.width - 4);
  assert.equal(
    await rows.first().locator(".points-value strong").innerText(),
    "3",
  );
  await page.screenshot({
    path: "artifacts/iphone-team-scoring.png",
    fullPage: true,
    scale: "css",
    animations: "disabled",
  });
  await page.getByRole("button", { name: "Standings", exact: true }).click();
  assert.equal(await page.locator(".standings-panel .team-badge").count(), 4);
  assert.equal(await page.locator(".standings-panel .avatar img").count(), 1);
  const lead = page.locator(".standings-panel .leader-row.leader");
  assert.equal(
    await lead.evaluate((e) => getComputedStyle(e).backgroundColor),
    "rgb(230, 237, 223)",
  );
  await page.getByRole("button", { name: "Back to the round" }).click();
  for (let i = 0; i < 2; i++)
    await page.getByRole("button", { name: "Decrease Sam score" }).click();
  await page.getByRole("button", { name: "Standings", exact: true }).click();
  assert.equal(
    await lead.evaluate((e) => getComputedStyle(e).backgroundColor),
    "rgb(229, 237, 240)",
  );
  await page.getByRole("button", { name: "Scorecard", exact: true }).click();
  assert.equal(await page.locator("th.team-A").count(), 2);
  assert.equal(await page.locator("th.team-B").count(), 2);
  await page.reload();
  await page.getByRole("button", { name: /Continue round/ }).click();
  assert.equal(
    await page
      .locator(".player-score")
      .first()
      .locator("img")
      .getAttribute("src"),
    url,
  );
  await settings();
  const downloaded = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Export backup", exact: true })
    .click();
  const download = await downloaded;
  const exported = JSON.parse(await readFile(await download.path(), "utf8"));
  assert.equal(exported.photos[photoId], url);
  await page.getByRole("button", { name: "Edit", exact: true }).first().click();
  await editor.getByLabel("Player photo").setInputFiles({
    name: "bad.png",
    mimeType: "image/png",
    buffer: Buffer.from("not an image"),
  });
  await editor.getByRole("alert").waitFor();
  assert.equal(await editor.locator(".avatar img").count(), 1);
  await editor
    .getByRole("button", { name: "Remove photo", exact: true })
    .click();
  await editor
    .getByRole("button", { name: "Save player", exact: true })
    .click();
  assert.equal(
    await page.locator(".manage-row").first().locator("img").count(),
    0,
  );
  assert.equal(
    await page.locator(".manage-row").first().locator(".avatar").innerText(),
    "A",
  );
  await settings();
  page.once("dialog", (d) => d.accept());
  await page.getByLabel("Restore backup").setInputFiles({
    name: "backup.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(exported)),
  });
  await page
    .getByText("Backup restored. Your rounds are ready.", { exact: true })
    .waitFor();
  assert.equal(
    await page
      .locator(".manage-row")
      .first()
      .locator("img")
      .getAttribute("src"),
    url,
  );
  data = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("flog.local.v1")),
  );
  assert.equal(Object.keys(data.photos).length, 1);
  assert.equal(JSON.stringify(data).split(url).length - 1, 1);
  await settings();
  await page.getByRole("button", { name: "Edit", exact: true }).first().click();
  await page.evaluate(() => {
    window.savedStorageSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function () {
      throw new DOMException("Full", "QuotaExceededError");
    };
  });
  await editor
    .getByRole("button", { name: "Save player", exact: true })
    .click();
  assert.equal(await editor.isVisible(), true);
  await editor
    .getByRole("alert")
    .filter({ hasText: "Could not save" })
    .waitFor();
  await page.evaluate(
    () => (Storage.prototype.setItem = window.savedStorageSetItem),
  );
  await editor
    .getByRole("button", { name: "Save player", exact: true })
    .click();
  assert.equal(await editor.count(), 0);
  assert.deepEqual(errors, []);
  console.log(
    "PASS: team backgrounds and labels, no inline standings, local photo resizing, avatar fallback, refresh, removal, invalid-file handling and backup restore.",
  );
} finally {
  await browser.close();
}
