export interface Point {
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface Rect extends Point, Size {}

export interface Crop {
  frame: Rect;
  visible: Rect;
  radius: number;
}

const ratioTolerance = 0.02;
const edgeTolerance = 1.5;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function rubber(overflow: number, room: number): number {
  return Math.sign(overflow) * room * (1 - 1 / ((Math.abs(overflow) * 0.55) / room + 1));
}

export function rubberClamp(value: number, limit: number, room: number): number {
  const inside = clamp(value, -limit, limit);
  return inside + rubber(value - inside, room);
}

export function fit(natural: Size, area: Size): Size {
  const scale = Math.min(1, area.width / natural.width, area.height / natural.height);
  return { width: natural.width * scale, height: natural.height * scale };
}

export function intersect(a: Rect, b: Rect): Rect {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  return {
    x,
    y,
    width: Math.min(a.x + a.width, b.x + b.width) - x,
    height: Math.min(a.y + a.height, b.y + b.height) - y,
  };
}

function aligned(token: string | undefined, room: number): number {
  const value = Number.parseFloat(token ?? "");
  if (Number.isNaN(value)) {
    return room / 2;
  }
  return token?.endsWith("%") ? (room * value) / 100 : value;
}

export function placed(box: Rect, ratio: number, objectFit: string, position: string): Rect {
  if (objectFit === "fill") {
    return box;
  }
  const wide = box.width / box.height > ratio;
  const byWidth = objectFit === "cover" ? wide : !wide;
  const width = byWidth ? box.width : box.height * ratio;
  const height = byWidth ? box.width / ratio : box.height;
  const [horizontal, vertical] = position.split(" ");
  return {
    x: box.x + aligned(horizontal, box.width - width),
    y: box.y + aligned(vertical, box.height - height),
    width,
    height,
  };
}

function pixels(value: string): number {
  return Number.parseFloat(value) || 0;
}

function cornerRadius(style: CSSStyleDeclaration, box: Rect): number {
  const value = style.borderTopLeftRadius;
  const size = Math.min(box.width, box.height);
  return Math.min(value.endsWith("%") ? (pixels(value) / 100) * size : pixels(value), size / 2);
}

function contentBox(style: CSSStyleDeclaration, box: Rect): Rect {
  const left = pixels(style.borderLeftWidth) + pixels(style.paddingLeft);
  const right = pixels(style.borderRightWidth) + pixels(style.paddingRight);
  const top = pixels(style.borderTopWidth) + pixels(style.paddingTop);
  const bottom = pixels(style.borderBottomWidth) + pixels(style.paddingBottom);
  return {
    x: box.x + left,
    y: box.y + top,
    width: box.width - left - right,
    height: box.height - top - bottom,
  };
}

export function measure(element: Element, ratio: number, viewport: Size): Crop | undefined {
  const outer = element.getBoundingClientRect();
  const style = getComputedStyle(element);
  const box = contentBox(style, outer);
  if (!(box.width > 0 && box.height > 0)) {
    return;
  }
  const inset = box.x - outer.x;
  let radius = Math.max(0, cornerRadius(style, outer) - inset);
  let frame = placed(box, ratio, "cover", "50% 50%");
  if (element instanceof HTMLImageElement && element.naturalWidth) {
    const ownRatio = element.naturalWidth / element.naturalHeight;
    if (Math.abs(ownRatio / ratio - 1) < ratioTolerance) {
      const objectFit = style.objectFit === "scale-down" ? "contain" : style.objectFit;
      frame = placed(box, ratio, objectFit, style.objectPosition);
    }
  }
  let visible = intersect(frame, box);
  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    if (parent === document.body || parent === document.documentElement) {
      break;
    }
    const parentStyle = getComputedStyle(parent);
    if (parentStyle.overflowX === "visible" && parentStyle.overflowY === "visible") {
      continue;
    }
    const bounds = parent.getBoundingClientRect();
    visible = intersect(visible, bounds);
    if (
      Math.abs(visible.x - bounds.x) < edgeTolerance &&
      Math.abs(visible.y - bounds.y) < edgeTolerance
    ) {
      radius = Math.max(radius, cornerRadius(parentStyle, bounds));
    }
  }
  const shown = intersect(visible, { x: 0, y: 0, ...viewport });
  if (shown.width <= 0 || shown.height <= 0) {
    return;
  }
  return { frame, visible, radius };
}
