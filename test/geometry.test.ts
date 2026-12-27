import { expect, test } from "bun:test";
import { fit, intersect, placed, rubberClamp } from "../src/geometry.ts";
import { restTime, springAt } from "../src/motion.ts";
import {
  clipPath,
  cropPose,
  fromValues,
  isCropped,
  rest,
  toValues,
  zoomAround,
} from "../src/pose.ts";

test("fit keeps the shape and never enlarges", () => {
  expect(fit({ width: 2000, height: 1000 }, { width: 500, height: 500 })).toEqual({
    width: 500,
    height: 250,
  });
  expect(fit({ width: 20, height: 10 }, { width: 500, height: 500 })).toEqual({
    width: 20,
    height: 10,
  });
});

test("placed follows object-fit and object-position", () => {
  const box = { x: 10, y: 20, width: 100, height: 100 };
  expect(placed(box, 2, "cover", "50% 50%")).toEqual({ x: -40, y: 20, width: 200, height: 100 });
  expect(placed(box, 2, "cover", "0% 50%")).toEqual({ x: 10, y: 20, width: 200, height: 100 });
  expect(placed(box, 2, "contain", "50% 0%")).toEqual({ x: 10, y: 20, width: 100, height: 50 });
  expect(placed(box, 2, "contain", "50% 5px")).toEqual({ x: 10, y: 25, width: 100, height: 50 });
  expect(placed(box, 2, "fill", "50% 50%")).toEqual(box);
});

test("a cropped thumbnail becomes a pose with matching insets", () => {
  const frame = { x: 0, y: 0, width: 200, height: 100 };
  const visible = intersect(frame, { x: 50, y: 0, width: 100, height: 100 });
  const pose = cropPose(
    { frame, visible, radius: 8 },
    { width: 800, height: 400 },
    { x: 400, y: 200 },
  );
  expect(pose).toMatchObject({ x: -300, y: -150, scale: 0.25, left: 0.25, right: 0.25, top: 0 });
  expect(clipPath(pose)).toBe("inset(0.000% 25.000% 0.000% 25.000% round 32.00px)");
  expect(isCropped(pose)).toBe(true);
  expect(isCropped(rest())).toBe(false);
});

test("poses survive the trip through numbers", () => {
  const pose = rest({ x: 4, scale: 2, backdrop: 0.5 });
  expect(fromValues(toValues(pose))).toEqual(pose);
});

test("zooming keeps the point under the finger still", () => {
  const point = { x: 120, y: -40 };
  const before = rest({ x: 10, y: 5, scale: 1.5 });
  const after = zoomAround(before, point, 3);
  expect((point.x - after.x) / after.scale).toBeCloseTo((point.x - before.x) / before.scale);
  expect((point.y - after.y) / after.scale).toBeCloseTo((point.y - before.y) / before.scale);
});

test("springs start in place, arrive without overshoot and keep their speed", () => {
  expect(springAt(0, 100, 0, 20, 0)).toBe(0);
  const path = Array.from({ length: 60 }, (_, index) => springAt(0, 100, 0, 20, index / 60));
  expect(Math.max(...path)).toBeLessThanOrEqual(100);
  expect(path.at(-1)).toBeCloseTo(100, 2);
  const speed = (springAt(0, 100, 500, 20, 0.0001) - springAt(0, 100, 500, 20, 0)) / 0.0001;
  expect(speed).toBeCloseTo(500, -1);
});

test("rubber edges resist more the further they go", () => {
  expect(rubberClamp(50, 100, 400)).toBe(50);
  const near = rubberClamp(150, 100, 400) - 100;
  const far = rubberClamp(300, 100, 400) - 100;
  expect(near).toBeLessThan(50);
  expect(far).toBeLessThan(200);
  expect(far).toBeGreaterThan(near);
});

test("a bouncy spring overshoots once and still comes to rest", () => {
  const end = restTime(20, 0.4) / 1000;
  const path = Array.from({ length: 90 }, (_, index) =>
    springAt(0, 100, 0, 20, (end * index) / 89, 0.4),
  );
  expect(Math.max(...path)).toBeGreaterThan(101);
  expect(path.at(-1)).toBeCloseTo(100, 0);
});
