import { addTestPlayers, openWheelPreview } from "./fixtures.mjs";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve, extname } from "node:path";
import { chromium, devices } from "@playwright/test";
import assert from "node:assert/strict";
const root = resolve("dist");
const types = {
  ".html": "text/html",
  ".js": "application/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".webmanifest": "application/manifest+json",
};
const server = createServer(async (req, res) => {
  try {
    const path = new URL(req.url, "http://localhost").pathname;
    if (!path.startsWith("/flog/")) {
      res.writeHead(404).end();
      return;
    }
    const rel = decodeURIComponent(path.slice(6)) || "index.html";
    const file = resolve(root, rel);
    if (!file.startsWith(root + "/")) {
      res.writeHead(403).end();
      return;
    }
    const body = await readFile(file);
    res
      .writeHead(200, {
        "Content-Type": types[extname(file)] || "application/octet-stream",
      })
      .end(body);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((resolve) => server.listen(4174, "localhost", resolve));
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH ||
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
});
try {
  const context = await browser.newContext({ ...devices["iPhone 13"] });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://localhost:4174/flog/");
  await addTestPlayers(page);
  await page
    .getByRole("button", { name: "Start new round", exact: true })
    .waitFor();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller)
      await new Promise((resolve) =>
        navigator.serviceWorker.addEventListener("controllerchange", resolve, {
          once: true,
        }),
      );
  });
  await page
    .getByRole("button", { name: "Start new round", exact: true })
    .click();
  await page.getByRole("button", { name: "Off to the first tee" }).click();
  await page.getByRole("button", { name: "Increase Alex score" }).click();
  await context.setOffline(true);
  await page.reload();
  await page.getByRole("button", { name: /Continue round/ }).click();
  assert.match(
    await page.getByRole("button", { name: "Set Alex to par" }).innerText(),
    /\+1/,
  );
  assert.equal(
    await page.evaluate(() =>
      document.fonts.check('800 18px "Nunito Variable"'),
    ),
    true,
  );
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await page
    .getByRole("button", { name: "Start new round", exact: true })
    .click();
  await page.getByRole("button", { name: /Battle Golf Power/ }).click();
  await page
    .getByRole("checkbox", { name: "Bonus spins", exact: true })
    .uncheck();
  await page.getByRole("button", { name: "Off to the first tee" }).click();
  await page.getByRole("button", { name: "Start hole 1", exact: true }).click();
  for (const name of ["Alex", "Sam", "Taylor"])
    await page.getByRole("button", { name: `Set ${name} to par` }).click();
  await page.getByRole("button", { name: "Next hole", exact: true }).click();
  await page.getByRole("button", { name: "Activity", exact: true }).click();
  await page
    .getByRole("heading", { name: "Hole 1 locked", exact: true })
    .waitFor();
  const activity = await page.evaluate(
    () => JSON.parse(localStorage.getItem("flog.local.v1")).rounds[0].activity,
  );
  await page.reload();
  await page.getByRole("button", { name: /Continue round/ }).click();
  await page.getByRole("button", { name: "Activity", exact: true }).click();
  assert.deepEqual(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("flog.local.v1")).rounds[0].activity,
    ),
    activity,
  );
  await page
    .getByRole("heading", { name: "Hole 1 locked", exact: true })
    .waitFor();
  await openWheelPreview(page);
  await page.waitForFunction(() =>
    [...document.querySelectorAll("img.power-up-image")].every(
      (img) => img.complete && img.naturalWidth > 0,
    ),
  );
  assert.ok((await page.locator(".wheel-slice image").count()) >= 11);
  await page.screenshot({
    path: "artifacts/iphone-offline.png",
    fullPage: true,
  });
  assert.deepEqual(errors, []);
  console.log(
    "PASS: production /flog/ subpath, complete shell and local fonts cached on first visit, offline reload, round/activity recovery and wheel illustrations.",
  );
} finally {
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
}
