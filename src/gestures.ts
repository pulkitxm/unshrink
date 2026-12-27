import { clamp, type Point, rubber, type Size } from "./geometry.ts";
import { type Pose, rest, zoomAround } from "./pose.ts";
import type { Action, Options } from "./types.ts";

export interface Surface {
  dialog: HTMLDialogElement;
  stage: HTMLElement;
  count: number;
  viewport: () => Size;
  center: () => Point;
  pose: () => Pose;
  setPose: (pose: Pose) => void;
  position: () => number;
  track: () => number;
  setTrack: (track: number) => void;
  step: () => number;
  halt: () => void;
  settle: (pose: Pose, velocity?: Partial<Pose>, frequency?: number) => void;
  bounded: (pose: Pose, soft?: boolean) => Pose;
  maxScale: () => number;
  zoomTo: (scale: number, point?: Point, frequency?: number) => void;
  act: (action: Action, point: Point) => void;
  home: (changes: Partial<Pose>) => Pose;
  hits: (point: Point) => boolean;
  move: (delta: number, velocity?: number) => void;
  close: (velocity?: Partial<Pose>) => void;
  isClosing: () => boolean;
  openedAt: number;
  flag: (name: string, on?: boolean) => void;
}

type Mode = "swipe" | "drag" | "pan" | "pinch" | "quick";

interface Sample extends Point {
  time: number;
}

const tapDelay = 280;
const tapDistance = 30;
const longPress = 500;
const swipeDistance = 160;
const guardDuration = 350;
const velocityWindow = 100;
const zoomedScale = 1.01;
const panFrequency = 6;
const closeScale = 0.8;

