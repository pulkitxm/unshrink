import type { Item, Options } from "./types.ts";

function thumbnail(element: Element): HTMLImageElement | undefined {
  if (element instanceof HTMLImageElement) {
    return element;
  }
  return element.querySelector<HTMLImageElement>("img:not([aria-hidden])") ?? undefined;
}

function fromElement(element: Element): Item {
  const image = thumbnail(element);
  const data = element instanceof HTMLElement ? element.dataset : {};
  const link = element instanceof HTMLAnchorElement ? element.href : undefined;
  return {
    src: data.src ?? link ?? (image?.currentSrc || image?.src),
    srcset: data.srcset ?? (element === image ? image.srcset : undefined),
    width: Number(data.width) || undefined,
    height: Number(data.height) || undefined,
    alt: image?.alt,
    caption:
      data.caption ??
      element.closest("figure")?.querySelector("figcaption")?.textContent?.trim() ??
      undefined,
    thumb: image ?? element,
  };
}

export function toItems(targets: readonly (Element | Item)[], customize: Options["item"]): Item[] {
  return targets.map((target) => {
    if (!(target instanceof Element)) {
      return target;
    }
    const item = fromElement(target);
    return customize ? customize(target, item) : item;
  });
}
