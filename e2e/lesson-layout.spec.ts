import { expect, type Locator, type Page, test } from "@playwright/test";

const roadmapPath = "/lesson/start-to-finish-roadmap";

const lessonContent = (page: Page) => page.getByRole("main").getByTestId("lesson-content");

/** Check the actual scroll geometry, including ancestors that can hide extra page space. */
const expectSingleLessonScroller = async (page: Page) => {
  const geometry = await page.getByRole("main").evaluate((main) => {
    const rect = main.getBoundingClientRect();
    const outerOverflow = [];
    for (let parent = main.parentElement; parent; parent = parent.parentElement) {
      // The body is not the document scroller in standards mode. Next's dev-only
      // overlay can extend its scrollHeight even though the document cannot scroll.
      if (parent === document.body) continue;
      outerOverflow.push({
        element: parent.tagName,
        vertical: parent.scrollHeight - parent.clientHeight,
        horizontal: parent.scrollWidth - parent.clientWidth,
        scrollTop: parent.scrollTop,
      });
    }
    return {
      top: rect.top,
      bottom: rect.bottom,
      viewportHeight: window.visualViewport?.height ?? window.innerHeight,
      horizontalOverflow: main.scrollWidth - main.clientWidth,
      outerOverflow,
    };
  });

  expect(geometry.top).toBeGreaterThanOrEqual(0);
  expect(geometry.bottom).toBeLessThanOrEqual(geometry.viewportHeight);
  expect(geometry.horizontalOverflow).toBeLessThanOrEqual(1);
  for (const parent of geometry.outerOverflow) {
    expect(
      parent.vertical,
      `${parent.element} has extra vertical scroll space`
    ).toBeLessThanOrEqual(1);
    expect(parent.horizontal, `${parent.element} overflows horizontally`).toBeLessThanOrEqual(1);
    expect(parent.scrollTop).toBe(0);
  }
};

/** Scroll only the lesson pane; locator auto-scrolling could conceal a nested scroll trap. */
const scrollLessonToEnd = async (page: Page) => {
  await expect(async () => {
    // A resize can change the scroll range after the first scroll. Retry the
    // action as well as the measurement, instead of polling a stale position.
    const remaining = await page.getByRole("main").evaluate((main) => {
      main.scrollTo({ top: main.scrollHeight, behavior: "instant" });
      return Math.abs(main.scrollHeight - main.clientHeight - main.scrollTop);
    });
    expect(remaining).toBeLessThanOrEqual(1);
    await expectSingleLessonScroller(page);
    // Keep this inner wait short so it cannot consume the entire retry budget.
    await expect(visibleNextLink(page)).toBeInViewport({ ratio: 1, timeout: 100 });
  }).toPass({ timeout: 5_000 });
};

const visibleNextLink = (page: Page) =>
  page.getByRole("main").getByRole("link", { name: /^(Next|Next core lesson)$/ });

/** A lesson in the open module that isn't the current one. */
const visibleOtherLesson = (navigator: Locator) =>
  navigator.locator('details[open] a[href^="/lesson/"]:not([aria-current]):visible').first();

/** Use coordinates so the action cannot silently scroll an offscreen control into view. */
const activateVisibleLink = async (page: Page, link: Locator, hasTouch: boolean) => {
  await expect(link).toBeInViewport({ ratio: 1 });
  const box = await link.boundingBox();
  expect(box).not.toBeNull();
  if (!box) throw new Error("Missing next lesson link bounds.");
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  if (hasTouch) {
    await page.touchscreen.tap(x, y);
  } else {
    await page.mouse.click(x, y);
  }
};