export function bindGestures(surface: Surface, options: Options): () => void {
  const { dialog, stage, count } = surface;
  const {
    dragToClose = true,
    pinchToClose = true,
    wheelToZoom = false,
    keyboard = true,
    imageClick = "zoom",
    backdropClick = "close",
    tap: tapAction = "controls",
    doubleTap = "zoom",
  } = options;
  const swipes = count > 1 && options.swipe !== false;
  const { signal, abort } = controller();
  const pointers = new Map<number, Point>();
  let mode: Mode | undefined;
  let base = rest();
  let baseTrack = 0;
  let origin: Point = { x: 0, y: 0 };
  let spread = 0;
  let pinchFrom = 1;
  let samples: Sample[] = [];
  let pressedAt = 0;
  let quick = false;
  let lastTap: Sample | undefined;
  let tapTimer = 0;
  let wheelTimer = 0;
  let wheelTarget = 1;
  let wheelLocked = false;
  let wheelDistance = 0;

  const local = ({ x, y }: Point): Point => {
    const center = surface.center();
    return { x: x - center.x, y: y - center.y };
  };
  const centroid = (): Point => {
    const points = [...pointers.values()];
    const sum = points.reduce((a, b) => ({ x: a.x + b.x, y: a.y + b.y }), { x: 0, y: 0 });
    return { x: sum.x / points.length, y: sum.y / points.length };
  };
  const distance = (): number => {
    const [a, b] = [...pointers.values()];
    return a && b ? Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) : 0;
  };
  const anchor = (): void => {
    base = surface.pose();
    baseTrack = surface.track();
    origin = centroid();
    spread = distance();
    samples = [];
  };
  const recover = (velocity?: Partial<Pose>, frequency?: number): void => {
    const pose = surface.pose();
    const scale = clamp(pose.scale, 1, surface.maxScale());
    const focus = pointers.size > 0 ? local(centroid()) : local(origin);
    const target = surface.bounded(zoomAround(pose, focus, scale));
    surface.settle(surface.home({ x: target.x, y: target.y, scale }), velocity, frequency);
  };
  const velocity = (now: number): Point => {
    const recent = samples.filter(({ time }) => now - time < velocityWindow);
    const first = recent[0];
    const last = recent.at(-1);
    if (!(first && last) || last.time - first.time < 5) {
      return { x: 0, y: 0 };
    }
    const seconds = (last.time - first.time) / 1000;
    return { x: (last.x - first.x) / seconds, y: (last.y - first.y) / seconds };
  };
  const shifted = (): boolean => Math.abs(surface.track() - surface.position()) > 0.001;
  const decide = (delta: Point, touch: boolean): Mode | undefined => {
    if (quick) {
      return "quick";
    }
    if (shifted()) {
      return "swipe";
    }
    const horizontal = Math.abs(delta.x) > Math.abs(delta.y);
    if (base.scale > zoomedScale) {
      const pushed = surface.bounded({ ...base, x: base.x + delta.x });
      const atEdge = Math.abs(pushed.x - base.x) < 1;
      return touch && horizontal && atEdge && swipes ? "swipe" : "pan";
    }
    if (horizontal && swipes) {
      return "swipe";
    }
    return dragToClose ? "drag" : undefined;
  };

  const drag = (delta: Point): void => {
    const { height } = surface.viewport();
    const progress = Math.min(1, Math.abs(delta.y) / height);
    const moved = { ...base, x: base.x + delta.x, y: base.y + delta.y };
    const finger = local({ x: origin.x + delta.x, y: origin.y + delta.y });
    const pose = zoomAround(moved, finger, base.scale * (1 - progress * 0.45));
    surface.setPose({ ...pose, backdrop: Math.max(0, 1 - progress * 1.6) });
    surface.flag("dragging", progress > 0.02);
  };
  const pinch = (delta: Point): void => {
    const max = surface.maxScale();
    let scale = (base.scale * distance()) / spread;
    if (scale > max) {
      scale = max * (scale / max) ** 0.35;
    }
    const closing = pinchToClose && pinchFrom <= zoomedScale;
    if (scale < 1 && !closing) {
      scale **= 0.35;
    }
    const start = local(origin);
    const zoomed = zoomAround(base, start, scale);
    surface.setPose({
      ...zoomed,
      x: zoomed.x + delta.x,
      y: zoomed.y + delta.y,
      backdrop: closing && scale < 1 ? clamp((scale - 0.3) / 0.7, 0, 1) : 1,
    });
    surface.flag("dragging", closing && scale < 0.95);
  };
  const swipe = (delta: Point): void => {
    const track = baseTrack - delta.x / surface.step();
    const overflow = options.loop === false ? track - clamp(track, 0, count - 1) : 0;
    surface.setTrack(track - overflow + rubber(overflow, 1));
  };

  const onDown = (event: PointerEvent): void => {
    if (event.button > 0 || surface.isClosing() || pointers.size > 1) {
      return;
    }
    if (event.target instanceof Element && event.target.closest(".unshrink-content")) {
      return;
    }
    const point = { x: event.clientX, y: event.clientY };
    pointers.set(event.pointerId, point);
    stage.setPointerCapture(event.pointerId);
    surface.halt();
    surface.flag("moving", true);
    if (pointers.size === 2) {
      clearTimeout(tapTimer);
      quick = false;
      surface.setTrack(surface.position());
      pinchFrom = mode === "pinch" ? pinchFrom : surface.pose().scale;
      mode = "pinch";
    } else {
      mode = undefined;
      pressedAt = event.timeStamp;
      quick =
        event.pointerType !== "mouse" &&
        lastTap !== undefined &&
        event.timeStamp - lastTap.time < tapDelay &&
        Math.hypot(point.x - lastTap.x, point.y - lastTap.y) < tapDistance;
      if (quick) {
        clearTimeout(tapTimer);
      }
    }
    anchor();
  };

  const onMove = (event: PointerEvent): void => {
    if (!pointers.has(event.pointerId) || surface.isClosing()) {
      return;
    }
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const point = centroid();
    const delta = { x: point.x - origin.x, y: point.y - origin.y };
    if (!mode) {
      const touch = event.pointerType !== "mouse";
      if (Math.hypot(delta.x, delta.y) < (touch ? 8 : 4)) {
        return;
      }
      mode = decide(delta, touch);
      if (mode !== "quick") {
        origin = point;
      }
      surface.flag("grabbing", true);
      return;
    }
    samples.push({ ...point, time: event.timeStamp });
    if (mode === "pinch") {
      pinch(delta);
    } else if (mode === "swipe") {
      swipe(delta);
    } else if (mode === "drag") {
      drag(delta);
    } else if (mode === "pan") {
      surface.setPose(surface.bounded({ ...base, x: base.x + delta.x, y: base.y + delta.y }, true));
    } else {
      const scale = clamp(base.scale * Math.exp(delta.y / 180), 0.8, surface.maxScale() * 1.15);
      surface.setPose(zoomAround(base, local(origin), scale));
    }
  };

  const tap = (event: PointerEvent): void => {
    const point = { x: event.clientX, y: event.clientY };
    if (
      performance.now() - surface.openedAt < guardDuration ||
      event.timeStamp - pressedAt > longPress
    ) {
      recover();
      return;
    }
    if (event.pointerType === "mouse") {
      recover();
      surface.act(surface.hits(point) ? imageClick : backdropClick, local(point));
      return;
    }
    if (quick) {
      lastTap = undefined;
      surface.act(doubleTap, local(point));
      return;
    }
    lastTap = { ...point, time: event.timeStamp };
    tapTimer = window.setTimeout(() => surface.act(tapAction, local(point)), tapDelay);
    recover();
  };

  const releasePan = ({ x, y }: Point): void => {
    const pose = surface.pose();
    const glide = { ...pose, x: pose.x + x / panFrequency, y: pose.y + y / panFrequency };
    const target = surface.bounded(glide);
    const hitsEdge = target.x !== glide.x || target.y !== glide.y;
    surface.settle(
      surface.home({ x: target.x, y: target.y, scale: pose.scale }),
      { x, y },
      hitsEdge ? panFrequency * 2 : panFrequency,
    );
  };
  const releaseDrag = (speed: Point): void => {
    const travel = surface.pose().y - base.y;
    const projected = travel + speed.y * 0.12;
    if (Math.abs(projected) > surface.viewport().height * 0.13 && projected * travel >= 0) {
      surface.close(speed);
      return;
    }
    surface.flag("dragging", false);
    recover(speed);
  };
  const releaseSwipe = (speed: Point): void => {
    const step = surface.step();
    const travel = (surface.track() - surface.position()) * step - speed.x * 0.18;
    const enough = Math.abs(travel) > Math.min(step / 2, swipeDistance);
    surface.move(enough ? Math.sign(travel) : 0, -speed.x / step);
    recover();
  };

  const onUp = (event: PointerEvent): void => {
    if (!pointers.has(event.pointerId)) {
      return;
    }
    if (pointers.size > 1) {
      pointers.delete(event.pointerId);
      anchor();
      if (pinchToClose && pinchFrom <= zoomedScale && surface.pose().scale < closeScale) {
        pointers.clear();
        surface.close();
        return;
      }
      mode = "pan";
      return;
    }
    const speed = velocity(event.timeStamp);
    const finished = mode;
    pointers.delete(event.pointerId);
    mode = undefined;
    surface.flag("grabbing", false);
    if (surface.isClosing()) {
      return;
    }
    if (finished !== "swipe" && shifted()) {
      surface.move(0);
    }
    if (!finished) {
      if (event.type === "pointerup") {
        tap(event);
      } else {
        recover();
      }
      quick = false;
      return;
    }
    if (finished === "swipe") {
      releaseSwipe(speed);
    } else if (finished === "drag") {
      releaseDrag(event.type === "pointerup" ? speed : { x: 0, y: 0 });
    } else if (
      finished === "pan" &&
      surface.pose().scale === clamp(surface.pose().scale, 1, surface.maxScale())
    ) {
      releasePan(speed);
    } else {
      surface.flag("dragging", false);
      recover();
    }
    quick = false;
  };

  const onWheel = (event: WheelEvent): void => {
    event.preventDefault();
    if (pointers.size > 0 || surface.isClosing()) {
      return;
    }
    const unit = event.deltaMode === 1 ? 16 : 1;
    const deltaX = event.deltaX * unit;
    const deltaY = event.deltaY * unit;
    const fresh = wheelTimer === 0;
    clearTimeout(wheelTimer);
    wheelTimer = window.setTimeout(() => {
      wheelTimer = 0;
      wheelLocked = false;
      wheelDistance = 0;
    }, 120);
    const pose = surface.pose();
    if (event.ctrlKey || wheelToZoom) {
      wheelTarget = clamp(
        (fresh ? pose.scale : wheelTarget) * Math.exp(-clamp(deltaY, -50, 50) * 0.01),
        1,
        surface.maxScale(),
      );
      surface.zoomTo(wheelTarget, local({ x: event.clientX, y: event.clientY }), 40);
    } else if (pose.scale > zoomedScale) {
      surface.halt();
      surface.setPose(surface.bounded({ ...pose, x: pose.x - deltaX, y: pose.y - deltaY }));
    } else if (!wheelLocked && Math.abs(deltaX) > Math.abs(deltaY)) {
      wheelDistance += deltaX;
      if (Math.abs(wheelDistance) > 40) {
        wheelLocked = true;
        surface.move(Math.sign(wheelDistance));
      }
    }
  };

  let trackpadScale = 1;
  const onTrackpad = (event: Event): void => {
    event.preventDefault();
    if (pointers.size > 0 || surface.isClosing()) {
      return;
    }
    const { scale = 1, clientX = 0, clientY = 0 } = event as Event & Partial<TrackpadGesture>;
    if (event.type === "gesturestart") {
      trackpadScale = surface.pose().scale;
      return;
    }
    surface.zoomTo(
      clamp(trackpadScale * scale, 1, surface.maxScale()),
      local({ x: clientX, y: clientY }),
      60,
    );
  };

  const onKey = (event: KeyboardEvent): void => {
    if (event.metaKey || event.ctrlKey || event.altKey || surface.isClosing()) {
      return;
    }
    const target = event.target instanceof Element ? event.target : dialog;
    if (target.closest(".unshrink-content")) {
      return;
    }
    const pose = surface.pose();
    const pan = (y: number): void => {
      if (pose.scale > zoomedScale) {
        surface.settle(surface.bounded({ ...pose, y: pose.y + y }));
      }
    };
    const actions: Record<string, () => void> = {
      ArrowLeft: () => surface.move(-1),
      ArrowRight: () => surface.move(1),
      ArrowUp: () => pan(120),
      ArrowDown: () => pan(-120),
      "+": () => surface.zoomTo(pose.scale * 1.5),
      "=": () => surface.zoomTo(pose.scale * 1.5),
      "-": () => surface.zoomTo(pose.scale / 1.5),
      "0": () => surface.zoomTo(1),
      z: () => surface.act("zoom", { x: 0, y: 0 }),
      PageUp: () => surface.move(-1),
      PageDown: () => surface.move(1),
      Home: () => {},
      End: () => {},
    };
    const action = actions[event.key];
    if (action) {
      event.preventDefault();
      action();
    } else if (event.key === " " && !target.closest("button,a")) {
      event.preventDefault();
    }
  };

  stage.addEventListener("pointerdown", onDown, { signal });
  stage.addEventListener("pointermove", onMove, { signal });
  stage.addEventListener("pointerup", onUp, { signal });
  stage.addEventListener("pointercancel", onUp, { signal });
  stage.addEventListener("dragstart", (event) => event.preventDefault(), { signal });
  dialog.addEventListener("wheel", onWheel, { signal, passive: false });
  for (const type of ["gesturestart", "gesturechange", "gestureend"]) {
    dialog.addEventListener(type, onTrackpad, { signal, passive: false });
  }
  if (keyboard) {
    document.addEventListener("keydown", onKey, { signal });
  }
  return () => {
    clearTimeout(tapTimer);
    clearTimeout(wheelTimer);
    abort();
  };
}

interface TrackpadGesture {
  scale: number;
  clientX: number;
  clientY: number;
}

function controller(): { signal: AbortSignal; abort: () => void } {
  const source = new AbortController();
  return { signal: source.signal, abort: () => source.abort() };
}
