import type { Crop, Point, Size } from "./geometry.ts";

export interface Pose {
  x: number;
  y: number;
  scale: number;
  top: number;
  right: number;
  bottom: number;
  left: number;
  radius: number;
  backdrop: number;
  opacity: number;
}

const resting: Pose = {
  x: 0,
  y: 0,
  scale: 1,
  top: 0,
  right: 0,
  bottom: 0,
  left: 0,
  radius: 0,
  backdrop: 1,
  opacity: 1,
};

const channels = Object.keys(resting) as (keyof Pose)[];

export function rest(changes: Partial<Pose> = {}): Pose {
  return { ...resting, ...changes };
}

export function toValues(pose: Partial<Pose>): number[] {
  return channels.map((channel) => pose[channel] ?? 0);
}

export function fromValues(values: readonly number[]): Pose {
  return Object.fromEntries(
    channels.map((channel, index) => [channel, values[index]]),
  ) as unknown as Pose;
}

export function cropPose({ frame, visible, radius }: Crop, size: Size, center: Point): Pose {
  return {
    x: frame.x + frame.width / 2 - center.x,
    y: frame.y + frame.height / 2 - center.y,
    scale: frame.width / size.width,
    top: (visible.y - frame.y) / frame.height,
    right: (frame.x + frame.width - visible.x - visible.width) / frame.width,
    bottom: (frame.y + frame.height - visible.y - visible.height) / frame.height,
    left: (visible.x - frame.x) / frame.width,
    radius,
    backdrop: 0,
    opacity: 1,
  };
}

export function isCropped({ top, right, bottom, left, radius }: Pose): boolean {
  return radius > 0.1 || Math.max(top, right, bottom, left) > 0.0005;
}

export function clipPath({ top, right, bottom, left, radius, scale }: Pose): string {
  const edges = [top, right, bottom, left]
    .map((inset) => `${(Math.max(0, inset) * 100).toFixed(3)}%`)
    .join(" ");
  return `inset(${edges} round ${(Math.max(0, radius) / scale).toFixed(2)}px)`;
}

export function zoomAround(pose: Pose, point: Point, scale: number): Pose {
  const factor = scale / pose.scale;
  return {
    ...pose,
    scale,
    x: point.x - (point.x - pose.x) * factor,
    y: point.y - (point.y - pose.y) * factor,
  };
}