for (const theme of ["light", "dark"] as const) {
  test.describe(`${theme} lesson layout`, () => {
    test.beforeEach(async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.addInitScript((value) => localStorage.setItem("tcr-theme", value), theme);
    });

    test("one pane reaches the lesson end and Next without excess scroll space", async ({
      page,
      hasTouch,
    }, testInfo) => {
      await page.goto("/");
      await page.getByRole("link", { name: /start course/i }).click();
      await expect(page).toHaveURL(new RegExp(roadmapPath));
      const content = lessonContent(page);
      await expect(content).toBeVisible();
      await expect(content).toContainText("Welcome to the roadmap");
      await expect(visibleNextLink(page)).toBeAttached();
      await expectSingleLessonScroller(page);
      await expect(visibleNextLink(page)).not.toBeInViewport();
      expect(
        await page.getByRole("main").evaluate((main) => main.scrollHeight - main.clientHeight)
      ).toBeGreaterThan(100);

      await scrollLessonToEnd(page);
      await expect(content.locator(":scope > p").last()).toBeInViewport({ ratio: 1 });
      await expect(visibleNextLink(page)).toBeInViewport({ ratio: 1 });
      const endGap = await visibleNextLink(page).evaluate(
        (link) =>
          link.closest("main")!.getBoundingClientRect().bottom - link.getBoundingClientRect().bottom
      );
      expect(endGap).toBeGreaterThanOrEqual(0);
      expect(endGap, "No empty viewport after the final action").toBeLessThan(120);
      await expectSingleLessonScroller(page);
      await page.screenshot({ path: testInfo.outputPath("lesson-end.png") });

      await activateVisibleLink(page, visibleNextLink(page), hasTouch);
      await expect(page).toHaveURL(/\/lesson\/tech-recruiting-timeline/);
      await expect(
        page.getByRole("heading", { level: 1, name: /tech recruiting timeline/i })
      ).toBeInViewport();
      await expect(page.getByRole("main").getByTestId("lesson-content")).toContainText(
        "Sample lesson content for tests."
      );
      await scrollLessonToEnd(page);
      await expect(visibleNextLink(page)).toBeInViewport({ ratio: 1 });
      await expectSingleLessonScroller(page);
    });

    test("list markers and text fit within the content card", async ({ page }, testInfo) => {
      await page.goto(roadmapPath);
      // Next can retain an unrendered streaming copy outside the active main.
      // Counting its list items does not mean they have measurable text bounds.
      const content = lessonContent(page);
      await expect(content).toBeVisible();
      await expect(content.locator("ol > li")).toHaveCount(8);
      const lists = await content.locator("ul, ol").evaluateAll((elements) =>
        elements.map((list) => {
          const item = list.querySelector("li")!;
          const style = getComputedStyle(item);
          const range = document.createRange();
          range.selectNodeContents(item);
          const textLeft = range.getClientRects()[0].left;
          const listLeft = list.getBoundingClientRect().left;
          const contentRect = list.closest(".lesson-content")!.getBoundingClientRect();
          // Reserve room for an outside marker plus separation, scaled with text size.
          return {
            markerGutter: textLeft - listLeft,
            minimumGutter: parseFloat(style.fontSize) * 1.5,
            left: listLeft,
            right: list.getBoundingClientRect().right,
            contentLeft: contentRect.left,
            contentRight: contentRect.right,
          };
        })
      );
      expect(lists.length).toBeGreaterThan(1);
      for (const list of lists) {
        expect(list.markerGutter).toBeGreaterThanOrEqual(list.minimumGutter);
        expect(list.left).toBeGreaterThanOrEqual(list.contentLeft);
        expect(list.right).toBeLessThanOrEqual(list.contentRight + 1);
      }
      await content.locator("ol").scrollIntoViewIfNeeded();
      await expectSingleLessonScroller(page);
      await page.screenshot({ path: testInfo.outputPath("lesson-lists.png") });
    });
  });
}

