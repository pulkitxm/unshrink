import { clamp, type Point } from "./geometry.ts";
import type { Surface } from "./gestures.ts";

export type Glide = "swipe" | "drag" | "pan";

export interface Moves {
  busy: () => boolean;
  begin: (point: Point) => void;
  decide: (delta: Point) => Glide | undefined;
  swipe: (delta: Point) => void;
  drag: (delta: Point) => void;
  pinch: (scale: number, point: Point) => void;
  releaseSwipe: (speed: Point) => void;
  releaseDrag: (speed: Point) => void;
  releasePinch: () => void;
  recover: () => void;
}

interface TrackpadGesture {
  scale: number;
  clientX: number;
  clientY: number;
}

const pause = 140;
const decideDistance = 4;
const fallingEvents = 3;
const risingEvents = 2;
const flickSpeed = 300;
const notchZoom = 1.3;
const mouseTick = 120;
const lineHeight = 16;
const pinchedShut = 0.6;

function isNotched(event: WheelEvent): boolean {
  const {
    deltaMode,
    wheelDeltaX = 0,
    wheelDeltaY = 0,
  } = event as WheelEvent & {
    wheelDeltaX?: number;
    wheelDeltaY?: number;
  };
  const ticks = Math.abs(wheelDeltaY || wheelDeltaX);
  return deltaMode === 1 || (ticks > 0 && ticks % mouseTick === 0);
}

function absorbGlide(): void {
  const source = new AbortController();
  const options = { capture: true, passive: false, signal: source.signal };
  let timer = 0;
  const hold = (event?: Event): void => {
    event?.preventDefault();
    clearTimeout(timer);
    timer = window.setTimeout(() => source.abort(), pause);
  };
  addEventListener("wheel", hold, options);
  addEventListener("gesturechange", hold, options);
  hold();
}

