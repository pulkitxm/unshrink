import { codeToHtml } from "shiki";
import type results from "../bench/results.json";

type Results = typeof results;
type Entry = Results["libraries"][number];
type Metric = keyof Entry["results"];

const repository = "https://github.com/pulkitxm/unshrink";
const title = "unshrink: a tiny image lightbox that grows from the page";
const description =
  "A small, dependency-free image lightbox. The picture on the page grows into the viewer, follows your fingers, and goes back where it came from.";
const pictures = [
  ["dawn", 2400, 1600, "Purple ridges at dawn"],
  ["fjord", 2400, 1600, "Blue hills under a pale sky"],
  ["dune", 1600, 2200, "Orange dunes, a tall picture"],
  ["night", 1800, 1800, "Violet hills at night"],
  ["coral", 2400, 1000, "Pink ridges, a wide picture"],
  ["ember", 2400, 1600, "Dark hills at sunset"],
] as const;
const installs = [
  ["npm", "npm install unshrink"],
  ["pnpm", "pnpm add unshrink"],
  ["yarn", "yarn add unshrink"],
  ["bun", "bun add unshrink"],
  ["deno", "deno add npm:unshrink"],
] as const;
const backdrops = ["ambient", "dark", "light", "blur", "glass"];
const gestures = [
  [
    "Touch",
    "Swipe, pinch, double tap, pull down to close. Double tap and hold to zoom with one thumb.",
  ],
  [
    "Trackpad",
    "The picture follows two fingers sideways, up and down. Pinch to zoom where you point.",
  ],
  ["Mouse", "Click to zoom, drag to move, and use the wheel to zoom in and out."],
  ["Keyboard", "Arrows change the picture, plus and minus zoom, Escape closes."],
];
const features = [
  [
    "The picture itself opens",
    "It leaves its place, opens to its full shape and returns. Square crops, circles and scrolled strips included.",
  ],
  [
    "You can always interrupt",
    "Grab it, turn it around or close it in the middle of any movement.",
  ],
  [
    "Loads when it is needed",
    "A small click handler is all your page carries. The viewer loads when someone reaches for a picture.",
  ],
  ["No stylesheet, no dependencies", "One import and one call. Colours are CSS variables."],
  [
    "Works without it",
    "Links stay links. Without JavaScript, or in a new tab, the image simply opens.",
  ],
  [
    "Built on the browser's dialog",
    "Focus stays inside, the page behind goes quiet, and people who prefer less motion get a fade.",
  ],
];
const options = [
  {
    title: "Look",
    list: [
      ["backdrop", "dark, light, blur, glass, ambient or any CSS background"],
      ["controlStyle", "solid, glass or plain buttons"],
      ["radius", "Corner radius of the open picture"],
      ["thumbnails", "A strip of every picture in the gallery"],
    ],
  },
  {
    title: "Movement",
    list: [
      ["animation", "zoom, fade or none"],
      ["transition", "Slide or fade between pictures"],
      ["duration, bounce", "How long it takes and how springy it is"],
      ["slideshow", "Milliseconds per picture, with a play button"],
    ],
  },
  {
    title: "Gestures",
    list: [
      ["imageClick, doubleTap", "zoom, close, next, controls or your function"],
      ["dragToClose", "Pull the picture away to close"],
      ["wheelToZoom", "Zoom with a mouse wheel"],
      ["history", "Let the back button close the viewer"],
    ],
  },
  {
    title: "Controls",
    list: [
      ["buttons", "Your own buttons, next to the built-in ones"],
      ["share, download", "Share sheet and download buttons"],
      ["captions, counter", "Taken from the page, or switched off"],
      ["labels", "Every label, for translation"],
    ],
  },
];

