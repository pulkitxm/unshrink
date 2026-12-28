import { expect, test } from "@playwright/test";
import { activeFrame, closed, openDemo, openGrid, settled } from "./helpers.ts";

test("the picture leaves its place on the page and returns to it", async ({ page }) => {
  const errors = await openDemo(page);
  const thumb = page.locator("#grid img").nth(1);
  await thumb.scrollIntoViewIfNeeded();
  const before = await thumb.boundingBox();
  const first = await page.evaluate(
    () =>
      new Promise<{ x: number; y: number; width: number; height: number; clip: string }>((done) => {
        document.querySelectorAll<HTMLElement>("#grid a")[1]?.click();
        const look = (): void => {
          const frame = document.querySelector<HTMLElement>(".unshrink-frame");
          if (document.querySelector("dialog.unshrink-on") && frame) {
            const flight = frame.getAnimations();
            for (const animation of flight) {
              animation.pause();
              animation.currentTime = 0;
            }
            const { x, y, width, height } = frame.getBoundingClientRect();
            done({ x, y, width, height, clip: getComputedStyle(frame).clipPath });
            for (const animation of flight) {
              animation.play();
            }
          } else {
            setTimeout(look);
          }
        };
        look();
      }),
  );
  expect(before).not.toBeNull();
  const start = before ?? first;
  expect(Math.abs(first.x + first.width / 2 - start.x - start.width / 2)).toBeLessThan(1.5);
  expect(Math.abs(first.height - start.height)).toBeLessThan(1.5);
  expect(first.clip).toContain("inset(");
  await expect(thumb).toHaveCSS("visibility", "hidden");
  await settled(page);
  const open = await activeFrame(page);
  const viewport = page.viewportSize() ?? { width: 0, height: 0 };
  expect(open.x + open.width / 2).toBeCloseTo(viewport.width / 2, 0);
  expect(open.width / open.height).toBeCloseTo(1.5, 1);
  await page.keyboard.press("Escape");
  await closed(page);
  await expect(thumb).toHaveCSS("visibility", "visible");
  expect(await thumb.boundingBox()).toEqual(before);
  expect(errors).toEqual([]);
});

test("closing works while the viewer is still opening", async ({ page }) => {
  await openDemo(page);
  await page.locator("#grid a").first().click();
  await page.locator("dialog").waitFor({ state: "attached" });
  await page.keyboard.press("Escape");
  await closed(page);
  await expect(page.locator("#grid img").first()).toHaveCSS("visibility", "visible");
});

test("closing before the viewer has loaded cancels it", async ({ page }) => {
  await openDemo(page);
  const open = await page.evaluate(async () => {
    const { unshrink } = await import("/dist/unshrink.js" as string);
    const viewer = unshrink([{ src: "/demo/images/dawn.webp" }]);
    const pending = viewer.open();
    viewer.close();
    await pending;
    return viewer.isOpen;
  });
  expect(open).toBe(false);
  await closed(page);
});

test("keys move, zoom and close without scrolling the page", async ({ page }) => {
  await openDemo(page);
  await openGrid(page);
  const scroll = await page.evaluate(() => scrollY);
  const count = page.locator(".unshrink-count");
  await expect(count).toHaveText("1 / 8");
  await page.keyboard.press("ArrowRight");
  await expect(count).toHaveText("2 / 8");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await expect(count).toHaveText("8 / 8");
  await settled(page);
  const fitted = await activeFrame(page);
  await page.keyboard.press("z");
  await settled(page);
  expect((await activeFrame(page)).width).toBeGreaterThan(fitted.width * 1.9);
  await page.keyboard.press("0");
  await settled(page);
  expect((await activeFrame(page)).width).toBeCloseTo(fitted.width, 0);
  await page.keyboard.press("Space");
  await page.keyboard.press("End");
  expect(await page.evaluate(() => scrollY)).toBe(scroll);
  await page.keyboard.press("Escape");
  await closed(page);
});

test("buttons move, zoom and close", async ({ page }) => {
  await openDemo(page);
  await openGrid(page, 2);
  await page.getByRole("button", { name: "Next image" }).click();
  await expect(page.locator(".unshrink-count")).toHaveText("4 / 8");
  await settled(page);
  const zoom = page.getByRole("button", { name: "Zoom" });
  await zoom.click();
  await expect(zoom).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Close" }).click();
  await closed(page);
});

test("only the current picture is hidden on the page", async ({ page }) => {
  await openDemo(page);
  await openGrid(page);
  await page.keyboard.press("ArrowRight");
  await settled(page);
  await expect(page.locator("#grid img").nth(0)).toHaveCSS("visibility", "visible");
  await expect(page.locator("#grid img").nth(1)).toHaveCSS("visibility", "hidden");
});

test("a gallery without looping stops at both ends", async ({ page }) => {
  await openDemo(page);
  await page.locator("#strip a").first().click();
  await settled(page);
  const previous = page.getByRole("button", { name: "Previous image" });
  await expect(previous).toHaveAttribute("aria-disabled", "true");
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator(".unshrink-count")).toHaveText("1 / 5");
});

