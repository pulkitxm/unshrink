import { clamp } from "./geometry.ts";

export interface MotionPart {
  element: HTMLElement;
  property: "transform" | "clipPath" | "opacity";
  css: (values: readonly number[]) => string;
}

export interface MotionOptions {
  frequency: number;
  bounce?: number;
  velocity?: readonly number[];
  parts: readonly MotionPart[];
  onRest?: () => void;
}

export interface Stopped {
  values: number[];
  velocity: number[];
}

const sampleTime = 1000 / 60;
const maxSamples = 90;
const criticalRest = 10;
const bouncyRest = 7.6;

export function springAt(
  from: number,
  to: number,
  velocity: number,
  frequency: number,
  seconds: number,
  bounce = 0,
): number {
  const distance = from - to;
  if (bounce <= 0) {
    return (
      to + (distance + (velocity + frequency * distance) * seconds) * Math.exp(-frequency * seconds)
    );
  }
  const damping = 1 - bounce;
  const decay = damping * frequency;
  const turn = frequency * Math.sqrt(1 - damping * damping);
  return (
    to +
    Math.exp(-decay * seconds) *
      (distance * Math.cos(turn * seconds) +
        ((velocity + decay * distance) / turn) * Math.sin(turn * seconds))
  );
}

export function restTime(frequency: number, bounce = 0): number {
  return (1000 * (bounce > 0 ? bouncyRest / (1 - bounce) : criticalRest)) / frequency;
}

export function animate(
  from: readonly number[],
  to: readonly number[],
  { frequency, bounce = 0, velocity = [], parts, onRest }: MotionOptions,
): () => Stopped {
  const duration = restTime(frequency, bounce);
  const valuesAt = (time: number): number[] =>
    time >= duration
      ? [...to]
      : from.map((value, index) =>
          springAt(value, to[index] ?? value, velocity[index] ?? 0, frequency, time / 1000, bounce),
        );
  const count = clamp(Math.ceil(duration / sampleTime), 1, maxSamples);
  const samples = Array.from({ length: count + 1 }, (_, index) =>
    valuesAt((duration * index) / count),
  );
  const running: Animation[] = [];
  let done = false;
  if (duration > sampleTime) {
    for (const { element, property, css } of parts) {
      const frames = samples.map(css);
      if (frames.some((frame) => frame !== frames[0])) {
        running.push(element.animate({ [property]: frames }, duration));
      }
    }
  }
  const finish = (): void => {
    if (!done) {
      done = true;
      onRest?.();
    }
  };
  const [clock] = running;
  if (clock) {
    clock.onfinish = finish;
  } else {
    queueMicrotask(finish);
  }
  return () => {
    const started = Number(clock?.startTime ?? performance.now());
    const time = done || !clock ? duration : Math.max(0, performance.now() - started);
    done = true;
    for (const animation of running) {
      animation.cancel();
    }
    const values = valuesAt(time);
    const ahead = valuesAt(time + 1);
    return { values, velocity: values.map((value, i) => ((ahead[i] ?? value) - value) * 1000) };
  };
}
