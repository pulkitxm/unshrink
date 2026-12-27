import { cp, rm } from "node:fs/promises";
import results from "../bench/results.json";
import { version } from "../package.json";
import { page } from "./page.ts";

const here = import.meta.dir;
const out = `${here}/dist`;
await rm(out, { recursive: true, force: true });
await cp(`${here}/public`, out, { recursive: true });
await cp(`${here}/../demo/images`, `${out}/assets`, { recursive: true });
for (const font of ["geist", "geist-mono"]) {
  await cp(
    `${here}/node_modules/@fontsource-variable/${font}/files/${font}-latin-wght-normal.woff2`,
    `${out}/assets/${font}.woff2`,
  );
}
const { outputs } = await Bun.build({
  entrypoints: [`${here}/app.ts`],
  outdir: `${out}/assets`,
  splitting: true,
  minify: true,
  target: "browser",
  naming: "[name]-[hash].[ext]",
});
const script = outputs
  .find(({ kind }) => kind === "entry-point")
  ?.path.split("/")
  .at(-1);
const styles = await Bun.build({
  entrypoints: [`${here}/styles.css`],
  minify: true,
  external: ["/assets/*"],
});
const html = await page(results, {
  version,
  script: `/assets/${script}`,
  styles: (await styles.outputs[0]?.text()) ?? "",
});
await Bun.write(`${out}/index.html`, html);
await Bun.write(
  `${out}/404.html`,
  html.replace("<title>", '<meta name="robots" content="noindex"><title>'),
);
console.log(`Built the site for unshrink ${version}`);
