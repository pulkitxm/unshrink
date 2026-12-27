import { expect, test } from "@playwright/test";
import {
  activeFrame,
  closed,
  drag,
  middle,
  openDemo,
  openGrid,
  pinch,
  settled,
  touch,
} from "./helpers.ts";

test.beforeEach(async ({ page }) => {
  await openDemo(page);
  await openGrid(page);
});

test("swiping sideways changes the picture", async ({ page }) => {
  const { x, y } = await middle(page);
  await drag(page, [x + 120, y], [x - 160, y]);
  await expect(page.locator(".unshrink-count")).toHaveText("2 / 8");
  await settled(page);
  await drag(page, [x - 120, y], [x + 160, y]);
  await expect(page.locator(".unshrink-count")).toHaveText("1 / 8");
});

test("pulling down fades the page back in and closes", async ({ page }) => {
  const { x, y } = await middle(page);
  await drag(page, [x, y], [x + 20, y + 220], false);
  const backdrop = await page
    .locator(".unshrink-bg")
    .evaluate((element) => Number(getComputedStyle(element).opacity));
  expect(backdrop).toBeLessThan(0.75);
  await touch(page, "pointerup", { id: 1, x: x + 20, y: y + 220 });
  await closed(page);
  await expect(page.locator("#grid img").first()).toHaveCSS("visibility", "visible");
});

test("a small pull springs back", async ({ page }) => {
  const before = await activeFrame(page);
  const { x, y } = await middle(page);
  await drag(page, [x, y], [x, y + 30], false);
  await page.waitForTimeout(150);
  await touch(page, "pointermove", { id: 1, x, y: y + 30 });
  await touch(page, "pointerup", { id: 1, x, y: y + 30 });
  await settled(page);
  expect((await activeFrame(page)).y).toBeCloseTo(before.y, 0);
});

test("pinching out zooms and pinching in closes", async ({ page }) => {
  const before = await activeFrame(page);
  await pinch(page, 80, 200);
  await settled(page);
  expect((await activeFrame(page)).width).toBeGreaterThan(before.width * 2);
  await pinch(page, 240, 60);
  await settled(page);
  expect((await activeFrame(page)).width).toBeCloseTo(before.width, 0);
  await pinch(page, 240, 90);
  await closed(page);
});

test("double tap zooms in and out", async ({ page }) => {
  const before = await activeFrame(page);
  const { x, y } = await middle(page);
  const tap = async (): Promise<void> => {
    await touch(page, "pointerdown", { id: 1, x, y });
    await touch(page, "pointerup", { id: 1, x, y });
  };
  await tap();
  await tap();
  await settled(page);
  expect((await activeFrame(page)).width).toBeGreaterThan(before.width * 1.9);
  await tap();
  await tap();
  await settled(page);
  expect((await activeFrame(page)).width).toBeCloseTo(before.width, 0);
});

test("double tap and hold zooms with one finger", async ({ page }) => {
  const before = await activeFrame(page);
  const { x, y } = await middle(page);
  await touch(page, "pointerdown", { id: 1, x, y });
  await touch(page, "pointerup", { id: 1, x, y });
  await drag(page, [x, y], [x, y + 150]);
  await settled(page);
  expect((await activeFrame(page)).width).toBeGreaterThan(before.width * 1.6);
});

test("one tap hides and shows the controls", async ({ page }) => {
  const { x, y } = await middle(page);
  const dialog = page.locator("dialog");
  await touch(page, "pointerdown", { id: 1, x, y });
  await touch(page, "pointerup", { id: 1, x, y });
  await expect(dialog).toHaveClass(/unshrink-bare/);
  await touch(page, "pointerdown", { id: 1, x, y });
  await touch(page, "pointerup", { id: 1, x, y });
  await expect(dialog).not.toHaveClass(/unshrink-bare/);
});

test("a zoomed picture pans and stays inside its edges", async ({ page }) => {
  await pinch(page, 80, 240);
  await settled(page);
  const { x, y } = await middle(page);
  await drag(page, [x, y], [x + 300, y + 40]);
  await settled(page);
  const { x: left, width } = await activeFrame(page);
  const viewport = page.viewportSize()?.width ?? 0;
  expect(left).toBeLessThanOrEqual(1);
  expect(left + width).toBeGreaterThanOrEqual(viewport - 1);
  await expect(page.locator(".unshrink-count")).toHaveText("1 / 8");
});
