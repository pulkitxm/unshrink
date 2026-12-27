import { gzipSync } from "node:zlib";
import { Glob } from "bun";

const limits: Record<string, number> = {
  unshrink: 1100,
  viewer: 9100,
  gestures: 5000,
  extras: 3000,
};
let failed = false;
for (const file of [...new Glob("*.js").scanSync("dist")].sort()) {
  const bytes = await Bun.file(`dist/${file}`).bytes();
  const gzip = gzipSync(bytes, { level: 9 }).length;
  const limit = limits[file.split(/[-.]/)[0] ?? ""] ?? 0;
  failed ||= gzip > limit;
  console.log(`${file.padEnd(24)} raw ${bytes.length}  gzip ${gzip}  limit ${limit}`);
}
if (failed) {
  throw new Error("A file is over its size limit");
}
