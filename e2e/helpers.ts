import { expect, type Page } from "@playwright/test";

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface Finger {
  id: number;
  x: number;
  y: number;
}

export async function openDemo(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    Element.prototype.setPointerCapture = () => {};
  });
  await page.goto("/demo/");
  await page.waitForFunction(() =>
    [...document.querySelectorAll<HTMLImageElement>("#grid img")].every((image) => image.complete),
  );
  return errors;
}

export async function settled(page: Page): Promise<void> {
  await page.waitForFunction(
    () =>
      document.querySelector("dialog.unshrink-on") !== null &&
      !document.querySelector("dialog.unshrink-moving"),
  );
}

export async function openGrid(page: Page, index = 0): Promise<void> {
  await page.locator("#grid a").nth(index).click();
  await settled(page);
  await page.waitForTimeout(360);
}

export async function closed(page: Page): Promise<void> {
  await expect(page.locator("dialog")).toHaveCount(0);
}

export function activeFrame(page: Page): Promise<Box> {
  return page.evaluate(() => {
    const frame = document.querySelector(".unshrink-frame:not([inert])");
    const box = frame?.getBoundingClientRect() ?? new DOMRect();
    return { x: box.x, y: box.y, width: box.width, height: box.height };
  });
}

export async function touch(page: Page, type: string, ...fingers: Finger[]): Promise<void> {
  await page.evaluate(
    ({ type: name, points }) => {
      const stage = document.querySelector(".unshrink-stage");
      for (const { id, x, y } of points) {
        stage?.dispatchEvent(
          new PointerEvent(name, {
            pointerId: id,
            pointerType: "touch",
            clientX: x,
            clientY: y,
            bubbles: true,
            cancelable: true,
          }),
        );
      }
    },
    { type, points: fingers },
  );
}

export async function drag(
  page: Page,
  from: [number, number],
  to: [number, number],
  release = true,
): Promise<void> {
  const steps = 8;
  await touch(page, "pointerdown", { id: 1, x: from[0], y: from[1] });
  for (let step = 1; step <= steps; step += 1) {
    const part = step / steps;
    await touch(page, "pointermove", {
      id: 1,
      x: from[0] + (to[0] - from[0]) * part,
      y: from[1] + (to[1] - from[1]) * part,
    });
  }
  if (release) {
    await touch(page, "pointerup", { id: 1, x: to[0], y: to[1] });
  }
}

export async function pinch(page: Page, from: number, to: number): Promise<void> {
  const { x, y } = await middle(page);
  const fingers = (gap: number): Finger[] => [
    { id: 1, x: x - gap / 2, y },
    { id: 2, x: x + gap / 2, y },
  ];
  await touch(page, "pointerdown", ...fingers(from));
  for (let step = 1; step <= 8; step += 1) {
    await touch(page, "pointermove", ...fingers(from + ((to - from) * step) / 8));
  }
  await touch(page, "pointerup", ...fingers(to));
}

export async function middle(page: Page): Promise<{ x: number; y: number }> {
  const size = page.viewportSize() ?? { width: 0, height: 0 };
  return { x: size.width / 2, y: size.height / 2 };
}