test("lesson cards sit directly on the page background", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(roadmapPath);
  await expect(lessonContent(page)).toBeVisible();

  const reader = page.getByRole("main");
  await expect(reader).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(reader).toHaveCSS("border-top-width", "0px");
  await expect(reader).toHaveCSS("box-shadow", "none");

  // Below the sidebar breakpoint the navigator overlays the lesson, so it keeps its panel.
  const usesOverlay = page.viewportSize()!.width <= 960;
  await expect(
    page.getByRole("button", {
      name: usesOverlay ? "Open navigator" : "Collapse navigator",
      exact: true,
    })
  ).toBeVisible();
  const navigator = page.locator("#lesson-navigator");
  await expect(navigator).toHaveCSS("border-top-width", usesOverlay ? "1px" : "0px");
  if (usesOverlay) {
    await expect(navigator).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    // The floating tab must not cover lesson text as it scrolls past.
    const tab = await page.getByRole("button", { name: "Open navigator" }).boundingBox();
    const content = await lessonContent(page).boundingBox();
    expect(tab!.x + tab!.width).toBeLessThanOrEqual(content!.x);
  } else {
    await expect(navigator).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    // The navigator is one card whose top edge is level with the lesson card.
    const lessonCard = reader.getByRole("article");
    const navigatorBox = (await page.getByTestId("lesson-navigator-card").boundingBox())!;
    const lessonBox = (await lessonCard.boundingBox())!;
    expect(Math.abs(navigatorBox.y - lessonBox.y)).toBeLessThanOrEqual(1);
    expect(navigatorBox.x + navigatorBox.width).toBeLessThan(lessonBox.x);
    // Every row's completion control sits in the same column.
    const checkEdges = await navigator
      .locator("details[open] button[aria-pressed]:visible")
      .evaluateAll((buttons) => buttons.map((button) => button.getBoundingClientRect().right));
    expect(checkEdges.length).toBeGreaterThan(1);
    expect(Math.max(...checkEdges) - Math.min(...checkEdges)).toBeLessThanOrEqual(1);
    // Collapsing gives the lesson the navigator's space and puts the toggle inside its card.
    const collapse = page.getByRole("button", { name: "Collapse navigator", exact: true });
    // Use the keyboard: WebKit does not focus a clicked button.
    await collapse.press("Enter");
    const expand = page.getByRole("button", { name: "Expand navigator", exact: true });
    await expect(expand).toBeFocused();
    // The reduced-motion rule leaves a 0.001ms transition on every element, so WebKit can
    // report the old column widths until the next frame, after focus has already moved.
    await expect
      .poll(async () => Math.abs((await lessonCard.boundingBox())!.x - navigatorBox.x), {
        timeout: 5_000,
        message: "Lesson card takes the closed navigator's space",
      })
      .toBeLessThanOrEqual(1);
    const wideCard = (await lessonCard.boundingBox())!;
    const icon = (await expand.locator("svg").boundingBox())!;
    const title = (await lessonCard.getByRole("heading", { level: 1 }).boundingBox())!;
    expect(Math.abs(icon.x - title.x)).toBeLessThanOrEqual(1);
    // Further down, a tab in the card's side padding stays reachable without covering text.
    await scrollLessonToEnd(page);
    await expect(expand).not.toBeInViewport();
    const tab = page.getByRole("button", { name: "Open navigator", exact: true });
    const tabBox = (await tab.boundingBox())!;
    expect(tabBox.x).toBeGreaterThanOrEqual(wideCard.x);
    expect(tabBox.x + tabBox.width).toBeLessThanOrEqual(title.x);
    await tab.press("Enter");
    await expect(navigator).toBeVisible();
    await expect(collapse).toBeFocused();
  }
});

