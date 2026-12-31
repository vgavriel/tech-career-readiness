import { beforeEach, describe, expect, it, vi } from "vitest";

import type * as NavigatorStateModule from "@/lib/navigator-state";

describe("navigator state", () => {
  let navigatorState: typeof NavigatorStateModule;

  /** A new page load starts with a fresh module; only the cookie carries over. */
  const loadPage = async () => {
    vi.resetModules();
    navigatorState = await import("@/lib/navigator-state");
  };

  beforeEach(async () => {
    document.cookie = "tcr-navigator=; path=/; max-age=0";
    await loadPage();
  });

  it.each([
    ["closed:26", { isCollapsed: true, width: 26 }],
    ["open:34", { isCollapsed: false, width: 34 }],
  ])("reads %s", (value, expected) => {
    expect(navigatorState.parseNavigatorState(value)).toEqual(expected);
  });

  it.each([undefined, "", "closed", "closed:27", "closed:26:1", "hidden:26", "open:9999"])(
    "falls back to the default for %s",
    (value) => {
      expect(navigatorState.parseNavigatorState(value)).toEqual({ isCollapsed: false, width: 26 });
    }
  );

  it("prefers this page load's choice over the cookie a cached lesson was built with", () => {
    navigatorState.saveNavigatorState({ isCollapsed: true, width: 30 });

    expect(navigatorState.getInitialNavigatorState("open:26")).toEqual({
      isCollapsed: true,
      width: 30,
    });
  });

  it("restores the choice from the cookie after a full page load", async () => {
    navigatorState.saveNavigatorState({ isCollapsed: true, width: 30 });
    await loadPage();

    expect(navigatorState.getInitialNavigatorState(undefined).isCollapsed).toBe(false);
    const cookie = document.cookie
      .split("; ")
      .find((entry) => entry.startsWith(`${navigatorState.NAVIGATOR_COOKIE}=`));
    expect(navigatorState.getInitialNavigatorState(cookie?.split("=")[1])).toEqual({
      isCollapsed: true,
      width: 30,
    });
  });
});
