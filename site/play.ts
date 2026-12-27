import { type Options, unshrink } from "../src/index.ts";

type Value = string | number | boolean;

const form = document.querySelector("form") as HTMLFormElement;
const output = document.querySelector("[data-code]") as HTMLElement;
const custom = document.querySelector("[data-custom]") as HTMLElement;
const colour = custom.querySelector("input") as HTMLInputElement;
const kinds: [string, RegExp][] = [
  ["string", /^"/],
  ["keyword", /^(import|from)$/],
  ["constant", /^(true|false|[\d.]+)$/],
  ["function", /^unshrink$/],
];

function read(field: Element): Value | undefined {
  if (field instanceof HTMLSelectElement) {
    if (field.value === "custom") {
      return colour.value;
    }
    return "number" in field.dataset ? Number(field.value) || undefined : field.value;
  }
  if (field instanceof HTMLInputElement) {
    return field.type === "checkbox" ? field.checked : Number(field.value);
  }
  return;
}

function chosen(): Record<string, Value> {
  const options: Record<string, Value> = {};
  for (const field of form.querySelectorAll<HTMLInputElement | HTMLSelectElement>("[name]")) {
    const value = read(field);
    if (value !== undefined && String(value) !== field.dataset.start) {
      options[field.name] = value;
    }
  }
  return options;
}

function write(options: Record<string, Value>): void {
  const lines = Object.entries(options).map(
    ([name, value]) => `  ${name}: ${JSON.stringify(value)},\n`,
  );
  const settings = lines.length > 0 ? `, {\n${lines.join("")}}` : "";
  const code = `import { unshrink } from "unshrink";\n\nunshrink(".gallery a"${settings});`;
  output.replaceChildren(
    ...code
      .split(/("[^"]*"|\bimport\b|\bfrom\b|\btrue\b|\bfalse\b|\b[\d.]+\b|^unshrink\b)/m)
      .map((part) => {
        const kind = kinds.find(([, pattern]) => pattern.test(part))?.[0];
        return kind
          ? Object.assign(document.createElement("span"), { className: kind, textContent: part })
          : part;
      }),
  );
}

let viewer = unshrink(".gallery a");

function apply(): void {
  const options = chosen();
  custom.hidden = (form.elements.namedItem("backdrop") as HTMLSelectElement).value !== "custom";
  for (const shown of form.querySelectorAll("output")) {
    const { value } = form.elements.namedItem(shown.dataset.value ?? "") as HTMLInputElement;
    shown.textContent = value;
  }
  write(options);
  viewer.destroy();
  viewer = unshrink(".gallery a", options as Options);
}

form.addEventListener("input", apply);
form.addEventListener("submit", (event) => event.preventDefault());
document.querySelector("[data-try]")?.addEventListener("click", () => viewer.open(0));
document.querySelector("[data-reset]")?.addEventListener("click", () => {
  form.reset();
  apply();
});
apply();
