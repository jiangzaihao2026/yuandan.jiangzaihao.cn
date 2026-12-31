import { copyFile, mkdir, rm } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const out = new URL(".worker-assets/", root);
await rm(out, { recursive: true, force: true });
await mkdir(out);
for (const file of ["index.html", "river.css", "river.png", "show.js"]) {
  await copyFile(new URL(file, root), new URL(file, out));
}