export function bindWheel(
  surface: Surface,
  moves: Moves,
  wheelToZoom: boolean,
  signal: AbortSignal,
): () => void {
  const { dialog } = surface;
  let timer = 0;
  let kind: "mouse" | "scroll" | "pinch" | undefined;
  let glide: Glide | undefined;
  let decided = false;
  let released = false;
  let travel: Point = { x: 0, y: 0 };
  let speed: Point = { x: 0, y: 0 };
  let last = 0;
  let lastTime = 0;
  let falling = 0;
  let rising = 0;
  let pinchScale = 1;
  let controlHeld = false;
  let gesturing = false;

  const local = (event: { clientX: number; clientY: number }): Point => {
    const center = surface.center();
    return { x: event.clientX - center.x, y: event.clientY - center.y };
  };
  const closeWith = (release: () => void): void => {
    release();
    if (surface.isClosing()) {
      absorbGlide();
    }
  };
  const release = (velocity: Point): void => {
    if (released) {
      return;
    }
    released = true;
    if (glide === "swipe") {
      moves.releaseSwipe(velocity);
    } else if (glide === "drag") {
      closeWith(() => moves.releaseDrag(velocity));
    } else if (decided) {
      moves.recover();
    }
  };
  const end = (): void => {
    clearTimeout(timer);
    timer = 0;
    if (surface.isClosing()) {
      kind = undefined;
      return;
    }
    if (kind === "pinch") {
      closeWith(moves.releasePinch);
    } else if (kind === "scroll") {
      release({ x: 0, y: 0 });
    }
    kind = undefined;
  };
  const beginScroll = (event: WheelEvent): void => {
    glide = undefined;
    decided = false;
    released = false;
    travel = { x: 0, y: 0 };
    last = 0;
    lastTime = event.timeStamp;
    falling = 0;
    rising = 0;
  };

  const beginPinch = (point: Point): void => {
    surface.halt();
    moves.begin(point);
    if (surface.track() !== surface.position()) {
      surface.move(0);
    }
    surface.flag("moving", true);
    surface.flag("held", true);
    pinchScale = surface.pose().scale;
  };
  const pinch = (scale: number, event: { clientX: number; clientY: number }): void => {
    pinchScale = clamp(scale, 0.2, surface.maxScale() * 2);
    moves.pinch(pinchScale, local(event));
  };

  const scroll = (event: WheelEvent, delta: Point): void => {
    const size = Math.hypot(delta.x, delta.y);
    const against = delta.x * travel.x + delta.y * travel.y < 0;
    if (released) {
      rising = size > last * 1.1 + 1 ? rising + 1 : 0;
      last = size;
      if (rising < risingEvents && !(against && size >= decideDistance)) {
        return;
      }
      beginScroll(event);
    }
    const elapsed = clamp(event.timeStamp - lastTime, 8, 50) / 1000;
    lastTime = event.timeStamp;
    speed = { x: delta.x / elapsed, y: delta.y / elapsed };
    falling = size < last ? falling + 1 : 0;
    last = size;
    travel = { x: travel.x + delta.x, y: travel.y + delta.y };
    if (!decided) {
      if (Math.hypot(travel.x, travel.y) < decideDistance) {
        return;
      }
      decided = true;
      surface.halt();
      moves.begin({ x: event.clientX, y: event.clientY });
      glide = moves.decide(travel);
      surface.flag("moving", true);
      surface.flag("held", true);
    }
    if (glide === "pan") {
      const pose = surface.pose();
      surface.setPose(surface.bounded({ ...pose, x: pose.x + delta.x, y: pose.y + delta.y }));
      return;
    }
    if (glide === "swipe") {
      moves.swipe(travel);
    } else if (glide === "drag") {
      moves.drag(travel);
    }
    const flung = falling >= fallingEvents && size / elapsed > flickSpeed;
    if (flung || (glide === "swipe" && Math.abs(travel.x) > surface.step() / 2)) {
      release(speed);
    }
  };

  const notch = (event: WheelEvent, delta: Point): void => {
    const direction = Math.sign(delta.x || delta.y);
    if (Math.abs(delta.x) > Math.abs(delta.y)) {
      if (!released) {
        released = true;
        surface.move(-direction);
      }
      return;
    }
    if (event.ctrlKey || event.metaKey || wheelToZoom) {
      const factor = direction > 0 ? notchZoom : 1 / notchZoom;
      surface.zoomTo(surface.pose().scale * factor, local(event));
    } else if (surface.pose().scale > 1) {
      surface.settle(surface.bounded({ ...surface.pose(), y: surface.pose().y + direction * 100 }));
    }
  };

  const onWheel = (event: WheelEvent): void => {
    event.preventDefault();
    if (moves.busy() || surface.isClosing() || gesturing) {
      return;
    }
    const unit = event.deltaMode === 1 ? lineHeight : 1;
    const delta = { x: -event.deltaX * unit, y: -event.deltaY * unit };
    const thumbs = event.target instanceof Element && event.target.closest(".unshrink-thumbs");
    if (thumbs && !event.ctrlKey) {
      thumbs.scrollLeft -= Math.abs(delta.x) > Math.abs(delta.y) ? delta.x : delta.y;
      return;
    }
    const pinched = event.ctrlKey && !controlHeld;
    const next = pinched
      ? "pinch"
      : isNotched(event) && kind !== "scroll" && kind !== "pinch"
        ? "mouse"
        : event.ctrlKey || event.metaKey
          ? "pinch"
          : "scroll";
    if (next !== kind) {
      end();
      kind = next;
      beginScroll(event);
      if (next === "pinch") {
        beginPinch({ x: event.clientX, y: event.clientY });
      }
    }
    clearTimeout(timer);
    timer = window.setTimeout(end, pause);
    if (next === "mouse") {
      notch(event, delta);
    } else if (next === "pinch") {
      pinch(pinchScale * Math.exp(clamp(delta.y, -50, 50) / 100), event);
      if (pinchScale < pinchedShut) {
        end();
      }
    } else {
      scroll(event, delta);
    }
  };

  let gestureScale = 1;
  const onGesture = (event: Event): void => {
    event.preventDefault();
    const { scale = 1, clientX = 0, clientY = 0 } = event as Event & Partial<TrackpadGesture>;
    if (event.type === "gesturestart" && !moves.busy() && !surface.isClosing()) {
      end();
      gesturing = true;
      kind = "pinch";
      beginPinch({ x: clientX, y: clientY });
      gestureScale = pinchScale;
    } else if (gesturing && event.type === "gesturechange" && !surface.isClosing()) {
      pinch(gestureScale * scale, { clientX, clientY });
    } else if (gesturing && event.type === "gestureend") {
      gesturing = false;
      end();
    }
  };

  dialog.addEventListener("wheel", onWheel, { signal, passive: false });
  for (const type of ["gesturestart", "gesturechange", "gestureend"]) {
    dialog.addEventListener(type, onGesture, { signal, passive: false });
  }
  const onControl = ({ key, type }: KeyboardEvent): void => {
    if (key === "Control") {
      controlHeld = type === "keydown";
    }
  };
  addEventListener("keydown", onControl, { signal, capture: true });
  addEventListener("keyup", onControl, { signal, capture: true });
  return () => {
    clearTimeout(timer);
    timer = 0;
    kind = undefined;
    gesturing = false;
  };
}