test("the navigator stays as the reader left it in other lessons", async ({ page }) => {
  test.skip(page.viewportSize()!.width <= 960, "The overlay always starts closed.");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(roadmapPath);

  const navigator = page.locator("#lesson-navigator");
  const separator = page.getByRole("separator", { includeHidden: true });
  const collapse = page.getByRole("button", { name: "Collapse navigator", exact: true });
  const expand = page.getByRole("button", { name: "Expand navigator", exact: true });
  await collapse.press("Enter");
  await expect(expand).toBeVisible();

  // Next changes the lesson without reloading the page.
  await visibleNextLink(page).click();
  await expect(page).toHaveURL(/\/lesson\/tech-recruiting-timeline/);
  await expect(page.getByRole("heading", { level: 1, name: /recruiting timeline/i })).toBeVisible();
  await expect(expand).toBeVisible();
  await expect(navigator).toBeHidden();

  // Links inside a lesson load a whole page. The server must already send it closed,
  // or the navigator would show until the scripts run.
  const lastLesson = navigator.locator('a[href^="/lesson/"]').last();
  const lastLessonPath = (await lastLesson.getAttribute("href"))!;
  const html = await (await page.request.get(lastLessonPath)).text();
  expect(html).toContain('aria-label="Expand navigator"');
  expect(html).not.toContain('aria-label="Collapse navigator"');
  await page.goto(lastLessonPath);
  await expect(expand).toBeVisible();
  await expect(navigator).toBeHidden();

  // Although it was hidden, the list has already scrolled to the current lesson.
  await expand.press("Enter");
  await expect(navigator.locator('[aria-current="page"]')).toBeInViewport({ ratio: 1 });

  // Reopening it and changing its width carry over too.
  await separator.press("End");
  await visibleOtherLesson(navigator).click();
  await expect(page).not.toHaveURL(new RegExp(`${lastLessonPath}$`));
  await expect(collapse).toBeVisible();
  await expect(separator).toHaveAttribute("aria-valuenow", "34");
});

test("Next and navigator remain reachable after touch-device viewport changes", async ({
  page,
  isMobile,
  hasTouch,
}) => {
  test.skip(!isMobile, "Exercises phone and tablet viewport changes.");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(roadmapPath);
  await expect(lessonContent(page)).toBeVisible();
  const initialViewport = page.viewportSize()!;
  const usesOverlay = initialViewport.width <= 960;
  await expect(
    page.getByRole("button", {
      name: usesOverlay ? "Open navigator" : "Collapse navigator",
      exact: true,
    })
  ).toBeVisible();
  await expect(visibleNextLink(page)).toBeAttached();
  const viewports = [
    { width: initialViewport.width, height: initialViewport.height - 160 },
    initialViewport,
    { width: initialViewport.height, height: initialViewport.width },
    initialViewport,
  ];
  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    // WebKit can acknowledge the resize before the body's 100dvh height updates.
    // Wait for the lesson shell to match both shrinking and growing viewports.
    await expect
      .poll(
        () =>
          page.evaluate(() => ({
            width: document.documentElement.clientWidth,
            height: document.body.clientHeight,
          })),
        { timeout: 5_000, message: "Lesson shell matches the resized viewport" }
      )
      .toEqual(viewport);
    await scrollLessonToEnd(page);
    await expectSingleLessonScroller(page);
    await expect(visibleNextLink(page)).toBeInViewport({ ratio: 1 });
  }
  const navigator = page.getByRole("complementary", { name: "Lesson navigator" });
  if (usesOverlay) {
    await page.getByRole("button", { name: "Open navigator", exact: true }).tap();
    await expect(navigator).toBeInViewport({ ratio: 1 });
    await navigator.getByRole("button", { name: "Close navigator" }).tap();
  } else {
    await expect(navigator).toBeInViewport({ ratio: 1 });
    await page.getByRole("button", { name: "Collapse navigator", exact: true }).tap();
    await expect(navigator).toBeHidden();
    // The lesson is scrolled to its end, so the edge tab is the reachable way back.
    await page.getByRole("button", { name: "Open navigator", exact: true }).tap();
    await expect(navigator).toBeInViewport({ ratio: 1 });
    await page.getByRole("button", { name: "Collapse navigator", exact: true }).tap();
  }
  await expect(page.locator("#lesson-navigator")).toHaveAttribute("aria-hidden", "true");
  await expect(page.locator("#lesson-navigator")).toBeHidden();
  await expect(page.locator("#lesson-navigator")).toHaveAttribute("inert", "");
  await expectSingleLessonScroller(page);
  await activateVisibleLink(page, visibleNextLink(page), hasTouch);
  await expect(page).toHaveURL(/\/lesson\/tech-recruiting-timeline/);
});
