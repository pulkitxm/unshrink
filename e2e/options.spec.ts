import { expect, type Page, test } from "@playwright/test";
import type { Options } from "../src/types.ts";
import { activeFrame, closed, drag, middle, openDemo, settled, touch } from "./helpers.ts";

async function openWith(page: Page, options: Options): Promise<void> {
  await openDemo(page);
  await page.evaluate(async (chosen) => {
    const { unshrink } = await import("/dist/unshrink.js" as string);
    const { viewers } = globalThis as unknown as {
      viewers: Record<string, { destroy: () => void }>;
    };
    viewers.grid?.destroy();
    viewers.test = unshrink("#grid a", chosen);
  }, options);
  await page.locator("#grid a").first().click();
  await settled(page);
  await page.waitForTimeout(360);
}

test("nothing but the click handler loads before someone shows interest", async ({ page }) => {
  const scripts: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/dist/")) {
      scripts.push(new URL(request.url()).pathname);
    }
  });
  await openDemo(page);
  expect(scripts).toEqual(["/dist/unshrink.js"]);
  expect(await page.evaluate(() => document.adoptedStyleSheets.length)).toBe(0);
  await page.locator("#grid a").first().dispatchEvent("pointerover");
  await expect
    .poll(() => scripts)
    .toEqual(["/dist/unshrink.js", "/dist/viewer.js", "/dist/gestures.js"]);
});

test("an open viewer runs no animation while nothing moves", async ({ page }) => {
  await openWith(page, {});
  await expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBe(0);
});

for (const backdrop of ["light", "blur", "glass", "ambient", "rgb(90, 0, 10)"]) {
  test(`the ${backdrop} backdrop opens and closes`, async ({ page }) => {
    await openWith(page, { backdrop, controlStyle: "glass" });
    const colour = await page
      .locator(".unshrink-bg")
      .evaluate((element) => getComputedStyle(element).backgroundColor);
    if (backdrop.startsWith("rgb")) {
      expect(colour).toBe(backdrop);
    }
    await page.keyboard.press("Escape");
    await closed(page);
  });
}

test("thumbnails show the current picture and jump to another", async ({ page }) => {
  await openWith(page, { thumbnails: true });
  const thumbs = page.locator(".unshrink-thumbs button");
  await expect(thumbs).toHaveCount(8);
  await expect(thumbs.nth(0)).toHaveAttribute("aria-current", "true");
  await thumbs.nth(2).click();
  await expect(page.locator(".unshrink-count")).toHaveText("3 / 8");
  await expect(thumbs.nth(2)).toHaveAttribute("aria-current", "true");
});

test("thumbnails keep clear of the picture and of each other", async ({ page }) => {
  await openWith(page, { thumbnails: true });
  for (const index of [0, 2]) {
    await page.evaluate((to) => {
      (
        globalThis as unknown as { viewers: Record<string, { go: (n: number) => void }> }
      ).viewers.test?.go(to);
    }, index);
    await settled(page);
    const picture = await activeFrame(page);
    const strip = await page.locator(".unshrink-thumbs button").first().boundingBox();
    const second = await page.locator(".unshrink-thumbs button").nth(1).boundingBox();
    expect((strip?.y ?? 0) - picture.y - picture.height).toBeGreaterThanOrEqual(12);
    expect((second?.x ?? 0) - (strip?.x ?? 0) - (strip?.width ?? 0)).toBeGreaterThanOrEqual(10);
  }
});

test("the slideshow advances by itself and can be paused", async ({ page }) => {
  await openWith(page, { slideshow: 500, autoplay: true });
  await expect(page.locator(".unshrink-count")).toHaveText("2 / 8");
  await page.getByRole("button", { name: "Pause slideshow" }).click();
  const paused = await page.locator(".unshrink-count").textContent();
  await page.waitForTimeout(800);
  await expect(page.locator(".unshrink-count")).toHaveText(paused ?? "");
});

test("pictures can crossfade instead of sliding", async ({ page }) => {
  await openWith(page, { transition: "fade" });
  const before = await activeFrame(page);
  await page.keyboard.press("ArrowRight");
  const during = await activeFrame(page);
  expect(during.x + during.width / 2).toBeCloseTo(before.x + before.width / 2, 0);
  await settled(page);
  await expect(page.locator(".unshrink-count")).toHaveText("2 / 8");
});

test("controls hide after a pause and come back on movement", async ({ page }) => {
  await openWith(page, { hideControlsAfter: 200 });
  await expect(page.locator("dialog")).toHaveClass(/unshrink-idle/);
  await page.locator(".unshrink-stage").dispatchEvent("pointermove");
  await expect(page.locator("dialog")).not.toHaveClass(/unshrink-idle/);
});

test("click actions can be changed", async ({ page }) => {
  await openWith(page, { tap: "close" });
  const { x, y } = await middle(page);
  await touch(page, "pointerdown", { id: 1, x, y });
  await touch(page, "pointerup", { id: 1, x, y });
  await closed(page);
});

test("a moving picture can be caught without jumping", async ({ page }) => {
  await openWith(page, { duration: 2000 });
  const { x, y } = await middle(page);
  await drag(page, [x + 120, y], [x - 160, y]);
  const caught = await page.evaluate(() => {
    const strip = document.querySelector(".unshrink-strip");
    const stage = document.querySelector(".unshrink-stage");
    const left = (): number => strip?.getBoundingClientRect().x ?? 0;
    const before = left();
    const busyUntil = performance.now() + 30;
    while (performance.now() < busyUntil) {}
    const moving = left();
    stage?.dispatchEvent(
      new PointerEvent("pointerdown", {
        pointerId: 9,
        pointerType: "touch",
        clientX: 100,
        clientY: 100,
        bubbles: true,
      }),
    );
    return { before, moving, after: left(), end: -innerWidth - 20 };
  });
  expect(caught.after).toBeLessThan(caught.moving + 2);
  expect(caught.after).toBeLessThanOrEqual(caught.before);
  expect(caught.after).toBeGreaterThan(caught.end);
});

test("a hard flick stops at the next picture", async ({ page }) => {
  await openWith(page, { duration: 700 });
  const { x, y } = await middle(page);
  await drag(page, [x + 120, y], [x - 160, y]);
  const furthest = await page.evaluate(async () => {
    const strip = document.querySelector(".unshrink-strip");
    let least = 0;
    while (document.querySelector("dialog.unshrink-moving")) {
      least = Math.min(least, strip?.getBoundingClientRect().x ?? 0);
      await new Promise(requestAnimationFrame);
    }
    return least + innerWidth;
  });
  expect(furthest).toBeGreaterThan(-40);
  expect(furthest).toBeLessThan(40);
});
