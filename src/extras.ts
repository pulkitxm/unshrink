import type { button as createButton } from "./controls.ts";
import { looks } from "./looks.ts";
import type { Item, Labels, Options, Unshrink } from "./types.ts";

export interface ExtrasContext {
  viewer: Unshrink;
  dialog: HTMLDialogElement;
  backdrop: HTMLElement;
  root: HTMLElement;
  tools: HTMLElement;
  items: readonly Item[];
  options: Options;
  labels: Labels;
  button: typeof createButton;
  injectStyles: (css: string) => void;
}

export interface Extras {
  update: (index: number) => void;
  destroy: () => void;
}

const icons = { play: "M8 5l11 7-11 7z", pause: "M9 5v14M15 5v14" };
const defaultInterval = 4000;
const lensMap =
  "<svg xmlns='http://www.w3.org/2000/svg' width='48' height='48'><defs><linearGradient id='x'><stop stop-color='#f00'/><stop offset='1' stop-color='#000'/></linearGradient><linearGradient id='y' x2='0' y2='1'><stop stop-color='#0f0'/><stop offset='1' stop-color='#000'/></linearGradient><filter id='b'><feGaussianBlur stdDeviation='5'/></filter></defs><rect width='48' height='48' fill='url(#x)'/><rect width='48' height='48' fill='url(#y)' style='mix-blend-mode:screen'/><circle cx='24' cy='24' r='15' fill='#808000' filter='url(#b)'/></svg>";

function svg(name: string, attributes: Record<string, string>): SVGElement {
  const node = document.createElementNS("http://www.w3.org/2000/svg", name);
  for (const [key, value] of Object.entries(attributes)) {
    node.setAttribute(key, value);
  }
  return node;
}

function addLens(dialog: HTMLDialogElement): void {
  if (!("userAgentData" in navigator)) {
    return;
  }
  const root = svg("svg", {
    class: "unshrink-lens",
    width: "0",
    height: "0",
    "aria-hidden": "true",
  });
  const filter = svg("filter", {
    id: "unshrink-lens",
    x: "0",
    y: "0",
    width: "1",
    height: "1",
    "color-interpolation-filters": "sRGB",
  });
  filter.append(
    svg("feImage", {
      href: `data:image/svg+xml,${encodeURIComponent(lensMap)}`,
      width: "48",
      height: "48",
      result: "map",
      preserveAspectRatio: "none",
    }),
    svg("feDisplacementMap", {
      in: "SourceGraphic",
      in2: "map",
      scale: "26",
      xChannelSelector: "R",
      yChannelSelector: "G",
    }),
  );
  root.append(filter);
  dialog.append(root);
  dialog.classList.add("unshrink-refract");
}

function ambient({ backdrop, items }: ExtrasContext): (index: number) => void {
  const paint = (index: number): void => {
    const { thumb } = items[index] ?? {};
    const canvas = document.createElement("canvas");
    canvas.width = 16;
    canvas.height = 16;
    if (thumb instanceof HTMLImageElement && thumb.naturalWidth) {
      canvas.getContext("2d")?.drawImage(thumb, 0, 0, 16, 16);
    }
    const [previous] = backdrop.children;
    backdrop.append(canvas);
    const fade = canvas.animate({ opacity: [0, 1] }, 350);
    fade.onfinish = () => previous?.remove();
  };
  return paint;
}

function thumbnails({ viewer, root, items, labels }: ExtrasContext): (index: number) => void {
  const strip = document.createElement("div");
  strip.className = "unshrink-thumbs";
  const nodes = items.map((item, index) => {
    const node = document.createElement("button");
    node.type = "button";
    node.setAttribute("aria-label", labels.show(index));
    const image = new Image();
    image.loading = "lazy";
    image.decoding = "async";
    image.alt = "";
    image.src =
      (item.thumb instanceof HTMLImageElement && item.thumb.currentSrc) || (item.src ?? "");
    node.append(image);
    node.addEventListener("click", () => viewer.go(index));
    return node;
  });
  strip.append(...nodes);
  root.append(strip);
  root.classList.add("unshrink-with-thumbs");
  return (index) => {
    for (const [position, node] of nodes.entries()) {
      node.setAttribute("aria-current", String(position === index));
    }
    const node = nodes[index];
    if (node) {
      const left = node.offsetLeft - (strip.clientWidth - node.offsetWidth) / 2;
      strip.scrollTo({ left, behavior: "smooth" });
    }
  };
}

function slideshow({ viewer, dialog, tools, options, labels, button }: ExtrasContext): Extras {
  const interval = options.slideshow || defaultInterval;
  let timer = 0;
  let playing = false;
  const arm = (): void => {
    clearTimeout(timer);
    if (playing) {
      timer = window.setTimeout(tick, interval);
    }
  };
  const tick = (): void => {
    const busy = document.hidden || dialog.matches(".unshrink-zoomed,.unshrink-moving");
    if (!busy) {
      viewer.next();
    }
    arm();
  };
  const toggle = button("play", labels.play, icons.play, () => play(!playing));
  const play = (on: boolean): void => {
    playing = on;
    const label = on ? labels.pause : labels.play;
    toggle.title = label;
    toggle.setAttribute("aria-label", label);
    toggle.querySelector("path")?.setAttribute("d", on ? icons.pause : icons.play);
    arm();
  };
  tools.prepend(toggle);
  play(Boolean(options.autoplay) && !matchMedia("(prefers-reduced-motion: reduce)").matches);
  return { update: arm, destroy: () => clearTimeout(timer) };
}

function hideWhenIdle(dialog: HTMLDialogElement, delay: number): Extras {
  let timer = 0;
  const wake = (): void => {
    dialog.classList.remove("unshrink-idle");
    clearTimeout(timer);
    timer = window.setTimeout(() => dialog.classList.add("unshrink-idle"), delay);
  };
  for (const type of ["pointermove", "pointerdown", "keydown", "focusin"]) {
    dialog.addEventListener(type, wake, { passive: true });
  }
  wake();
  return { update: () => {}, destroy: () => clearTimeout(timer) };
}

export function createExtras(context: ExtrasContext): Extras {
  const { options, dialog, items } = context;
  context.injectStyles(looks);
  const parts: Extras[] = [];
  const idle = (): void => {};
  if (options.controlStyle === "glass") {
    addLens(dialog);
  }
  if (options.backdrop === "ambient") {
    parts.push({ update: ambient(context), destroy: idle });
  }
  if (options.thumbnails && items.length > 1) {
    parts.push({ update: thumbnails(context), destroy: idle });
  }
  if ((options.slideshow || options.autoplay) && items.length > 1) {
    parts.push(slideshow(context));
  }
  if (options.hideControlsAfter) {
    parts.push(hideWhenIdle(dialog, options.hideControlsAfter));
  }
  return {
    update: (index) => {
      for (const part of parts) {
        part.update(index);
      }
    },
    destroy: () => {
      for (const part of parts) {
        part.destroy();
      }
    },
  };
}
