import { codeToHtml } from "shiki";

export const repository = "https://github.com/pulkitxm/unshrink";
const origin = "https://unshrink.pulkit.page";

export interface Page {
  path: string;
  title: string;
  description: string;
  body: string;
  playground?: boolean;
  head?: string;
}

export interface Assets {
  app: string;
  playground: string;
  styles: string;
  version: string;
}

export const links = [
  ["/playground/", "Playground"],
  ["/docs/", "Docs"],
  ["/benchmarks/", "Benchmarks"],
  ["/gestures/", "Gestures"],
] as const;

const pictures = [
  ["dawn", 2400, 1600, "Purple ridges at dawn"],
  ["fjord", 2400, 1600, "Blue hills under a pale sky"],
  ["dune", 1600, 2200, "Orange dunes, a tall picture"],
  ["night", 1800, 1800, "Violet hills at night"],
  ["coral", 2400, 1000, "Pink ridges, a wide picture"],
  ["ember", 2400, 1600, "Dark hills at sunset"],
] as const;

const mark = `<svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" fill="var(--foreground)"/><rect x="7" y="17" width="8" height="8" rx="2" fill="var(--background)"/><path d="M8 12V9.500A2.500 2.500 0 0 1 10.500 7H22.500A2.500 2.500 0 0 1 25 9.500V21.500A2.500 2.500 0 0 1 22.500 24H20" fill="none" stroke="var(--background)" stroke-width="2.500" stroke-linecap="round"/></svg>`;
const github = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .5a11.500 11.500 0 0 0-3.640 22.410c.58.1.79-.25.79-.56v-2c-3.200.7-3.880-1.370-3.880-1.370-.52-1.330-1.280-1.690-1.280-1.690-1.050-.72.08-.7.08-.7 1.160.08 1.770 1.190 1.770 1.190 1.030 1.770 2.700 1.260 3.360.96.1-.75.4-1.260.73-1.550-2.550-.29-5.240-1.280-5.240-5.690 0-1.260.45-2.280 1.190-3.090-.12-.29-.52-1.460.11-3.050 0 0 .97-.31 3.170 1.180a11 11 0 0 1 5.770 0c2.200-1.490 3.170-1.180 3.170-1.180.63 1.590.23 2.760.11 3.050.74.81 1.190 1.830 1.190 3.090 0 4.420-2.690 5.390-5.260 5.680.41.36.78 1.060.78 2.140v3.170c0 .31.21.67.8.56A11.500 11.500 0 0 0 12 .5Z"/></svg>`;
const theme = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/></svg>`;
const menu = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 8h16M4 16h16"/></svg>`;

export const gallery = (captions = false): string =>
  `<div class="gallery">${pictures
    .map(
      ([name, width, height, alt]) =>
        `<a href="/assets/${name}.webp" data-width="${width}" data-height="${height}"${captions ? ` data-caption="${alt}"` : ""}><img src="/assets/${name}-small.webp" width="400" height="400" alt="${alt}"></a>`,
    )
    .join("")}</div>`;

export const rows = (list: readonly (readonly [string, string])[]): string =>
  `<dl class="rows">${list.map(([name, text]) => `<div><dt>${name}</dt><dd>${text}</dd></div>`).join("")}</dl>`;

export const highlight = (code: string, lang: string): Promise<string> =>
  codeToHtml(code, {
    lang,
    themes: { light: "github-light-default", dark: "github-dark-default" },
    defaultColor: "light-dark()",
    colorReplacements: {
      "github-light-default": { "#ffffff": "var(--code)" },
      "github-dark-default": { "#0d1117": "var(--code)" },
    },
  });

export const copyButton = (target: string): string =>
  `<button class="copy" type="button" data-copy="${target}">Copy</button>`;

export async function snippet(id: string, code: string, lang: string): Promise<string> {
  return `<div class="panel snippet"><div id="${id}">${await highlight(code, lang)}</div>${copyButton(`#${id}`)}</div>`;
}

export function render(page: Page, assets: Assets): string {
  const { path, title, description } = page;
  const { version } = assets;
  const url = `${origin}${path}`;
  const navigation = links
    .map(
      ([href, label]) =>
        `<a href="${href}"${href === path ? ' aria-current="page"' : ""}>${label}</a>`,
    )
    .join("");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${description}">
<link rel="canonical" href="${url}">
<script>try{const t=localStorage.getItem("theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch{}</script>
<meta name="theme-color" content="#0a0a0a" media="(prefers-color-scheme: dark)">
<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)">
<link rel="preload" href="/assets/geist.woff2" as="font" type="font/woff2" crossorigin>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<meta property="og:type" content="website">
<meta property="og:site_name" content="unshrink">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${origin}/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="unshrink: the image is the lightbox">
<meta name="twitter:card" content="summary_large_image">
<style>${assets.styles}</style>
${page.head ?? ""}
<script type="module" src="${assets.app}"></script>
${page.playground ? `<script type="module" src="${assets.playground}"></script>` : ""}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="site-header"><div class="wrap">
<button class="button icon menu-button" type="button" popovertarget="menu" aria-label="Menu">${menu}</button>
<a class="brand" href="/">${mark}unshrink</a><a class="version" href="${repository}/releases" aria-label="v${version}, all releases">v${version}</a>
<nav aria-label="Main">${navigation}</nav>
<div class="nav-tools">
<a class="button icon" href="${repository}" aria-label="unshrink on GitHub">${github}</a>
<button class="button icon" type="button" data-theme-toggle aria-label="Switch between light and dark">${theme}</button>
</div></div></header>
<nav class="menu" id="menu" popover aria-label="Menu"><a href="/"${path === "/" ? ' aria-current="page"' : ""}>Home</a>${navigation}</nav>
<main id="main">
${page.body}
</main>
<footer class="site-footer"><div class="wrap"><a class="brand" href="/">${mark}unshrink</a><nav aria-label="Pages">${navigation}</nav><nav aria-label="Elsewhere"><a href="${repository}">GitHub</a><a href="https://www.npmjs.com/package/unshrink">npm</a><a href="${repository}/issues">Issues</a><a href="https://pulkit.page">Made by Pulkit</a></nav></div></footer>
</body>
</html>
`;
}

export const sitemap = (pages: readonly Page[]): string =>
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${pages.map(({ path }) => `<url><loc>${origin}${path}</loc></url>`).join("")}</urlset>
`;
