import { amount, chart, results, sizes, standings, summary, table, work } from "./results.ts";
import { type Page, repository, rows, snippet } from "./shell.ts";

const commands = `git clone ${repository}
cd unshrink
bun install
bun install --cwd bench
bunx playwright install chromium
bun run bench`;

export async function benchmarks(): Promise<Page> {
  const { leads, trails } = standings();
  const verdicts = [
    ["Where unshrink leads", leads],
    ["Where others are ahead", trails],
  ] as const;
  return {
    path: "/benchmarks/",
    title: "unshrink benchmarks: size and speed next to other lightboxes",
    description: `Download size and main thread work of ${amount} image lightboxes on the same page, with every raw sample.`,
    body: `<section class="wrap page-head">
<h1>Measured against the others</h1>
<p>${amount.replace(/^./, (letter) => letter.toUpperCase())} lightboxes, the same page and the same eight pictures, set up the way each one's own guide recommends. ${summary()} Lower is better in every chart.</p>
</section>
<section class="wrap" aria-labelledby="charts-title"><h2 class="sr-only" id="charts-title">Charts</h2><div class="charts">${[...sizes, ...work].map(chart).join("")}</div></section>
<section class="wrap section" aria-labelledby="verdict-title">
<div class="section-head"><h2 id="verdict-title">How unshrink does</h2><p>Its opening and closing include animating the crop, so the picture leaves and returns to exactly the part you can see on the page.</p></div>
<div class="groups">${verdicts
      .filter(([, list]) => list.length > 0)
      .map(([title, list]) => `<div><h3>${title}</h3>${rows(list)}</div>`)
      .join("")}</div>
</section>
<section class="wrap section" aria-labelledby="table-title">
<div class="section-head"><h2 id="table-title">Every result</h2><p>Medians, with the best of each column in bold. Check the licence too, not all of them are free for every use.</p></div>
${table()}
</section>
<section class="wrap section" aria-labelledby="method-title">
<div class="section-head"><h2 id="method-title">How it is measured</h2>
<p>Each library is bundled and minified by Bun, then used with a real mouse and keyboard in headless Chromium ${results.chromium} at 1280 by 800, on a processor slowed ${results.slowdown} times.</p>
<p>Every number is the median of ${results.rounds} runs in rotating order on ${Bun.escapeHTML(results.machine)}, ${results.measuredAt}. Work counts everything the main thread does, including loading the viewer when a library loads it late.</p>
<p>Numbers move with the machine, so compare them with each other. <a href="${repository}/blob/main/bench/samples.json">Every raw sample</a> and <a href="${repository}/tree/main/bench">the benchmark itself</a> are in the repository.</p></div>
<p class="lead-in">Run it on your own machine:</p>
${await snippet("run", commands, "sh")}
</section>`,
  };
}