const mark = `<svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" fill="var(--foreground)"/><rect x="7" y="17" width="8" height="8" rx="2" fill="var(--background)"/><path d="M8 12V9.500A2.500 2.500 0 0 1 10.500 7H22.500A2.500 2.500 0 0 1 25 9.500V21.500A2.500 2.500 0 0 1 22.500 24H20" fill="none" stroke="var(--background)" stroke-width="2.500" stroke-linecap="round"/></svg>`;
const kilobytes = (bytes: number): string => `${(bytes / 1000).toFixed(1)} KB`;
const milliseconds = (value: number): string => `${Math.round(value)} ms`;
const median = (entry: Entry, metric: Metric): number => entry.results[metric].median;

function bars(
  results: Results,
  metric: Metric,
  heading: string,
  note: string,
  format: (value: number) => string,
): string {
  const rows = [...results.libraries].sort((a, b) => median(a, metric) - median(b, metric));
  const most = Math.max(...rows.map((entry) => median(entry, metric)));
  const list = rows
    .map((entry) => {
      const value = median(entry, metric);
      const own = entry.id === "unshrink" ? ' class="own"' : "";
      return `<li${own}><span>${entry.name}</span><i style="width:${Math.max(0.5, (value / most) * 100).toFixed(1)}%"></i><b>${format(value)}</b></li>`;
    })
    .join("");
  return `<div class="chart"><h3>${heading}</h3><p>${note}</p><ul class="bars">${list}</ul></div>`;
}

function table(results: Results): string {
  const columns: [Metric, string, (value: number) => string][] = [
    ["initialBytes", "On page load", kilobytes],
    ["totalBytes", "Once open", kilobytes],
    ["open", "Open", milliseconds],
    ["next", "Next", milliseconds],
    ["close", "Close", milliseconds],
  ];
  const best = new Map(
    columns.map(([metric, , format]) => [
      metric,
      format(Math.min(...results.libraries.map((entry) => median(entry, metric)))),
    ]),
  );
  const head = columns.map(([, name]) => `<th scope="col">${name}</th>`).join("");
  const body = results.libraries
    .map((entry) => {
      const cells = columns
        .map(([metric, , format]) => {
          const text = format(median(entry, metric));
          return `<td${text === best.get(metric) ? ' class="best"' : ""}>${text}</td>`;
        })
        .join("");
      const own = entry.id === "unshrink" ? ' class="own-row"' : "";
      return `<tr${own}><th scope="row">${entry.name} ${entry.version}</th>${cells}<td>${entry.license}</td></tr>`;
    })
    .join("");
  return `<div class="scroll" tabindex="0" role="region" aria-label="All results"><table><thead><tr><th scope="col">Library</th>${head}<th scope="col">Licence</th></tr></thead><tbody>${body}</tbody></table></div>`;
}

const rowsOf = (list: readonly (readonly string[])[]): string =>
  `<dl class="rows">${list.map(([name = "", text = ""]) => `<div><dt>${name}</dt><dd>${text}</dd></div>`).join("")}</dl>`;

export interface Assets {
  script: string;
  styles: string;
  version: string;
}

const highlight = (code: string, lang: string): Promise<string> =>
  codeToHtml(code, {
    lang,
    themes: { light: "github-light-default", dark: "github-dark-default" },
    defaultColor: "light-dark()",
    colorReplacements: {
      "github-light-default": { "#ffffff": "var(--code)" },
      "github-dark-default": { "#0d1117": "var(--code)" },
    },
  });

