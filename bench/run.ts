import { cpus } from "node:os";
import { gzipSync } from "node:zlib";
import { type CDPSession, chromium, type Page } from "@playwright/test";

const libraries = {
  unshrink: { name: "unshrink", license: "MIT" },
  photoswipe: { name: "PhotoSwipe", license: "MIT" },
  viewerjs: { name: "Viewer.js", license: "MIT" },
  glightbox: { name: "GLightbox", license: "MIT" },
  lightgallery: { name: "lightGallery", license: "GPL or paid" },
  fancybox: { name: "Fancybox", license: "Paid for commercial use" },
};
type Library = keyof typeof libraries;
type Sample = Record<string, number>;

const packages: Record<Library, string> = {
  unshrink: "unshrink",
  photoswipe: "photoswipe",
  viewerjs: "viewerjs",
  glightbox: "glightbox",
  lightgallery: "lightgallery",
  fancybox: "@fancyapps/ui",
};
const rounds = Number(process.env.ROUNDS ?? 15);
const slowdown = 4;
const actionTime = 1000;
const idleTime = 1500;
const pictures: [string, number, number][] = [
  ["dawn", 2400, 1600],
  ["fjord", 2400, 1600],
  ["dune", 1600, 2200],
  ["pine", 2400, 1350],
  ["night", 1800, 1800],
  ["coral", 2400, 1000],
  ["mist", 1500, 2100],
  ["ember", 2400, 1600],
];

const files = new Map<string, Uint8Array<ArrayBuffer>>();
const ids = Object.keys(libraries) as Library[];
const pages = new Map<string, string>();

function pageFor(id: string, styled: boolean): string {
  const links = pictures
    .map(
      ([name, width, height]) =>
        `<a href="/images/${name}.webp" data-width="${width}" data-height="${height}" data-pswp-width="${width}" data-pswp-height="${height}"><img src="/images/${name}-small.webp" alt="${name}"></a>`,
    )
    .join("");
  const style = styled ? `<link rel="stylesheet" href="/${id}/${id}.css">` : "";
  return `<!doctype html><html lang="en"><meta name="viewport" content="width=device-width"><title>${id}</title>${style}<style>body{margin:0}#gallery{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;padding:24px}#gallery a{display:block}#gallery img{display:block;width:100%;aspect-ratio:1;object-fit:cover}</style><div id="gallery">${links}</div><script type="module" src="/${id}/${id}.js"></script></html>`;
}

for (const id of ["none", ...ids]) {
  const { outputs } = await Bun.build({
    entrypoints: [`${import.meta.dir}/apps/${id}.ts`],
    splitting: true,
    minify: true,
    target: "browser",
  });
  for (const output of outputs) {
    files.set(
      `/${id}/${output.path.replace(/^\.\//, "")}`,
      new Uint8Array(await output.arrayBuffer()),
    );
  }
  pages.set(`/${id}/`, pageFor(id, files.has(`/${id}/${id}.css`)));
}

const server = Bun.serve({
  port: 0,
  fetch(request) {
    const { pathname } = new URL(request.url);
    const page = pages.get(pathname);
    if (page) {
      return new Response(page, { headers: { "content-type": "text/html" } });
    }
    if (pathname.startsWith("/images/")) {
      return new Response(Bun.file(`${import.meta.dir}/../demo${pathname}`));
    }
    const bytes = files.get(pathname);
    const type = pathname.endsWith(".css") ? "text/css" : "text/javascript";
    return bytes
      ? new Response(bytes, { headers: { "content-type": type } })
      : new Response("", { status: 404 });
  },
});

async function metrics(session: CDPSession): Promise<Sample> {
  const { metrics: list } = await session.send("Performance.getMetrics");
  return Object.fromEntries(list.map(({ name, value }) => [name, value]));
}

async function work(session: CDPSession, action: () => Promise<void>): Promise<number> {
  const before = await metrics(session);
  await action();
  const after = await metrics(session);
  return ((after.TaskDuration ?? 0) - (before.TaskDuration ?? 0)) * 1000;
}

function covered(page: Page): Promise<boolean> {
  return page.evaluate(
    () => !document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.closest("#gallery"),
  );
}

const browser = await chromium.launch({ headless: true });

