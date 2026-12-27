import { copyButton, gallery, type Page } from "./shell.ts";

type Field =
  | { name: string; label: string; choices: readonly (readonly [string, string])[]; number?: true }
  | {
      name: string;
      label: string;
      range: readonly [number, number, number];
      start: number;
      unit?: string;
    }
  | { name: string; label: string; on: boolean };

const named = (...values: string[]): [string, string][] => values.map((value) => [value, value]);
const seconds = (...values: number[]): [string, string][] => [
  ["", "off"],
  ...values.map((value): [string, string] => [String(value * 1000), `${value} s`]),
];
const actions = ["zoom", "close", "next", "controls", "none"];
const first = (value: string): [string, string][] =>
  named(value, ...actions.filter((action) => action !== value));

const groups: [string, Field[]][] = [
  [
    "Look",
    [
      {
        name: "backdrop",
        label: "Backdrop",
        choices: [
          ...named("dark", "light", "blur", "glass", "ambient"),
          ["custom", "your own colour"],
        ],
      },
      { name: "controlStyle", label: "Buttons", choices: named("solid", "glass", "plain") },
      { name: "radius", label: "Corner radius", range: [0, 48, 4], start: 0, unit: " px" },
    ],
  ],
  [
    "Movement",
    [
      { name: "animation", label: "Opening", choices: named("zoom", "fade", "none") },
      { name: "transition", label: "Between pictures", choices: named("slide", "fade", "none") },
      { name: "duration", label: "Duration", range: [0, 1500, 20], start: 420, unit: " ms" },
      { name: "bounce", label: "Bounce", range: [0, 0.6, 0.1], start: 0 },
    ],
  ],
  [
    "Gallery",
    [
      { name: "thumbnails", label: "Thumbnails", on: false },
      { name: "captions", label: "Captions", on: true },
      { name: "counter", label: "Counter", on: true },
      { name: "arrows", label: "Arrows", on: true },
      { name: "download", label: "Download button", on: false },
      { name: "loop", label: "Loop", on: true },
      { name: "slideshow", label: "Slideshow", choices: seconds(2, 4, 8), number: true },
      {
        name: "hideControlsAfter",
        label: "Hide controls after",
        choices: seconds(1, 2, 4),
        number: true,
      },
    ],
  ],
  [
    "Clicks and wheel",
    [
      { name: "imageClick", label: "Click the picture", choices: first("zoom") },
      { name: "backdropClick", label: "Click beside it", choices: first("close") },
      { name: "tap", label: "Tap", choices: first("controls") },
      { name: "doubleTap", label: "Double tap", choices: first("zoom") },
      { name: "wheelToZoom", label: "Wheel zooms", on: true },
    ],
  ],
];

function control(field: Field): string {
  const { name, label } = field;
  if ("on" in field) {
    return `<label class="field"><span>${label}</span><input type="checkbox" name="${name}" data-start="${field.on}"${field.on ? " checked" : ""}></label>`;
  }
  if ("range" in field) {
    const [min, max, step] = field.range;
    const { start, unit = "" } = field;
    return `<label class="field range"><span>${label}</span><span><output data-value="${name}">${start}</output>${unit}</span><input type="range" name="${name}" min="${min}" max="${max}" step="${step}" value="${start}" data-start="${start}"></label>`;
  }
  const choices = field.choices
    .map(([value, text]) => `<option value="${value}">${text}</option>`)
    .join("");
  const select = `<label class="field"><span>${label}</span><select name="${name}" data-start="${field.choices[0]?.[0]}"${field.number ? " data-number" : ""}>${choices}</select></label>`;
  return name === "backdrop"
    ? `${select}<label class="field" data-custom hidden><span>Colour</span><input type="color" value="#4a0e1f"></label>`
    : select;
}

export const playground: Page = {
  path: "/playground/",
  title: "unshrink playground: try every option live",
  description:
    "Change the backdrop, buttons, movement and click actions of unshrink, try them on a live gallery and copy the code.",
  playground: true,
  body: `<section class="wrap page-head">
<h1>Playground</h1>
<p>Change anything, open a picture to feel it, then copy the code. Only what differs from the defaults ends up in it.</p>
</section>
<div class="wrap playground">
<div class="result">
<div class="panel demo">${gallery(true)}</div>
<div class="panel snippet"><pre class="live" tabindex="0"><code data-code></code></pre>${copyButton("[data-code]")}</div>
</div>
<form data-options autocomplete="off">
${groups.map(([title, fields]) => `<fieldset><legend>${title}</legend>${fields.map(control).join("")}</fieldset>`).join("")}
<div class="actions"><button class="button primary" type="button" data-try>Open a picture</button><button class="button" type="button" data-reset>Reset</button></div>
</form>
</div>`,
};