export async function page(results: Results, { script, styles, version }: Assets): Promise<string> {
  const own = results.libraries.find(({ id }) => id === "unshrink") as Entry;
  const cdn = `<script type="module">\n  import { unshrink } from "https://cdn.jsdelivr.net/npm/unshrink@${version}/dist/unshrink.js";\n  unshrink(".gallery a");\n</script>`;
  const html = `<div class="gallery">\n  <a href="/photo-large.webp">\n    <img src="/photo-small.webp" alt="A ridge at dawn">\n  </a>\n</div>`;
  const code = `import { unshrink } from "unshrink";\n\nunshrink(".gallery a", {\n  backdrop: "ambient",\n  thumbnails: true,\n});`;
  const structured = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "SoftwareSourceCode",
    name: "unshrink",
    description,
    codeRepository: repository,
    programmingLanguage: "TypeScript",
    license: "https://opensource.org/licenses/MIT",
  });
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${description}">
<link rel="canonical" href="https://unshrink.pulkit.page/">
<script>try{const t=localStorage.getItem("theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch{}</script>
<meta name="theme-color" content="#0a0a0a" media="(prefers-color-scheme: dark)">
<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)">
<link rel="preload" href="/assets/geist.woff2" as="font" type="font/woff2" crossorigin>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<meta property="og:type" content="website">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="https://unshrink.pulkit.page/">
<meta property="og:image" content="https://unshrink.pulkit.page/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<style>${styles}</style>
<script type="application/ld+json">${structured}</script>
<script type="module" src="${script}"></script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="site-header"><div class="wrap">
<a class="brand" href="/">${mark}unshrink</a><a class="version" href="${repository}/releases" aria-label="v${version}, all releases">v${version}</a>
<nav aria-label="Main"><a href="#benchmarks">Benchmarks</a><a href="#gestures">Gestures</a><a href="#start">Get started</a><a href="#options">Options</a></nav>
<div class="nav-tools">
<a class="button icon" href="${repository}" aria-label="unshrink on GitHub"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .5a11.500 11.500 0 0 0-3.640 22.410c.58.1.79-.25.79-.56v-2c-3.200.7-3.880-1.370-3.880-1.370-.52-1.330-1.280-1.690-1.280-1.690-1.050-.72.08-.7.08-.7 1.160.08 1.770 1.190 1.770 1.190 1.030 1.770 2.700 1.260 3.360.96.1-.75.4-1.260.73-1.550-2.550-.29-5.240-1.280-5.240-5.690 0-1.260.45-2.280 1.190-3.090-.12-.29-.52-1.460.11-3.050 0 0 .97-.31 3.170 1.180a11 11 0 0 1 5.770 0c2.200-1.490 3.170-1.180 3.170-1.180.63 1.590.23 2.760.11 3.050.74.81 1.190 1.830 1.190 3.090 0 4.420-2.690 5.390-5.260 5.680.41.36.78 1.060.78 2.140v3.170c0 .31.21.67.8.56A11.500 11.500 0 0 0 12 .5Z"/></svg></a>
<button class="button icon" type="button" data-theme-toggle aria-label="Switch between light and dark"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/></svg></button>
</div></div></header>
<main id="main">
<section class="wrap hero">
<div class="intro">
<h1>The image is the lightbox.</h1>
<p>Click a picture and it grows out of the page, follows your fingers, and goes back where it came from. ${kilobytes(median(own, "initialBytes"))} on your page, no stylesheet, no dependencies.</p>
<div class="panel">
<div class="tabs" role="group" aria-label="Package manager">${installs.map(([name, line], at) => `<button class="tab" type="button" data-install="${line}" aria-pressed="${at === 0}">${name}</button>`).join("")}</div>
<div class="command"><code data-command>${installs[0][1]}</code><button class="copy" type="button" data-copy="[data-command]">Copy</button></div>
</div>
<div class="actions"><a class="button primary" href="#start">Get started</a><a class="button" href="#benchmarks">See the benchmarks</a></div>
<p class="release"><a href="${repository}/releases">unshrink ${version}</a>, MIT licensed, <a href="${repository}">source on GitHub</a></p>
</div>
<div>
<div class="panel demo">
<div class="tabs" role="group" aria-label="Backdrop">${backdrops.map((name, at) => `<button class="tab" type="button" data-backdrop="${name}" aria-pressed="${at === 0}">${name}</button>`).join("")}</div>
<div class="gallery">${pictures.map(([name, width, height, alt]) => `<a href="/assets/${name}.webp" data-width="${width}" data-height="${height}"><img src="/assets/${name}-small.webp" width="400" height="400" alt="${alt}"></a>`).join("")}</div>
</div>
<p class="caption">This is the real library. Pick a backdrop, open a picture, then pinch, swipe or press Escape halfway.</p>
</div>
</section>

<section class="wrap section" id="benchmarks" aria-labelledby="benchmarks-title">
<div class="section-head"><h2 id="benchmarks-title">Measured against the others</h2>
<p>Six lightboxes, the same page and the same eight pictures, set up the way each one's own guide recommends. unshrink is the lightest by a wide margin and sits mid-table for opening. Closing takes it longer than most, because it animates the crop back into the thumbnail. Lower is better.</p></div>
<div class="charts">
${bars(results, "initialBytes", "What every visitor downloads", "Script and styles on page load, before anyone touches a picture. Gzipped.", kilobytes)}
${bars(results, "totalBytes", "What it takes to open a picture", "Everything loaded once the viewer is open. Gzipped.", kilobytes)}
${bars(results, "open", "Work to open", "Main thread time in the second after the click, on a processor slowed four times.", milliseconds)}
${bars(results, "next", "Work to change picture", "The same, after pressing the right arrow key.", milliseconds)}
</div>
${table(results)}
<details class="method"><summary>How it is measured</summary>
<p>Each library is bundled and minified by Bun, then opened with a real click in headless Chromium ${results.chromium} at 1280 by 800. Every number is the median of ${results.rounds} runs in rotating order on ${Bun.escapeHTML(results.machine)}, ${results.measuredAt}. Work counts everything the main thread does, including loading the viewer when a library loads it late.</p>
<p>Numbers move with the machine, so compare them with each other. <a href="${repository}/tree/main/bench">The benchmark and every raw sample</a> are in the repository. Run it yourself with <code>bun bench/run.ts</code>.</p>
</details>
</section>

<section class="wrap section" id="gestures" aria-labelledby="gestures-title">
<div class="section-head"><h2 id="gestures-title">At home on every device</h2><p>The picture moves with your hand, not after it. On touch screens the buttons sit at the bottom, within reach of a thumb.</p></div>
${rowsOf(gestures)}
</section>

<section class="wrap section" aria-labelledby="features-title">
<div class="section-head"><h2 id="features-title">Built to stay out of the way</h2></div>
<div class="features">${features.map(([name, text]) => `<div><h3>${name}</h3><p>${text}</p></div>`).join("")}</div>
</section>

<section class="wrap section" id="start" aria-labelledby="start-title">
<div class="section-head"><h2 id="start-title">Two steps to a gallery</h2><p>Link each thumbnail to its large picture, then point unshrink at the links.</p></div>
<div class="start">
<div class="panel"><p class="title">index.html</p>${await highlight(html, "html")}</div>
<div class="panel"><p class="title">app.js</p>${await highlight(code, "js")}</div>
</div>
<p class="cdn-note">Without a build step, load it straight from a CDN.</p>
<div class="panel snippet"><div id="cdn">${await highlight(cdn, "html")}</div><button class="copy" type="button" data-copy="#cdn">Copy</button></div>
</section>

<section class="wrap section" id="options" aria-labelledby="options-title">
<div class="section-head"><h2 id="options-title">Options when you want them</h2><p>The defaults are ready to ship. These are the ones people reach for, and <a href="${repository}#options">the full list</a> is in the README.</p></div>
<div class="groups">${options.map((group) => `<div><h3>${group.title}</h3>${rowsOf(group.list)}</div>`).join("")}</div>
</section>
</main>
<footer class="site-footer"><div class="wrap"><a class="brand" href="/">${mark}unshrink</a><a href="${repository}">GitHub</a><a href="https://www.npmjs.com/package/unshrink">npm</a><a href="${repository}/issues">Issues</a><a href="https://pulkit.page">Made by Pulkit</a></div></footer>
</body>
</html>
`;
}
