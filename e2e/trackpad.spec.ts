import { expect, type Page, test } from "@playwright/test";
import { activeFrame, closed, middle, openDemo, openGrid, settled } from "./helpers.ts";

interface Move {
  x?: number;
  y?: number;
  pinch?: boolean;
  mouse?: boolean;
}

async function wheel(page: Page, moves: Move[]): Promise<void> {
  const { x, y } = await middle(page);
  await page.evaluate(
    async ({ moves: list, clientX, clientY }) => {
      for (const { x: deltaX = 0, y: deltaY = 0, pinch = false, mouse = false } of list) {
        const target = document.querySelector(".unshrink-stage") ?? document.body;
        const event = new WheelEvent("wheel", {
          deltaX,
          deltaY,
          deltaMode: mouse ? 1 : 0,
          ctrlKey: pinch,
          clientX,
          clientY,
          bubbles: true,
          cancelable: true,
        });
        target.dispatchEvent(event);
        await new Promise((resolve) => setTimeout(resolve, 12));
      }
    },
    { moves, clientX: x, clientY: y },
  );
}

const flick = (peak: number, axis: "x" | "y"): Move[] =>
  [
    0.1, 0.3, 0.7, 1, 0.95, 0.88, 0.8, 0.72, 0.64, 0.56, 0.48, 0.4, 0.32, 0.25, 0.18, 0.12, 0.07,
  ].map((part) => ({ [axis]: peak * part }));
const steady = (count: number, move: Move): Move[] => Array.from({ length: count }, () => move);
const count = (page: Page) => page.locator(".unshrink-count");

test.beforeEach(async ({ page }) => {
  await openDemo(page);
  await openGrid(page);
});

test("a pinch zooms at once, by as much as the fingers move", async ({ page }) => {
  const before = await activeFrame(page);
  await wheel(page, steady(10, { y: -7, pinch: true }));
  const during = await activeFrame(page);
  expect(during.width / before.width).toBeCloseTo(Math.exp(0.7), 1);
  await settled(page);
  expect((await activeFrame(page)).width).toBeCloseTo(during.width, 0);
});

test("a pinch past the largest zoom gives, then springs back", async ({ page }) => {
  const before = await activeFrame(page);
  await wheel(page, steady(24, { y: -20, pinch: true }));
  const stretched = (await activeFrame(page)).width;
  await page.waitForTimeout(200);
  await settled(page);
  const after = (await activeFrame(page)).width;
  expect(after).toBeLessThan(stretched);
  expect(after).toBeGreaterThan(before.width * 3);
});

test("pinching in a little comes back, pinching in far closes", async ({ page }) => {
  const before = await activeFrame(page);
  await wheel(page, steady(4, { y: 3, pinch: true }));
  expect((await activeFrame(page)).width).toBeLessThan(before.width);
  await page.waitForTimeout(200);
  await settled(page);
  expect((await activeFrame(page)).width).toBeCloseTo(before.width, 0);
  await wheel(page, steady(12, { y: 8, pinch: true }));
  await closed(page);
});

test("two fingers move the picture sideways and a small move comes back", async ({ page }) => {
  const before = await activeFrame(page);
  await wheel(page, steady(6, { x: 10 }));
  expect(before.x - (await activeFrame(page)).x).toBeGreaterThan(40);
  await page.waitForTimeout(200);
  await settled(page);
  expect((await activeFrame(page)).x).toBeCloseTo(before.x, 0);
  await expect(count(page)).toHaveText("1 / 8");
});

test("one flick moves one picture, however long it glides", async ({ page }) => {
  await wheel(page, flick(60, "x"));
  await expect(count(page)).toHaveText("2 / 8");
  await settled(page);
  await wheel(page, flick(-60, "x"));
  await expect(count(page)).toHaveText("1 / 8");
});

test("a second flick counts while the first still glides", async ({ page }) => {
  await wheel(page, [...flick(60, "x").slice(0, 12), ...flick(60, "x")]);
  await expect(count(page)).toHaveText("3 / 8");
});

test("two fingers up or down pull the picture away and close it", async ({ page }) => {
  await wheel(page, steady(4, { y: 8 }));
  await page.waitForTimeout(200);
  await settled(page);
  await expect(page.locator("dialog")).toHaveCount(1);
  await wheel(page, flick(70, "y"));
  await closed(page);
});

test("the glide that closed the viewer does not scroll the page", async ({ page }) => {
  await wheel(page, flick(70, "y").slice(0, 9));
  const stopped = await page.evaluate(() => {
    const event = new WheelEvent("wheel", { deltaY: 20, bubbles: true, cancelable: true });
    document.body.dispatchEvent(event);
    return event.defaultPrevented;
  });
  expect(stopped).toBe(true);
  await closed(page);
  await page.waitForTimeout(200);
  const free = await page.evaluate(() => {
    const event = new WheelEvent("wheel", { deltaY: 20, bubbles: true, cancelable: true });
    document.body.dispatchEvent(event);
    return !event.defaultPrevented;
  });
  expect(free).toBe(true);
});

test("two fingers pan a zoomed picture without changing it", async ({ page }) => {
  await wheel(page, steady(14, { y: -10, pinch: true }));
  await page.waitForTimeout(200);
  await settled(page);
  const before = await activeFrame(page);
  await wheel(page, steady(5, { x: 6, y: 4 }));
  const after = await activeFrame(page);
  expect(before.x - after.x).toBeCloseTo(30, 0);
  expect(after.width).toBeCloseTo(before.width, 0);
  await expect(count(page)).toHaveText("1 / 8");
});

test("a mouse wheel zooms in and out", async ({ page }) => {
  const before = await activeFrame(page);
  await wheel(page, steady(3, { y: -3, mouse: true }));
  await settled(page);
  expect((await activeFrame(page)).width / before.width).toBeCloseTo(1.3 ** 3, 1);
  await wheel(page, steady(4, { y: 3, mouse: true }));
  await settled(page);
  expect((await activeFrame(page)).width).toBeCloseTo(before.width, 0);
  await expect(page.locator("dialog")).toHaveCount(1);
});

test("the trackpad pinch of the browser itself zooms", async ({ page, browserName, isMobile }) => {
  test.skip(browserName !== "chromium" || isMobile, "Only Chromium can produce one");
  const before = await activeFrame(page);
  const { x, y } = await middle(page);
  const session = await page.context().newCDPSession(page);
  await session.send("Input.synthesizePinchGesture", {
    x,
    y,
    scaleFactor: 2,
    relativeSpeed: 600,
    gestureSourceType: "mouse",
  });
  await page.waitForTimeout(250);
  await settled(page);
  expect((await activeFrame(page)).width / before.width).toBeCloseTo(2, 0);
  expect(await page.evaluate(() => visualViewport?.scale)).toBe(1);
});