async function measure(id: string): Promise<Sample> {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  const session = await context.newCDPSession(page);
  const loaded = new Set<string>();
  page.on("response", (response) => {
    const { pathname } = new URL(response.url());
    if (files.has(pathname)) {
      loaded.add(pathname);
    }
  });
  const bytes = (): number =>
    [...loaded].reduce(
      (sum, path) => sum + gzipSync(files.get(path) ?? new Uint8Array(), { level: 9 }).length,
      0,
    );
  await page.addInitScript(() => {
    const slow: number[] = [];
    Object.assign(globalThis, { slow });
    new PerformanceObserver((list) => {
      slow.push(...list.getEntries().map(({ duration }) => duration));
    }).observe({ type: "event", durationThreshold: 16, buffered: true } as PerformanceObserverInit);
  });
  await session.send("Performance.enable");
  await session.send("Emulation.setCPUThrottlingRate", { rate: slowdown });
  const sample: Sample = {};
  sample.load = await work(session, async () => {
    await page.goto(`${server.url}${id}/`, { waitUntil: "load" });
    await page.waitForTimeout(500);
  });
  sample.initialBytes = bytes();
  sample.initialRequests = loaded.size;
  if (id !== "none") {
    const box = await page.locator("#gallery a").nth(1).boundingBox();
    const x = (box?.x ?? 0) + (box?.width ?? 0) / 2;
    const y = (box?.y ?? 0) + (box?.height ?? 0) / 2;
    sample.open = await work(session, async () => {
      await page.mouse.move(x, y);
      await page.waitForTimeout(80);
      await page.mouse.click(x, y);
      await page.waitForTimeout(actionTime);
    });
    if (!(await covered(page))) {
      throw new Error(`${id} did not open`);
    }
    sample.totalBytes = bytes();
    sample.idle = await work(session, () => page.waitForTimeout(idleTime));
    sample.next = await work(session, async () => {
      await page.keyboard.press("ArrowRight");
      await page.waitForTimeout(actionTime);
    });
    sample.close = await work(session, async () => {
      await page.keyboard.press("Escape");
      await page.waitForTimeout(actionTime);
    });
    if (await covered(page)) {
      throw new Error(`${id} did not close`);
    }
    sample.response = await page.evaluate(() =>
      Math.max(16, ...(globalThis as unknown as { slow: number[] }).slow),
    );
  }
  await context.close();
  return sample;
}

function quantile(values: readonly number[], part: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  const at = (sorted.length - 1) * part;
  const low = sorted[Math.floor(at)] ?? 0;
  return low + ((sorted[Math.ceil(at)] ?? low) - low) * (at % 1);
}

const samples = Object.fromEntries(["none", ...ids].map((id) => [id, [] as Sample[]]));
await measure("none");
for (let round = 0; round < rounds; round += 1) {
  const order = ["none", ...ids];
  const start = round % order.length;
  for (const id of [...order.slice(start), ...order.slice(0, start)]) {
    samples[id]?.push(await measure(id));
  }
}

const summarize = (id: string): Record<string, { median: number; low: number; high: number }> =>
  Object.fromEntries(
    Object.keys(samples[id]?.[0] ?? {}).map((key) => {
      const values = (samples[id] ?? []).map((sample) => sample[key] ?? 0);
      const round = (part: number): number => Math.round(quantile(values, part) * 10) / 10;
      return [key, { median: round(0.5), low: round(0.25), high: round(0.75) }];
    }),
  );
const versionOf = async (id: Library): Promise<string> => {
  const path = id === "unshrink" ? ".." : `node_modules/${packages[id]}`;
  return (await Bun.file(`${import.meta.dir}/${path}/package.json`).json()).version;
};
const results = {
  measuredAt: new Date().toISOString().slice(0, 10),
  chromium: browser.version(),
  machine: `${process.env.GITHUB_ACTIONS ? "GitHub Actions, " : ""}${cpus()[0]?.model.trim()}, ${cpus().length} cores`,
  slowdown,
  rounds,
  emptyPage: summarize("none"),
  libraries: await Promise.all(
    ids.map(async (id) => ({
      id,
      ...libraries[id],
      version: await versionOf(id),
      results: summarize(id),
    })),
  ),
};
await browser.close();
server.stop(true);
await Bun.write(`${import.meta.dir}/results.json`, `${JSON.stringify(results, null, 2)}\n`);
await Bun.write(`${import.meta.dir}/samples.json`, `${JSON.stringify(samples)}\n`);
console.table(
  results.libraries.map(({ name, results: values }) => ({
    name,
    ...Object.fromEntries(Object.entries(values).map(([key, value]) => [key, value.median])),
  })),
);
