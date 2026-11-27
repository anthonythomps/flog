import { readFile } from "node:fs/promises";
const players = JSON.parse(
  await readFile(new URL("./players.json", import.meta.url), "utf8"),
);
export async function addTestPlayers(page) {
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("button", { name: "Settings", exact: true })
    .click();
  await page.getByRole("button", { name: "Add", exact: true }).first().click();
  await page.getByLabel("Name", { exact: true }).fill("Test player");
  await page.getByLabel("Handicap Index", { exact: true }).fill("0");
  await page.getByRole("button", { name: "Save player", exact: true }).click();
  await page.evaluate((players) => {
    const data = JSON.parse(localStorage.getItem("flog.local.v1"));
    data.players = players;
    localStorage.setItem("flog.local.v1", JSON.stringify(data));
  }, players);
  await page.reload();
}

export async function openWheelPreview(page) {
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await page
    .getByRole("button", { name: "Start new round", exact: true })
    .click();
  await page.getByRole("button", { name: /Battle Golf Power/ }).click();
  await page
    .getByRole("button", { name: "Preview power-up wheel", exact: true })
    .click();
}
