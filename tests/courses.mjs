import { chromium, devices } from "@playwright/test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { addTestPlayers, openWheelPreview } from "./fixtures.mjs";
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
  assert.equal(await page.locator(".hero-foot").count(), 0);
  const settings = async () =>
    page
      .getByRole("navigation", { name: "Main navigation" })
      .getByRole("button", { name: "Settings", exact: true })
      .click();
  await settings();
  assert.equal(
    await page
      .getByRole("heading", { name: "Ready for the first tee", exact: true })
      .count(),
    0,
  );
  const panel = page.locator("section.panel").filter({
    has: page.getByRole("heading", { name: "Courses", exact: true }),
  });
  await panel.getByRole("button", { name: "Add", exact: true }).click();
  const editor = page.locator(".course-editor");
  await editor
    .getByLabel("Course name", { exact: true })
    .fill("Local test course");
  assert.equal(
    await editor
      .getByRole("button", { name: "Save course", exact: true })
      .isDisabled(),
    true,
  );
  for (let h = 1; h <= 18; h++)
    await editor
      .getByLabel(`Hole ${h} yards`, { exact: true })
      .fill(String(100 + h));
  await editor
    .getByRole("button", { name: "Save course", exact: true })
    .click();
  let data = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("flog.local.v1")),
  );
  const course = data.courses.find((c) => c.name === "Local test course");
  assert.ok(course);
  assert.equal(course.tees[0].rating, null);
  assert.equal(course.tees[0].verified, false);
  const waiting = page.waitForEvent("download");
  await panel
    .getByRole("button", { name: "Export courses", exact: true })
    .click();
  const download = await waiting,
    exported = JSON.parse(await readFile(await download.path(), "utf8"));
  assert.ok(Array.isArray(exported));
  assert.equal(
    exported.length,
    JSON.parse(
      await readFile(
        new URL("../src/data/courses.json", import.meta.url),
        "utf8",
      ),
    ).length + 1,
  );
  assert.equal("players" in exported[0], false);
  await page.reload();
  await settings();
  await page
    .locator(".manage-row")
    .filter({ hasText: "Local test course" })
    .getByRole("button", { name: "Edit", exact: true })
    .click();
  await editor
    .getByLabel("Course name", { exact: true })
    .fill("Locally renamed");
  await editor
    .getByRole("button", { name: "Save course", exact: true })
    .click();
  await panel.getByLabel("Import courses").setInputFiles({
    name: "courses.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(exported)),
  });
  await page
    .getByText("Courses imported. Existing rounds keep their snapshots.", {
      exact: true,
    })
    .waitFor();
  data = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("flog.local.v1")),
  );
  assert.equal(data.courses.filter((c) => c.id === course.id).length, 1);
  assert.equal(
    data.courses.find((c) => c.id === course.id).name,
    "Local test course",
  );
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await page
    .getByRole("button", { name: "Start new round", exact: true })
    .click();
  assert.equal(
    await page
      .getByText("Autosaved from the very first shot.", { exact: true })
      .count(),
    0,
  );
  await page.getByLabel("Course", { exact: true }).selectOption(course.id);
  await page.getByLabel("Handicap basis").selectOption("scratch");
  await page.getByRole("button", { name: "Off to the first tee" }).click();
  assert.equal(await page.locator(".save-caption").count(), 0);
  await page.getByRole("button", { name: "Set Alex to par" }).click();
  await settings();
  await page
    .locator(".manage-row")
    .filter({ hasText: "Local test course" })
    .getByRole("button", { name: "Edit", exact: true })
    .click();
  await editor.getByLabel("Hole 1 par", { exact: true }).fill("5");
  await editor
    .getByRole("button", { name: "Save course", exact: true })
    .click();
  data = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("flog.local.v1")),
  );
  assert.equal(data.rounds[0].tee.holes[0].par, 4);
  assert.equal(
    data.courses.find((c) => c.id === course.id).tees[0].holes[0].par,
    5,
  );
  await openWheelPreview(page);
  await page
    .getByRole("button", { name: "Give it a spin", exact: true })
    .click();
  const dialog = page.getByRole("dialog", { name: "Battle Golf prize reveal" });
  await dialog
    .getByRole("button", { name: /Lovely. In the bag.|Active for the round/ })
    .click();
  assert.deepEqual(errors, []);
  console.log(
    "PASS: Settings and save-caption cleanup, local course creation, complete-hole validation, JSON export/import, refresh recovery and immutable round snapshots.",
  );
} finally {
  await browser.close();
}
