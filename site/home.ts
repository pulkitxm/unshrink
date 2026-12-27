import { chart, ownSize, sizes, summary } from "./results.ts";
import { copyButton, gallery, highlight, type Page, repository, rows, snippet } from "./shell.ts";

const installs = [
  ["npm", "npm install unshrink"],
  ["pnpm", "pnpm add unshrink"],
  ["yarn", "yarn add unshrink"],
  ["bun", "bun add unshrink"],
  ["deno", "deno add npm:unshrink"],
] as const;
const backdrops = ["ambient", "dark", "light", "blur", "glass"];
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

const description =
  "A small, dependency-free image lightbox. The picture on the page grows into the viewer, follows your fingers, and goes back where it came from.";

const tabs = (label: string, buttons: string): string =>
  `<div class="tabs" role="group" aria-label="${label}">${buttons}</div>`;

export async function home(version: string): Promise<Page> {
  const html = `<div class="gallery">\n  <a href="/photo-large.webp">\n    <img src="/photo-small.webp" alt="A ridge at dawn">\n  </a>\n</div>`;
  const code = `import { unshrink } from "unshrink";\n\nunshrink(".gallery a", {\n  backdrop: "ambient",\n  thumbnails: true,\n});`;
  const cdn = `<script type="module">\n  import { unshrink } from "https://cdn.jsdelivr.net/npm/unshrink@${version}/dist/unshrink.js";\n  unshrink(".gallery a");\n</script>`;
  const structured = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "SoftwareSourceCode",
    name: "unshrink",
    description,
    codeRepository: repository,
    programmingLanguage: "TypeScript",
    license: "https://opensource.org/licenses/MIT",
  });
  return {
    path: "/",
    title: "unshrink: a tiny image lightbox that grows from the page",
    description,
    head: `<script type="application/ld+json">${structured}</script>`,
    body: `<section class="wrap hero">
<div class="intro">
<h1>The image is the lightbox.</h1>
<p>Click a picture and it grows out of the page, follows your fingers, and goes back where it came from. ${ownSize} on your page, no stylesheet, no dependencies.</p>
<div class="panel">
${tabs("Package manager", installs.map(([name, line], at) => `<button class="tab" type="button" data-install="${line}" aria-pressed="${at === 0}">${name}</button>`).join(""))}
<div class="command"><code data-command>${installs[0][1]}</code>${copyButton("[data-command]")}</div>
</div>
<div class="actions"><a class="button primary" href="/docs/">Read the docs</a><a class="button" href="/playground/">Open the playground</a></div>
<p class="release"><a href="${repository}/releases">unshrink ${version}</a>, MIT licensed, <a href="${repository}">source on GitHub</a></p>
</div>
<div>
<div class="panel demo" data-demo>
${tabs("Backdrop", backdrops.map((name, at) => `<button class="tab" type="button" data-backdrop="${name}" aria-pressed="${at === 0}">${name}</button>`).join(""))}
${gallery()}
</div>
<p class="caption">This is the real library. Pick a backdrop, open a picture, then pinch, swipe or press Escape halfway.</p>
</div>
</section>

<section class="wrap section" aria-labelledby="size-title">
<div class="section-head"><h2 id="size-title">Small before, small after</h2>
<p>${summary()} <a href="/benchmarks/">The full benchmarks</a> show every number.</p></div>
<div class="charts">${sizes.map(chart).join("")}</div>
</section>

<section class="wrap section" aria-labelledby="features-title">
<div class="section-head"><h2 id="features-title">Built to stay out of the way</h2></div>
<div class="features">${features.map(([name, text]) => `<div><h3>${name}</h3><p>${text}</p></div>`).join("")}</div>
</section>

<section class="wrap section" aria-labelledby="start-title">
<div class="section-head"><h2 id="start-title">Two steps to a gallery</h2><p>Link each thumbnail to its large picture, then point unshrink at the links.</p></div>
<div class="start">
<div class="panel"><p class="title">index.html</p>${await highlight(html, "html")}</div>
<div class="panel"><p class="title">app.js</p>${await highlight(code, "js")}</div>
</div>
<p class="lead-in">Without a build step, load it straight from a CDN.</p>
${await snippet("cdn", cdn, "html")}
</section>

<section class="wrap section" aria-labelledby="more-title">
<div class="section-head"><h2 id="more-title">Keep going</h2></div>
${rows([
  [
    '<a href="/playground/">Playground</a>',
    "Change the options, try them on a gallery and copy the code.",
  ],
  ['<a href="/docs/">Docs</a>', "Every option, target, method and colour."],
  [
    '<a href="/benchmarks/">Benchmarks</a>',
    "Size and speed next to the other lightboxes, and how it was measured.",
  ],
  ['<a href="/gestures/">Gestures</a>', "What fingers, trackpads, mice and keys do."],
])}
</section>`,
  };
}
