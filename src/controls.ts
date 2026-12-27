import type { Item, Labels, Options, Unshrink } from "./types.ts";

const icons = {
  close: "M6 6l12 12M18 6L6 18",
  previous: "M15 5l-7 7 7 7",
  next: "M9 5l7 7-7 7",
  zoom: "M4 11a7 7 0 1014 0 7 7 0 10-14 0M16 16l5 5M8 11h6M11 8v6",
  unzoom: "M4 11a7 7 0 1014 0 7 7 0 10-14 0M16 16l5 5M8 11h6",
  share: "M12 15V3M8 7l4-4 4 4M5 12v8h14v-8",
  download: "M12 3v12M8 11l4 4 4-4M5 20h14",
};

const defaultLabels: Labels = {
  viewer: "Image viewer",
  close: "Close",
  previous: "Previous image",
  next: "Next image",
  zoom: "Zoom",
  share: "Share",
  download: "Download",
  play: "Play slideshow",
  pause: "Pause slideshow",
  show: (index) => `Show image ${index + 1}`,
  error: "This image could not be loaded",
};

export function labelsFor(options: Options): Labels {
  return { ...defaultLabels, ...options.labels };
}

export function element(name: string): HTMLDivElement {
  const node = document.createElement("div");
  node.className = `unshrink-${name}`;
  return node;
}

export function button(
  name: string,
  label: string,
  icon: string,
  onClick: () => void,
): HTMLButtonElement {
  const node = document.createElement("button");
  node.type = "button";
  node.className = `unshrink-${name}`;
  node.title = label;
  node.setAttribute("aria-label", label);
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", icon);
  svg.append(path);
  node.append(svg);
  node.addEventListener("click", onClick);
  return node;
}

function download(item: Item | undefined): void {
  const link = document.createElement("a");
  link.href = item?.src ?? "";
  link.download = "";
  link.click();
}

function share(item: Item | undefined): void {
  navigator
    .share({
      title: item?.alt || document.title,
      url: new URL(item?.src ?? "", document.baseURI).href,
    })
    .catch(() => {});
}

export interface Controls {
  root: HTMLElement;
  tools: HTMLElement;
  update: (item: Item, index: number) => void;
  zoomed: (on: boolean) => void;
}

export function createControls(viewer: Unshrink, options: Options, count: number): Controls {
  const {
    counter = true,
    arrows = true,
    zoom = true,
    loop = true,
    captions = true,
    buttons = [],
  } = options;
  const labels = labelsFor(options);
  const touch = matchMedia("(hover:none) and (pointer:coarse)").matches;
  const canShare = "share" in navigator && (options.share ?? touch);
  const root = element("ui");
  const status = element("count");
  status.setAttribute("aria-live", "polite");
  const tools = element("tools");
  const caption = element("caption");
  const zoomButton = button("zoom", labels.zoom, icons.zoom, viewer.toggleZoom);
  const previous = button("previous", labels.previous, icons.previous, viewer.previous);
  const next = button("next", labels.next, icons.next, viewer.next);
  tools.append(
    ...buttons.map(({ label, icon, onClick }) =>
      button("custom", label, icon, () => onClick(viewer)),
    ),
  );
  if (canShare) {
    tools.append(button("share", labels.share, icons.share, () => share(viewer.item)));
  }
  if (options.download) {
    tools.append(button("download", labels.download, icons.download, () => download(viewer.item)));
  }
  if (zoom) {
    tools.append(zoomButton);
  }
  root.append(status, tools);
  if (captions) {
    root.prepend(caption);
  }
  if (arrows && count > 1) {
    root.append(previous, next);
  }
  root.append(button("close", labels.close, icons.close, viewer.close));
  return {
    root,
    tools,
    update: (item, index) => {
      status.textContent = counter && count > 1 ? `${index + 1} / ${count}` : "";
      caption.replaceChildren(
        item.caption instanceof Node ? item.caption.cloneNode(true) : (item.caption ?? ""),
      );
      zoomButton.hidden = Boolean(item.content);
      previous.setAttribute("aria-disabled", String(!loop && index === 0));
      next.setAttribute("aria-disabled", String(!loop && index === count - 1));
    },
    zoomed: (on) => {
      zoomButton.setAttribute("aria-pressed", String(on));
      zoomButton.querySelector("path")?.setAttribute("d", on ? icons.unzoom : icons.zoom);
    },
  };
}