test("round thumbnails open from a circle", async ({ page }) => {
  await openDemo(page);
  const clip = await page.evaluate(
    () =>
      new Promise<string>((done) => {
        document.querySelector<HTMLElement>("[data-avatar]")?.scrollIntoView({ block: "center" });
        document.querySelector<HTMLElement>("[data-avatar]")?.click();
        const look = (): void => {
          const frame = document.querySelector<HTMLElement>(".unshrink-on .unshrink-frame");
          const clip = frame ? getComputedStyle(frame).clipPath : "none";
          if (clip !== "none") {
            done(clip);
          } else {
            setTimeout(look);
          }
        };
        look();
      }),
  );
  expect(clip).toContain("round");
});

test("captions come from the figure", async ({ page }) => {
  await openDemo(page);
  await page.locator("[data-figure]").click();
  await settled(page);
  await expect(page.locator(".unshrink-caption")).toHaveText(
    "Six ridges, each a little closer than the last.",
  );
});

test("a list from code opens without thumbnails or sizes", async ({ page }) => {
  await openDemo(page);
  await page.locator("#code").click();
  await settled(page);
  await expect
    .poll(async () => {
      const { width, height } = await activeFrame(page);
      return Math.round((width / height) * 10) / 10;
    })
    .toBe(2.4);
  await expect(page.locator(".unshrink-caption")).toHaveText("Opened from code");
  await page.keyboard.press("Escape");
  await closed(page);
});

test("a missing image shows a message and still closes", async ({ page }) => {
  await openDemo(page);
  await page.evaluate(async () => {
    const { unshrink } = await import("/dist/unshrink.js" as string);
    unshrink([{ src: "/missing.webp", width: 800, height: 600 }]).open();
  });
  await expect(page.getByRole("alert")).toHaveText("This image could not be loaded");
  await page.keyboard.press("Escape");
  await closed(page);
});

test("clicks with a modifier keep their normal behaviour", async ({ page }) => {
  await openDemo(page);
  const prevented = await page.evaluate(() => {
    const event = new MouseEvent("click", { bubbles: true, cancelable: true, metaKey: true });
    const stop = (late: Event): void => {
      late.preventDefault();
    };
    let before = true;
    addEventListener(
      "click",
      (late) => {
        before = late.defaultPrevented;
        stop(late);
      },
      { once: true },
    );
    document.querySelector("#grid img")?.dispatchEvent(event);
    return before;
  });
  expect(prevented).toBe(false);
  await closed(page);
});

test("resizing keeps the picture centred", async ({ page }) => {
  await openDemo(page);
  await openGrid(page);
  await page.setViewportSize({ width: 740, height: 400 });
  await expect
    .poll(async () => {
      const { x, width, height } = await activeFrame(page);
      return [Math.round(x + width / 2), Math.round(height)];
    })
    .toEqual([370, 400]);
});

test("reduced motion fades instead of growing", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openDemo(page);
  await openGrid(page);
  await expect(page.locator("#grid img").first()).toHaveCSS("visibility", "visible");
  await page.keyboard.press("Escape");
  await closed(page);
});

test("destroy removes the viewer and stops listening", async ({ page }) => {
  await openDemo(page);
  await openGrid(page);
  await page.evaluate(() => {
    (
      globalThis as unknown as { viewers: { grid: { destroy: () => void } } }
    ).viewers.grid.destroy();
    addEventListener("click", (event) => event.preventDefault());
  });
  await closed(page);
  await page.locator("#grid a").first().click();
  await closed(page);
});

test("the back button closes the viewer when history is on", async ({ page }) => {
  await openDemo(page);
  await page.evaluate(async () => {
    const { unshrink } = await import("/dist/unshrink.js" as string);
    unshrink([{ src: "/demo/images/dawn.webp" }], { history: true }).open();
  });
  await settled(page);
  await page.goBack();
  await closed(page);
  expect(page.url()).toContain("/demo/");
});

test("closing with Escape leaves no focus ring after a click", async ({ page, browserName }) => {
  await openDemo(page);
  await openGrid(page, 1);
  await page.keyboard.press("Escape");
  await closed(page);
  expect(await page.evaluate(() => document.querySelector("a:focus-visible") === null)).toBe(true);
  if (browserName !== "webkit") {
    await page.keyboard.press("Tab");
    await expect(page.locator("#grid a").nth(2)).toBeFocused();
  }
});

test("a picture opened with the keyboard gets its focus ring back", async ({ page }) => {
  await openDemo(page);
  const link = page.locator("#grid a").nth(1);
  await page.keyboard.press("Tab");
  await link.focus();
  await page.keyboard.press("Enter");
  await settled(page);
  await page.keyboard.press("Escape");
  await closed(page);
  await expect(link).toBeFocused();
  expect(await link.evaluate((element) => element.matches(":focus-visible"))).toBe(true);
});
