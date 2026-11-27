import { readdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
async function list(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = await Promise.all(
    entries.map(async (entry) =>
      entry.isDirectory()
        ? list(`${dir}/${entry.name}`)
        : [`${dir}/${entry.name}`],
    ),
  );
  return files.flat();
}
const files = (await list("dist")).filter((f) => !f.endsWith("/sw.js")).sort();
const hash = createHash("sha256");
for (const file of files) hash.update(await readFile(file));
const sw = await readFile("public/sw.js", "utf8");
const assets = ["./", ...files.map((f) => "./" + f.slice(5))];
const result = sw
  .replace("__FLOG_CACHE__", `flog-shell-${hash.digest("hex").slice(0, 12)}`)
  .replace(
    /["']__FLOG_PRECACHE__["']/,
    assets.map((s) => JSON.stringify(s)).join(","),
  );
if (result.includes("__FLOG_")) throw Error("Unreplaced offline shell marker");
await writeFile("dist/sw.js", result);
console.log(`Offline shell: precached ${files.length} files.`);
