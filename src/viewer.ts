import { button, type Controls, createControls, element, labelsFor } from "./controls.ts";
import { type Crop, clamp, fit, measure, type Point, rubberClamp, type Size } from "./geometry.ts";
import type { Surface } from "./gestures.ts";
import { toItems } from "./items.ts";
import { animate, type Part } from "./motion.ts";
import { clipPath, cropPose, isCropped, mix, type Pose, rest, zoomAround } from "./pose.ts";
import { injectStyles } from "./styles.ts";
import type { Action, Item, Options, Padding, Unshrink } from "./types.ts";

interface Slide {
  position: number;
  item: Item;
  frame: HTMLElement;
  natural: Size;
  size: Size;
  center: Point;
  pose: Pose;
  image: HTMLImageElement | undefined;
  loading: boolean;
  loaded: Promise<boolean> | undefined;
  shown: boolean;
  speed: Partial<Pose>;
  stop: () => Pose;
}

export interface Session {
  dialog: HTMLDialogElement;
  index: () => number;
  item: () => Item;
  move: (delta: number) => void;
  zoomTo: (scale: number) => void;
  toggleZoom: () => void;
  close: () => void;
  finish: () => void;
}

interface SessionEvents {
  onChange: () => void;
  onFinish: () => void;
}

const defaultGap = 24;
const restSpan = 10_000;
const presets = ["dark", "light", "blur", "glass", "ambient"];
const roomySize = 600;
const roomyPadding = 64;
const contentSize = { width: 1280, height: 720 };
const placeholderWait = 150;
const instant = 1e6;
const trackFrequency = 17;
const zoomFrequency = 20;
const settleFrequency = 22;
const cropSteps = 6;

function defaultPadding(width: number, height: number): Padding {
  const value = Math.min(width, height) >= roomySize ? roomyPadding : 0;
  return { top: value, right: value, bottom: value, left: value };
}

function wantsExtras(options: Options): boolean {
  return Boolean(
    presets.indexOf(options.backdrop ?? "") > 0 ||
      (options.controlStyle ?? "solid") !== "solid" ||
      options.thumbnails ||
      options.slideshow ||
      options.autoplay ||
      options.hideControlsAfter,
  );
}

function readyThumb(item: Item): HTMLImageElement | undefined {
  const { thumb } = item;
  return thumb instanceof HTMLImageElement && thumb.naturalWidth > 0 ? thumb : undefined;
}

function wait(milliseconds: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}

let gestures: Promise<typeof import("./gestures.ts") | undefined> | undefined;
let extrasModule: typeof import("./extras.ts") | undefined;

export async function prepare(options: Options): Promise<void> {
  injectStyles();
  gestures ??= import("./gestures.ts").catch(() => {
    gestures = undefined;
    return undefined;
  });
  if (wantsExtras(options)) {
    extrasModule ??= await import("./extras.ts").catch(() => undefined);
  }
}

