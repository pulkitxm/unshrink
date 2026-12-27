import results from "../bench/results.json";

export { results };

type Entry = (typeof results)["libraries"][number];
type Metric = keyof Entry["results"];

interface Measure {
  metric: Metric;
  title: string;
  note: string;
  column: string;
  doing: string;
  format: (value: number) => string;
}

export const kilobytes = (bytes: number): string => `${(bytes / 1000).toFixed(1)} KB`;
const milliseconds = (value: number): string => `${Math.round(value)} ms`;
const words = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
export const amount = words[results.libraries.length] ?? String(results.libraries.length);
const together = new Intl.ListFormat("en-GB", { type: "conjunction" });
const median = (entry: Entry, metric: Metric): number => entry.results[metric].median;

export const sizes: readonly Measure[] = [
  {
    metric: "initialBytes",
    title: "What every visitor downloads",
    note: "Script and styles on page load, before anyone touches a picture. Gzipped.",
    column: "On page load",
    doing: "loading the page",
    format: kilobytes,
  },
  {
    metric: "totalBytes",
    title: "What it takes to open a picture",
    note: "Everything loaded once the viewer is open. Gzipped.",
    column: "Once open",
    doing: "having the viewer open",
    format: kilobytes,
  },
];

export const work: readonly Measure[] = [
  {
    metric: "open",
    title: "Work to open",
    note: "Main thread time from just before the click to a second after it.",
    column: "Open",
    doing: "opening",
    format: milliseconds,
  },
  {
    metric: "next",
    title: "Work to change picture",
    note: "The second after pressing the right arrow key.",
    column: "Next",
    doing: "changing picture",
    format: milliseconds,
  },
  {
    metric: "close",
    title: "Work to close",
    note: "The second after pressing Escape.",
    column: "Close",
    doing: "closing",
    format: milliseconds,
  },
  {
    metric: "response",
    title: "Slowest response",
    note: "The longest wait between a click or key and the next frame.",
    column: "Response",
    doing: "answering a click or key",
    format: milliseconds,
  },
];

const own = results.libraries.find(({ id }) => id === "unshrink") as Entry;
const others = results.libraries.filter((entry) => entry !== own);
export const ownSize = kilobytes(median(own, "initialBytes"));

const shown = ({ metric, format }: Measure, entry: Entry): string => format(median(entry, metric));
const ahead = (measure: Measure): Entry[] =>
  others
    .filter(
      (entry) =>
        median(entry, measure.metric) < median(own, measure.metric) &&
        shown(measure, entry) !== shown(measure, own),
    )
    .sort((a, b) => median(a, measure.metric) - median(b, measure.metric));

const isSmallest = sizes.every((measure) => ahead(measure).length === 0);

export function summary(): string {
  const slower = work.filter((measure) => ahead(measure).length > 0);
  const size = isSmallest
    ? `unshrink is the lightest of the ${amount}, before and after a picture opens.`
    : "unshrink is not the lightest of them all.";
  const speed =
    slower.length > 0
      ? `Some of the others do less work when ${together.format(slower.map(({ doing }) => doing))}.`
      : "It also does the least work.";
  return `${size} ${speed}`;
}

export function standings(): { leads: [string, string][]; trails: [string, string][] } {
  const leads: [string, string][] = [];
  const trails: [string, string][] = [];
  for (const measure of [...sizes, ...work]) {
    const faster = ahead(measure);
    const value = shown(measure, own);
    if (faster.length > 0) {
      const names = faster.map((entry) => `${entry.name} (${shown(measure, entry)})`);
      trails.push([measure.title, `${value}. Ahead of it: ${together.format(names)}.`]);
      continue;
    }
    const [second] = others.toSorted(
      (a, b) => median(a, measure.metric) - median(b, measure.metric),
    );
    const closest = second ? ` The closest is ${second.name}, with ${shown(measure, second)}.` : "";
    leads.push([measure.title, `${value}.${closest}`]);
  }
  return { leads, trails };
}

export function chart(measure: Measure): string {
  const { metric, title, note } = measure;
  const entries = results.libraries.toSorted((a, b) => median(a, metric) - median(b, metric));
  const most = Math.max(...entries.map((entry) => median(entry, metric)));
  const list = entries
    .map((entry) => {
      const width = Math.max(0.5, (median(entry, metric) / most) * 100).toFixed(1);
      return `<li${entry === own ? ' class="own"' : ""}><span>${entry.name}</span><i style="width:${width}%"></i><b>${shown(measure, entry)}</b></li>`;
    })
    .join("");
  return `<div class="chart"><h3>${title}</h3><p>${note}</p><ul class="bars">${list}</ul></div>`;
}

export function table(): string {
  const measures = [...sizes, ...work];
  const best = measures.map((measure) =>
    measure.format(Math.min(...results.libraries.map((entry) => median(entry, measure.metric)))),
  );
  const head = measures.map(({ column }) => `<th scope="col">${column}</th>`).join("");
  const body = results.libraries
    .map((entry) => {
      const cells = measures
        .map((measure, at) => {
          const text = shown(measure, entry);
          return `<td${text === best[at] ? ' class="best"' : ""}>${text}</td>`;
        })
        .join("");
      return `<tr${entry === own ? ' class="own-row"' : ""}><th scope="row">${entry.name} ${entry.version}</th>${cells}<td>${entry.license}</td></tr>`;
    })
    .join("");
  return `<div class="scroll results" tabindex="0" role="region" aria-label="All results"><table><thead><tr><th scope="col">Library</th>${head}<th scope="col">Licence</th></tr></thead><tbody>${body}</tbody></table></div>`;
}
