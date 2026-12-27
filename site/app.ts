import { type Unshrink, unshrink } from "../src/index.ts";

const root = document.documentElement;
document.querySelector("[data-theme-toggle]")?.addEventListener("click", () => {
  const light = matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
  const next = (root.dataset.theme ?? light) === "light" ? "dark" : "light";
  root.dataset.theme = next;
  localStorage.setItem("theme", next);
});

function choose(selector: string, onChoose: (tab: HTMLButtonElement) => void): void {
  const tabs = [...document.querySelectorAll<HTMLButtonElement>(selector)];
  for (const tab of tabs) {
    tab.addEventListener("click", () => {
      for (const other of tabs) {
        other.setAttribute("aria-pressed", String(other === tab));
      }
      onChoose(tab);
    });
  }
}

const command = document.querySelector("[data-command]");
choose("[data-install]", (tab) => {
  if (command) {
    command.textContent = tab.dataset.install ?? "";
  }
});

for (const button of document.querySelectorAll<HTMLButtonElement>("[data-copy]")) {
  button.addEventListener("click", async () => {
    const source = document.querySelector(button.dataset.copy ?? "");
    try {
      await navigator.clipboard.writeText(source?.textContent ?? "");
      button.textContent = "Copied";
    } catch {
      if (source) {
        getSelection()?.selectAllChildren(source);
      }
      button.textContent = "Selected";
    }
    setTimeout(() => {
      button.textContent = "Copy";
    }, 1400);
  });
}

let gallery: Unshrink = unshrink("[data-demo] .gallery a", {
  backdrop: "ambient",
  thumbnails: true,
});
choose("[data-backdrop]", ({ dataset }) => {
  gallery.destroy();
  gallery = unshrink("[data-demo] .gallery a", {
    backdrop: dataset.backdrop ?? "dark",
    controlStyle: dataset.backdrop === "glass" ? "glass" : "solid",
    thumbnails: true,
  });
});