export function openSession(
  viewer: Unshrink,
  targets: readonly (Element | Item)[],
  start: number,
  options: Options,
  events: SessionEvents,
): Session {
  const {
    animation = "zoom",
    transition = "slide",
    backdrop: look = "dark",
    controlStyle = "solid",
    duration = 420,
    bounce = 0,
    gap = defaultGap,
    loop = true,
    preload = true,
    padding = defaultPadding,
    radius = 0,
  } = options;
  const items = toItems(targets, options.item);
  const count = items.length;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const frequency = animation === "none" || duration <= 0 ? instant : restSpan / duration;
  const spring = reduced ? 0 : clamp(bounce, 0, 0.6);
  const touch = matchMedia("(hover:none) and (pointer:coarse)").matches;
  const captioned = options.captions !== false && items.some(({ caption }) => caption);
  const morphs = animation === "zoom" && !reduced;
  const slides = new Map<number, Slide>();
  const labels = labelsFor(options);
  const home = (changes?: Partial<Pose>): Pose => rest({ radius, ...changes });
  let current = start;
  let track = start;
  const { clientWidth, clientHeight } = document.documentElement;
  let viewport: Size = { width: clientWidth, height: clientHeight };
  let stopTrack = (): number => track;
  let restoreThumb = (): void => {};
  let closing = false;
  let finished = false;
  let zoomed = false;
  let opened = (): void => {};
  const settledOpen = new Promise<void>((resolve) => {
    opened = resolve;
  });

  const dialog = document.createElement("dialog");
  dialog.className = `unshrink ${options.className ?? ""}`.trim();
  dialog.tabIndex = -1;
  dialog.setAttribute("aria-label", labels.viewer);
  dialog.dataset.controls = controlStyle;
  const backdrop = element("bg");
  const stage = element("stage");
  const strip = element("strip");
  stage.append(strip);
  if (presets.includes(look)) {
    dialog.dataset.backdrop = look;
  } else {
    backdrop.style.background = look;
  }
  const flag = (name: string, on?: boolean): void => {
    dialog.classList.toggle(`unshrink-${name}`, on);
  };

  let trackMoving = false;
  let slideMoving = false;
  const showMoving = (): void => {
    flag("held", false);
    flag("moving", trackMoving || slideMoving);
  };

  const wrap = (position: number): number => ((position % count) + count) % count;
  const itemAt = (position: number): Item => items[wrap(position)] ?? {};
  const step = (): number => viewport.width + gap;
  const active = (): Slide => slides.get(current) ?? createSlide(current);

  const transformOf = ({ x, y, scale }: Pose): string => `translate(${x}px,${y}px) scale(${scale})`;
  const trackTransform = (value: number): string => `translate(${-value * step()}px)`;

  const paint = ({ pose, frame, position }: Slide): void => {
    frame.style.transform = transformOf(pose);
    frame.style.clipPath = isCropped(pose) ? clipPath(pose) : "";
    frame.style.opacity = String(clamp(pose.opacity, 0, 1));
    if (position !== current) {
      return;
    }
    backdrop.style.opacity = String(clamp(pose.backdrop, 0, 1));
    const isZoomed = pose.scale > 1.01;
    if (isZoomed !== zoomed && !closing) {
      zoomed = isZoomed;
      flag("zoomed", zoomed);
      controls.zoomed(zoomed);
    }
  };

  const layout = (slide: Slide): void => {
    const { width, height } = viewport;
    const edges =
      typeof padding === "number"
        ? { top: padding, right: padding, bottom: padding, left: padding }
        : { ...padding(width, height) };
    if (options.thumbnails && count > 1) {
      const room = touch ? 144 : 92;
      const safe = Number.parseFloat(getComputedStyle(controls.root).paddingBottom) || 0;
      edges.bottom = Math.max(edges.bottom, room + safe + (captioned ? 28 : 0));
      edges.top = Math.max(edges.top, touch && height > width ? 72 : 0);
    }
    const area = {
      width: Math.max(1, width - edges.left - edges.right),
      height: Math.max(1, height - edges.top - edges.bottom),
    };
    slide.size = fit(slide.natural, area);
    slide.center = { x: edges.left + area.width / 2, y: edges.top + area.height / 2 };
    Object.assign(slide.frame.style, {
      width: `${slide.size.width}px`,
      height: `${slide.size.height}px`,
      left: `${slide.position * step() + slide.center.x - slide.size.width / 2}px`,
      top: `${slide.center.y - slide.size.height / 2}px`,
    });
  };

  const sharpen = (slide: Slide): void => {
    if (slide.image?.srcset) {
      const wanted = Math.ceil(slide.size.width * slide.pose.scale);
      if (wanted > (Number.parseFloat(slide.image.sizes) || 0)) {
        slide.image.sizes = `${wanted}px`;
      }
    }
  };

  const setLoading = (slide: Slide, loading: boolean): void => {
    slide.loading = loading;
    if (slide.position === current) {
      flag("loading", loading);
    }
  };

  const adopt = (slide: Slide): void => {
    const { item, natural, image } = slide;
    const measured = { width: image?.naturalWidth ?? 0, height: image?.naturalHeight ?? 0 };
    const declared = item.width && item.height ? { width: item.width, height: item.height } : null;
    const actual = item.srcset && declared ? declared : measured;
    if (!(actual.width && actual.height) || closing) {
      return;
    }
    const before = slide.size.width * slide.pose.scale;
    if (natural.width !== actual.width || natural.height !== actual.height) {
      slide.natural = actual;
      layout(slide);
      const after = slide.size.width * slide.pose.scale;
      if (Math.abs(after - before) > 1 && slide.pose.scale === 1) {
        slide.pose = { ...slide.pose, scale: before / slide.size.width };
        settle(slide, home());
        return;
      }
    }
    paint(slide);
  };

  const fetchImage = (slide: Slide): Promise<boolean> => {
    const { item, frame } = slide;
    const placeholder = frame.querySelector("img");
    const url = new URL(item.src ?? "", document.baseURI).href;
    if (placeholder?.src === url && !item.srcset) {
      slide.image = placeholder;
      placeholder.alt = item.alt ?? "";
      return Promise.resolve(true);
    }
    const image = new Image();
    slide.image = image;
    image.alt = item.alt ?? "";
    image.decoding = "async";
    image.fetchPriority = slide.position === current ? "high" : "low";
    const loaded = new Promise<boolean>((resolve) => {
      image.onload = () => resolve(true);
      image.onerror = () => resolve(false);
    });
    if (item.srcset) {
      image.srcset = item.srcset;
      sharpen(slide);
    }
    image.src = url;
    return loaded;
  };

  const load = async (slide: Slide): Promise<void> => {
    if (slide.loaded || slide.item.content) {
      return;
    }
    slide.loaded = fetchImage(slide);
    if (await slide.loaded) {
      await settledOpen;
      adopt(slide);
    }
  };

  const show = async (slide: Slide | undefined): Promise<void> => {
    if (!slide || slide.shown || slide.item.content) {
      return;
    }
    slide.shown = true;
    load(slide);
    const { frame, image } = slide;
    const placeholder = frame.querySelector("img");
    if (!image || image === placeholder) {
      return;
    }
    setLoading(slide, true);
    const succeeded = await slide.loaded;
    if (succeeded) {
      await image.decode().catch(() => {});
    }
    await settledOpen;
    setLoading(slide, false);
    if (!succeeded) {
      const message = element("error");
      message.setAttribute("role", "alert");
      message.textContent = labels.error;
      frame.replaceChildren(message);
      return;
    }
    frame.append(image);
    requestAnimationFrame(() => requestAnimationFrame(() => placeholder?.remove()));
  };

  const naturalOf = (item: Item): Size => {
    const thumb = readyThumb(item);
    if (item.width && item.height) {
      return { width: item.width, height: item.height };
    }
    if (item.content) {
      return contentSize;
    }
    if (thumb) {
      const enlarge = 1e4 / thumb.naturalWidth;
      return { width: thumb.naturalWidth * enlarge, height: thumb.naturalHeight * enlarge };
    }
    return { ...viewport };
  };

  function createSlide(position: number): Slide {
    const item = itemAt(position);
    const frame = element("frame");
    const thumb = readyThumb(item);
    const slide: Slide = {
      position,
      item,
      frame,
      natural: naturalOf(item),
      size: { width: 1, height: 1 },
      center: { x: 0, y: 0 },
      pose: home(),
      image: undefined,
      loading: false,
      loaded: undefined,
      shown: false,
      speed: {},
      stop: () => slide.pose,
    };
    if (item.content) {
      frame.classList.add("unshrink-content");
      frame.append(typeof item.content === "function" ? item.content() : item.content);
    } else if (thumb) {
      const placeholder = new Image();
      placeholder.crossOrigin = thumb.crossOrigin;
      placeholder.decoding = "sync";
      placeholder.alt = "";
      placeholder.src = thumb.currentSrc || thumb.src;
      frame.append(placeholder);
    }
    slides.set(position, slide);
    layout(slide);
    strip.append(frame);
    paint(slide);
    return slide;
  }

  const fill = (): void => {
    for (const position of [current, current - 1, current + 1]) {
      const reachable = loop ? count > 1 : position >= 0 && position < count;
      if (!slides.has(position) && (position === current || reachable)) {
        createSlide(position);
      }
    }
    for (const [position, { frame, loading }] of slides) {
      frame.toggleAttribute("inert", position !== current);
      if (position === current) {
        flag("loading", loading);
      }
    }
  };

  const prune = (): void => {
    for (const [position, slide] of slides) {
      if (Math.abs(position - current) > 1) {
        slide.stop();
        slide.frame.remove();
        slides.delete(position);
      } else if (position !== current) {
        slide.stop();
        slide.pose = home();
        paint(slide);
      }
    }
  };

  const conceal = (): void => {
    restoreThumb();
    restoreThumb = () => {};
    const { thumb } = itemAt(current);
    if (!morphs || !(thumb instanceof HTMLElement || thumb instanceof SVGElement)) {
      return;
    }
    const { visibility, transition } = thumb.style;
    thumb.style.transition = "none";
    thumb.style.visibility = "hidden";
    restoreThumb = () => {
      thumb.style.visibility = visibility;
      thumb.getBoundingClientRect();
      thumb.style.transition = transition;
    };
  };

  function settle(
    slide: Slide,
    target: Pose,
    speed?: Partial<Pose>,
    pace = settleFrequency,
    onRest?: () => void,
    springiness = 0,
  ): void {
    const { frame } = slide;
    const from = slide.stop();
    const carried = speed ?? slide.speed;
    slide.speed = {};
    const between = (steps: number, frameAt: (pose: Pose) => Keyframe): Keyframe[] =>
      Array.from({ length: steps + 1 }, (_, index) => frameAt(mix(from, target, index / steps)));
    const parts: Part[] = [[frame, between(1, (pose) => ({ transform: transformOf(pose) }))]];
    if (from.opacity !== target.opacity) {
      parts.push([frame, between(1, ({ opacity }) => ({ opacity }))]);
    }
    if (from.backdrop !== target.backdrop && slide.position === current) {
      parts.push([backdrop, between(1, (pose) => ({ opacity: pose.backdrop }))]);
    }
    if (isCropped(from) || isCropped(target)) {
      parts.push([frame, between(cropSteps, (pose) => ({ clipPath: clipPath(pose) }))]);
    }
    const x = target.x - from.x;
    const y = target.y - from.y;
    const along = (x * (carried.x ?? 0) + y * (carried.y ?? 0)) / (x * x + y * y || 1);
    slide.pose = target;
    paint(slide);
    slideMoving = true;
    showMoving();
    const stop = animate(parts, pace, along, springiness, () => {
      slide.stop = () => slide.pose;
      slideMoving = false;
      showMoving();
      sharpen(slide);
      onRest?.();
    });
    slide.stop = () => {
      const motion = stop();
      slide.pose = mix(from, target, motion.progress);
      slide.speed = { x: x * motion.speed, y: y * motion.speed };
      slide.stop = () => {
        slide.speed = {};
        return slide.pose;
      };
      paint(slide);
      return slide.pose;
    };
  }

  const thumbCrop = (item: Item): Crop | undefined => {
    const { thumb } = item;
    if (
      !(morphs && thumb?.isConnected) ||
      (thumb instanceof HTMLImageElement && !readyThumb(item))
    ) {
      return;
    }
    const { width, height } = naturalOf(item);
    return measure(thumb, width / height, viewport);
  };
  const heroPose = (slide: Slide, crop: Crop | undefined): Pose | undefined =>
    crop && cropPose(crop, slide.size, slide.center);

  const bounded = (pose: Pose, soft = false): Pose => {
    const { size, center } = active();
    const axis = (value: number, length: number, room: number, middle: number): number => {
      const limit = Math.max(0, (length * pose.scale - room) / 2);
      const shift = limit > 0 ? room / 2 - middle : 0;
      return (
        shift +
        (soft ? rubberClamp(value - shift, limit, room) : clamp(value - shift, -limit, limit))
      );
    };
    return {
      ...pose,
      x: axis(pose.x, size.width, viewport.width, center.x),
      y: axis(pose.y, size.height, viewport.height, center.y),
    };
  };

  const naturalScale = (): number => {
    const { natural, size } = active();
    return natural.width / size.width;
  };
  const maxScale = (): number =>
    active().item.content ? 1 : (options.maxZoom ?? clamp(naturalScale() * 1.5, 4, 12));
  const tapScale = (): number =>
    Math.min(options.tapZoom ?? clamp(naturalScale(), 2, 3), maxScale());

  const zoomTo = (scale: number, point: Point = { x: 0, y: 0 }, pace = zoomFrequency): void => {
    const slide = active();
    const target = bounded(zoomAround(slide.pose, point, clamp(scale, 1, maxScale())));
    settle(slide, home({ x: target.x, y: target.y, scale: target.scale }), undefined, pace);
  };
  const toggleZoom = (point?: Point): void =>
    zoomTo(active().pose.scale > 1.01 ? 1 : tapScale(), point);

  const act = (action: Action, point: Point): void => {
    if (typeof action === "function") {
      action(viewer);
    } else if (action === "zoom" && !active().item.content) {
      toggleZoom(point);
    } else if (action === "close") {
      close();
    } else if (action === "next") {
      move(1);
    } else if (action === "controls") {
      flag("bare");
    }
  };

  const loadNearby = (): void => {
    show(active());
    if (!preload) {
      return;
    }
    settledOpen.then(() => {
      for (const slide of slides.values()) {
        load(slide);
      }
    });
  };

  const move = (delta: number, velocity = 0): void => {
    if (closing) {
      return;
    }
    const target = loop && count > 1 ? current + delta : clamp(current + delta, 0, count - 1);
    const from = stopTrack();
    const previous = slides.get(current);
    const glides = transition === "slide" || velocity !== 0 || Math.abs(from - current) > 0.001;
    if (target !== current) {
      track = Math.abs(target - current) > 1 ? target - Math.sign(delta) : from;
      current = target;
      fill();
      conceal();
      loadNearby();
      controls.update(itemAt(current), wrap(current));
      extras?.update(wrap(current));
      events.onChange();
      if (!glides) {
        setTrack(current);
        if (transition === "fade") {
          crossfade(previous);
        }
        return;
      }
    } else {
      track = from;
    }
    const start = track;
    const distance = current - start;
    setTrack(current);
    trackMoving = true;
    showMoving();
    const stop = animate(
      [[strip, [start, current].map((value) => ({ transform: trackTransform(value) }))]],
      reduced ? instant : trackFrequency,
      velocity / (distance || 1),
      0,
      () => {
        stopTrack = () => track;
        trackMoving = false;
        showMoving();
        prune();
      },
    );
    stopTrack = () => {
      stopTrack = () => track;
      trackMoving = false;
      setTrack(start + distance * stop().progress);
      return track;
    };
  };

  const crossfade = (previous: Slide | undefined): void => {
    if (previous) {
      previous.stop();
      previous.pose = { ...previous.pose, x: (current - previous.position) * step() };
      settle(previous, { ...previous.pose, opacity: 0 }, {}, trackFrequency, prune);
    }
    const slide = active();
    slide.stop();
    slide.pose = home({ opacity: 0 });
    settle(slide, home(), {}, trackFrequency);
  };

  const setTrack = (value: number): void => {
    track = value;
    if (value !== current) {
      show(slides.get(current + Math.sign(value - current)));
    }
    strip.style.transform = trackTransform(value);
  };

  const hideFocusRing = (): void => {
    const { activeElement } = document;
    if (fromKeyboard || !(activeElement instanceof HTMLElement)) {
      return;
    }
    if (activeElement.matches(":focus-visible")) {
      activeElement.blur();
      activeElement.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
    }
    if (activeElement.matches(":focus-visible")) {
      activeElement.blur();
    }
  };

  const finish = (): void => {
    if (finished) {
      return;
    }
    finished = true;
    closing = true;
    stopTrack();
    for (const slide of slides.values()) {
      slide.stop();
    }
    opened();
    unbind();
    document.removeEventListener("keydown", onKey);
    extras?.destroy();
    resizes.disconnect();
    removeEventListener("popstate", onPopState);
    restoreThumb();
    dialog.close();
    dialog.remove();
    hideFocusRing();
    if (inHistory) {
      history.back();
    }
    events.onFinish();
  };

  const close = (speed: Partial<Pose> = {}): void => {
    if (closing) {
      return;
    }
    closing = true;
    flag("on", false);
    flag("loading", false);
    stopTrack();
    const slide = active();
    const held = slide.stop();
    slide.pose = { ...held, x: held.x + (current - track) * step() };
    setTrack(current);
    for (const other of slides.values()) {
      if (other !== slide) {
        other.stop();
        other.frame.style.visibility = "hidden";
      }
    }
    const { pose } = slide;
    const away = home({
      x: pose.x,
      y: pose.y + Math.sign(speed.y ?? 0) * 80,
      scale: reduced ? pose.scale : pose.scale * 0.92,
      backdrop: 0,
      opacity: 0,
    });
    const target = heroPose(slide, thumbCrop(slide.item));
    if (!target) {
      restoreThumb();
      restoreThumb = () => {};
    }
    settle(slide, target ?? away, target ? speed : {}, frequency, finish);
  };

  const surface: Surface = {
    dialog,
    stage,
    count,
    flag,
    bounded,
    maxScale,
    step,
    move,
    close,
    zoomTo,
    act,
    home,
    setTrack,
    openedAt: performance.now(),
    viewport: () => viewport,
    center: () => active().center,
    pose: () => active().pose,
    position: () => current,
    track: () => track,
    isClosing: () => closing,
    setPose: (pose) => {
      const slide = active();
      slide.pose = pose;
      paint(slide);
    },
    settle: (pose, speed, pace) => settle(active(), pose, speed, pace),
    halt: () => {
      active().stop();
      stopTrack();
      opened();
    },
    hits: ({ x, y }) => {
      const box = active().frame.getBoundingClientRect();
      return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
    },
  };

  const onKey = (event: KeyboardEvent): void => {
    const { key, target } = event;
    const inside = (selector: string): boolean =>
      target instanceof Element && target.closest(selector) !== null;
    if (event.metaKey || event.ctrlKey || event.altKey || closing || inside(".unshrink-content")) {
      return;
    }
    const { pose } = active();
    if (key === "ArrowLeft" || key === "PageUp") {
      move(-1);
    } else if (key === "ArrowRight" || key === "PageDown") {
      move(1);
    } else if (key === "ArrowUp" || key === "ArrowDown") {
      if (pose.scale > 1.01) {
        settle(active(), bounded({ ...pose, y: pose.y + (key === "ArrowUp" ? 120 : -120) }));
      }
    } else if (key === "+" || key === "=") {
      zoomTo(pose.scale * 1.5);
    } else if (key === "-") {
      zoomTo(pose.scale / 1.5);
    } else if (key === "0") {
      zoomTo(1);
    } else if (key === "z") {
      act("zoom", { x: 0, y: 0 });
    } else if (key !== "Home" && key !== "End" && (key !== " " || inside("button,a"))) {
      return;
    }
    event.preventDefault();
  };

  const resize = (): void => {
    const { clientWidth: width, clientHeight: height } = dialog;
    if (closing || (width === viewport.width && height === viewport.height)) {
      return;
    }
    viewport = { width, height };
    setTrack(stopTrack());
    setTrack(current);
    for (const slide of slides.values()) {
      slide.stop();
      slide.pose = home();
      layout(slide);
      paint(slide);
    }
    opened();
  };

  let unbind = (): void => {};
  let inHistory = false;
  const onPopState = (): void => {
    inHistory = false;
    close();
  };

  const controls: Controls = createControls(viewer, options, count);
  const resizes = new ResizeObserver(resize);
  dialog.append(backdrop, stage, element("busy"), controls.root);
  const extras = wantsExtras(options)
    ? extrasModule?.createExtras({
        viewer,
        dialog,
        backdrop,
        root: controls.root,
        tools: controls.tools,
        items,
        options,
        labels,
        button,
        injectStyles,
      })
    : undefined;
  gestures?.then((loaded) => {
    if (loaded && !finished) {
      unbind = loaded.bindGestures(surface, options);
    }
  });
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    close();
  });
  dialog.addEventListener("close", finish);
  if (options.keyboard !== false) {
    document.addEventListener("keydown", onKey);
  }
  const fromKeyboard = Boolean(document.activeElement?.matches(":focus-visible"));
  if (options.history) {
    history.pushState(history.state, "");
    inHistory = true;
    addEventListener("popstate", onPopState);
  }

  const reveal = async (): Promise<void> => {
    const crop = thumbCrop(itemAt(current));
    setTrack(current);
    const slide = createSlide(current);
    controls.update(slide.item, wrap(current));
    extras?.update(wrap(current));
    slide.pose =
      heroPose(slide, crop) ?? rest({ scale: reduced ? 1 : 0.94, backdrop: 0, opacity: 0 });
    paint(slide);
    flag("on", true);
    const placeholder = slide.frame.querySelector("img");
    show(slide);
    if (placeholder && !placeholder.complete) {
      await Promise.race([placeholder.decode().catch(() => {}), wait(placeholderWait)]);
    }
    if (closing) {
      return;
    }
    conceal();
    document.body.append(dialog);
    dialog.showModal();
    dialog.focus({ preventScroll: true });
    settle(slide, home(), {}, frequency, opened, spring);
    await settledOpen;
    if (!closing) {
      resizes.observe(dialog);
      fill();
      loadNearby();
    }
  };
  reveal();

  return {
    dialog,
    index: () => wrap(current),
    item: () => itemAt(current),
    move: (delta) => move(delta),
    zoomTo: (scale) => zoomTo(scale),
    toggleZoom: () => toggleZoom(),
    close: () => close(),
    finish,
  };
}
