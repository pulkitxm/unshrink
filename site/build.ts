import { cp, rm } from "node:fs/promises";
import { version } from "../package.json";
import { benchmarks } from "./benchmarks.ts";
import { docs } from "./docs.ts";
import { gestures } from "./gestures.ts";
import { home } from "./home.ts";
import { playground } from "./playground.ts";
import { type Assets, type Page, render, sitemap } from "./shell.ts";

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
  entrypoints: [`${here}/app.ts`, `${here}/play.ts`],
  outdir: `${out}/assets`,
  splitting: true,
  minify: true,
  target: "browser",
  naming: "[name]-[hash].[ext]",
});
const script = (name: string): string => {
  const file = outputs.map(({ path }) => path.split("/").at(-1)).find((it) => it?.startsWith(name));
  return `/assets/${file}`;
};
const styles = await Bun.build({
  entrypoints: [`${here}/styles.css`],
  minify: true,
  external: ["/assets/*"],
});
const assets: Assets = {
  version,
  app: script("app-"),
  playground: script("play-"),
  styles: (await styles.outputs[0]?.text()) ?? "",
};
const missing: Page = {
  path: "/404.html",
  title: "Page not found: unshrink",
  description: "There is no page at this address.",
  head: '<meta name="robots" content="noindex">',
  body: `<section class="wrap page-head"><h1>No picture here</h1><p>There is no page at this address. It may have moved.</p><div class="actions"><a class="button primary" href="/">Go home</a><a class="button" href="/docs">Read the docs</a></div></section>`,
};
const pages = [await home(version), playground, await docs(), await benchmarks(), gestures];
for (const page of pages) {
  await Bun.write(`${out}${page.path === "/" ? "/index" : page.path}.html`, render(page, assets));
}
await Bun.write(`${out}/404.html`, render(missing, assets));
await Bun.write(`${out}/sitemap.xml`, sitemap(pages));
console.log(`Built ${pages.length} pages for unshrink ${version}`);
