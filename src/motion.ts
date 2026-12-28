import { clamp } from "./geometry.ts";

export interface Motion {
  progress: number;
  speed: number;
}

export type Part = [Element, Keyframe[]];

const span = 7000;
const leadIn = 0.225;
const firstLift = 0.15;

export function animate(
  parts: readonly Part[],
  frequency: number,
  speed: number,
  bounce: number,
  onRest: () => void,
): () => Motion {
  const duration = (span / frequency) * (1 + bounce);
  const lift = clamp(firstLift + (leadIn * speed * duration) / 1000, -1, 1);
  const easing = `cubic-bezier(${leadIn},${lift},${0.15 + bounce / 3},${1 + bounce * 1.3})`;
  const running = parts.map(([element, frames]) => element.animate(frames, { duration, easing }));
  const [clock] = running;
  const progress = (): number => clock?.effect?.getComputedTiming().progress ?? 1;
  if (clock) {
    clock.onfinish = onRest;
  } else {
    queueMicrotask(onRest);
  }
  return () => {
    let at = clock ? 0 : 1;
    let ahead = at;
    if (clock) {
      clock.onfinish = null;
      if (clock.startTime !== null) {
        const now = performance.now() - Number(clock.startTime);
        clock.currentTime = now;
        at = progress();
        clock.currentTime = now + 1;
        ahead = progress();
      }
    }
    for (const animation of running) {
      animation.cancel();
    }
    return { progress: at, speed: (ahead - at) * 1000 };
  };
}
