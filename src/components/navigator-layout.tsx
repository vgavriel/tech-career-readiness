"use client";

import { usePathname, useSearchParams } from "next/navigation";
import {
  createContext,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { pushLessonHash, useLessonHash } from "@/hooks/use-lesson-hash";
import {
  getInitialNavigatorState,
  NAVIGATOR_WIDTHS,
  type NavigatorWidth,
  saveNavigatorState,
} from "@/lib/navigator-state";

type NavigatorLayoutProps = {
  navigator: React.ReactNode;
  children: React.ReactNode;
  /**
   * Route key for the lesson children rendered by the server.
   */
  renderedLessonRouteKey?: string;
  /**
   * Value of the `NAVIGATOR_COOKIE` cookie sent with the page request.
   */
  savedNavigatorState?: string;
};

const MIN_WIDTH = NAVIGATOR_WIDTHS[0];
const MAX_WIDTH = NAVIGATOR_WIDTHS[NAVIGATOR_WIDTHS.length - 1];
const GRID_TEMPLATE_BY_WIDTH: Record<NavigatorWidth, string> = {
  20: "grid-cols-[20%_12px_minmax(0,1fr)]",
  22: "grid-cols-[22%_12px_minmax(0,1fr)]",
  24: "grid-cols-[24%_12px_minmax(0,1fr)]",
  26: "grid-cols-[26%_12px_minmax(0,1fr)]",
  28: "grid-cols-[28%_12px_minmax(0,1fr)]",
  30: "grid-cols-[30%_12px_minmax(0,1fr)]",
  32: "grid-cols-[32%_12px_minmax(0,1fr)]",
  34: "grid-cols-[34%_12px_minmax(0,1fr)]",
};
/**
 * Collapsing gives the lesson the full width; its card then holds the toggle.
 * The hidden navigator leaves the grid, so only the separator precedes the lesson.
 */
const COLLAPSED_GRID_CLASS = "grid-cols-[0px_minmax(0,1fr)]";
/**
 * Width a collapsed navigator keeps while hidden, so its list wraps and scrolls to
 * the current lesson just as it will once reopened.
 */
const HIDDEN_WIDTH_CLASS: Record<NavigatorWidth, string> = {
  20: "w-[20%]",
  22: "w-[22%]",
  24: "w-[24%]",
  26: "w-[26%]",
  28: "w-[28%]",
  30: "w-[30%]",
  32: "w-[32%]",
  34: "w-[34%]",
};
/**
 * Reader scroll distance at which the toggle in the lesson card has left the view.
 */
const TOGGLE_HIDDEN_SCROLL_TOP = 72;
/**
 * Grace period before showing the navigation overlay.
 *
 * @remarks
 * App Router does not expose a deterministic "this navigation missed cache"
 * signal here. The only reliable signals are the click and the committed route,
 * so this short UX grace window prevents a flash on fast cached navigations
 * while still surfacing feedback for navigations that remain pending.
 */
export const LESSON_NAVIGATION_INDICATOR_DELAY_MS = 150;
export const LESSON_NAVIGATION_FAILSAFE_MS = 10_000;

type PendingLessonNavigation = {
  fromPath: string;
  targetPath: string;
};

/**
 * Compare pending navigation snapshots without relying on object identity.
 */
const isSamePendingLessonNavigation = (
  first: PendingLessonNavigation | null,
  second: PendingLessonNavigation
) => first?.fromPath === second.fromPath && first.targetPath === second.targetPath;

/**
 * Clamp a numeric value between a minimum and maximum.
 */
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

type NavigatorToggleState = {
  isCollapsed: boolean;
  isMobile: boolean;
  toggle: () => void;
  toggleRef: RefObject<HTMLButtonElement | null>;
};

const NavigatorToggleContext = createContext<NavigatorToggleState | null>(null);

/**
 * Desktop button that hides or shows the navigator, wherever it is placed.
 */
const NavigatorToggle = ({
  isCollapsed,
  toggle,
  toggleRef,
  className,
}: Omit<NavigatorToggleState, "isMobile"> & { className: string }) => (
  <button
    ref={toggleRef}
    type="button"
    onClick={toggle}
    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[color:var(--ink-700)] transition-colors hover:bg-[color:var(--wash-200)] hover:text-[color:var(--ink-900)] ${className}`}
    aria-label={isCollapsed ? "Expand navigator" : "Collapse navigator"}
    aria-controls="lesson-navigator"
    title={isCollapsed ? "Show curriculum" : "Hide curriculum"}
  >
    <svg
      aria-hidden="true"
      className="h-5 w-5"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
    >
      {!isCollapsed ? (
        <path d="M9 4H6a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h3z" fill="currentColor" opacity={0.2} />
      ) : null}
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <path d="M9 4v16" />
    </svg>
  </button>
);

/**
 * Button that reopens a collapsed desktop navigator, for the first row of the
 * lesson card. Renders nothing while the navigator is open or on mobile.
 *
 * @remarks
 * Every page using `NavigatorLayout` needs one: the layout has no other button at
 * the top of the lesson. The margins line the icon up with the title below it and
 * keep the button from making the row taller.
 */
export function NavigatorExpandButton() {
  const state = useContext(NavigatorToggleContext);
  if (!state || state.isMobile || !state.isCollapsed) {
    return null;
  }

  return (
    <NavigatorToggle
      isCollapsed
      toggle={state.toggle}
      toggleRef={state.toggleRef}
      className="-my-2 -ml-2.5 -mr-1"
    />
  );
}

/**
 * Layout shell that hosts the lesson navigator and main content.
 *
 * @remarks
 * The navigator and the lesson each sit in one card directly on the page
 * background, with their top edges level. Collapsing the navigator gives the
 * lesson the full width. On mobile the navigator's card becomes an overlay.
 *
 * Every lesson is a new page and mounts a new layout, so the desktop state is
 * saved and handed to the next one.
 */
export default function NavigatorLayout({
  navigator,
  children,
  renderedLessonRouteKey,
  savedNavigatorState,
}: NavigatorLayoutProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const lessonHash = useLessonHash();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mainRef = useRef<HTMLElement | null>(null);
  const toggleRef = useRef<HTMLButtonElement | null>(null);
  const edgeTabRef = useRef<HTMLButtonElement | null>(null);
  const moveFocusToToggleRef = useRef(false);
  const [initialState] = useState(() => getInitialNavigatorState(savedNavigatorState));
  const [navigatorWidth, setNavigatorWidth] = useState(initialState.width);
  const [isCollapsed, setIsCollapsed] = useState(initialState.isCollapsed);
  const [isDragging, setIsDragging] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [isToggleScrolledAway, setIsToggleScrolledAway] = useState(false);
  const [pendingLessonNavigation, setPendingLessonNavigation] =
    useState<PendingLessonNavigation | null>(null);
  const [indicatorReadyNavigation, setIndicatorReadyNavigation] =
    useState<PendingLessonNavigation | null>(null);
  const isCollapsedRef = useRef(isCollapsed);
  const lastSavedStateRef = useRef(initialState);
  const collapsedByMediaRef = useRef(false);
  const collapsedStateBeforeAutoRef = useRef(false);
  const currentLessonRouteKey = useMemo(() => {
    const currentSearch = searchParams.toString();
    return currentSearch ? `${pathname}?${currentSearch}` : pathname;
  }, [pathname, searchParams]);

  useEffect(() => {
    isCollapsedRef.current = isCollapsed;
    if (moveFocusToToggleRef.current) {
      moveFocusToToggleRef.current = false;
      (edgeTabRef.current ?? toggleRef.current)?.focus({ preventScroll: true });
    }
  }, [isCollapsed]);

  useEffect(() => {
    // The mobile overlay always starts closed, which says nothing about the desktop choice.
    const last = lastSavedStateRef.current;
    if (isMobile || (last.isCollapsed === isCollapsed && last.width === navigatorWidth)) {
      return;
    }

    const state = { isCollapsed, width: navigatorWidth };
    lastSavedStateRef.current = state;
    saveNavigatorState(state);
  }, [isCollapsed, isMobile, navigatorWidth]);

  /**
   * Hide or show the desktop navigator. The button that was pressed is replaced by
   * one in another place, so keyboard focus has to follow it.
   */
  const toggleNavigator = useCallback(() => {
    const focused = document.activeElement;
    moveFocusToToggleRef.current =
      focused !== null && (focused === toggleRef.current || focused === edgeTabRef.current);
    setIsCollapsed((collapsed) => !collapsed);
  }, []);
  const toggleState = useMemo(
    () => ({ isCollapsed, isMobile, toggle: toggleNavigator, toggleRef }),
    [isCollapsed, isMobile, toggleNavigator]
  );

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const container = containerRef.current;
    if (!container || typeof ResizeObserver === "undefined") {
      return;
    }

    const clearPendingNavigationIfHidden = () => {
      const rect = container.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        return;
      }

      setPendingLessonNavigation(null);
      setIndicatorReadyNavigation(null);
    };

    const resizeObserver = new ResizeObserver(clearPendingNavigationIfHidden);
    resizeObserver.observe(container);

    return () => resizeObserver.disconnect();
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const media = window.matchMedia("(max-width: 960px)");
    /**
     * Sync collapse state when switching between mobile and desktop widths.
     */
    const handleChange = () => {
      const matches = media.matches;
      setIsMobile(matches);
      if (matches) {
        collapsedByMediaRef.current = true;
        collapsedStateBeforeAutoRef.current = isCollapsedRef.current;
        setIsCollapsed(true);
        return;
      }

      if (collapsedByMediaRef.current) {
        setIsCollapsed(collapsedStateBeforeAutoRef.current);
        collapsedByMediaRef.current = false;
      }
    };

    handleChange();
    media.addEventListener("change", handleChange);

    return () => media.removeEventListener("change", handleChange);
  }, []);

  const handlePointerDown = useCallback(
    (event: ReactPointerEvent) => {
      if (isMobile || !containerRef.current) {
        return;
      }

      event.preventDefault();
      setIsDragging(true);

      /**
       * Track pointer movement to resize the navigator column.
       */
      const handlePointerMove = (moveEvent: PointerEvent) => {
        if (!containerRef.current) {
          return;
        }

        const rect = containerRef.current.getBoundingClientRect();
        const nextPercent = ((moveEvent.clientX - rect.left) / rect.width) * 100;
        const clamped = clamp(nextPercent, MIN_WIDTH, MAX_WIDTH);
        const closest = NAVIGATOR_WIDTHS.reduce((best, candidate) =>
          Math.abs(candidate - clamped) < Math.abs(best - clamped) ? candidate : best
        );

        setNavigatorWidth(closest);
        setIsCollapsed(false);
      };

      /**
       * Stop tracking pointer movement when dragging ends.
       */
      const handlePointerUp = () => {
        setIsDragging(false);
        window.removeEventListener("pointermove", handlePointerMove);
        window.removeEventListener("pointerup", handlePointerUp);
      };

      window.addEventListener("pointermove", handlePointerMove);
      window.addEventListener("pointerup", handlePointerUp);
    },
    [isMobile]
  );

  const handleResizeKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLDivElement>) => {
      if (isMobile) {
        return;
      }
      const currentIndex = NAVIGATOR_WIDTHS.indexOf(navigatorWidth);

      if (event.key === "ArrowLeft") {
        event.preventDefault();
        if (isCollapsed) {
          return;
        }
        if (currentIndex <= 0) {
          setIsCollapsed(true);
          return;
        }
        setNavigatorWidth(NAVIGATOR_WIDTHS[currentIndex - 1]);
        return;
      }

      if (event.key === "ArrowRight") {
        event.preventDefault();
        if (isCollapsed) {
          setIsCollapsed(false);
          setNavigatorWidth(MIN_WIDTH);
          return;
        }
        if (currentIndex >= NAVIGATOR_WIDTHS.length - 1) {
          return;
        }
        setNavigatorWidth(NAVIGATOR_WIDTHS[currentIndex + 1]);
        return;
      }

      if (event.key === "Home") {
        event.preventDefault();
        setIsCollapsed(false);
        setNavigatorWidth(MIN_WIDTH);
      }

      if (event.key === "End") {
        event.preventDefault();
        setIsCollapsed(false);
        setNavigatorWidth(MAX_WIDTH);
      }
    },
    [isCollapsed, isMobile, navigatorWidth]
  );

  const gridClass = useMemo(() => {
    if (isMobile) {
      return "grid-cols-1";
    }
    return isCollapsed ? COLLAPSED_GRID_CLASS : GRID_TEMPLATE_BY_WIDTH[navigatorWidth];
  }, [isCollapsed, isMobile, navigatorWidth]);
  const showMobileOverlay = isMobile && !isCollapsed;
  const showEdgeTab = isCollapsed && (isMobile || isToggleScrolledAway);

  const findHashTarget = useCallback((hash: string) => {
    const trimmed = hash.trim();
    if (!trimmed || !trimmed.startsWith("#") || trimmed.length < 2) {
      return null;
    }

    let id = trimmed.slice(1);
    try {
      id = decodeURIComponent(id);
    } catch {
      // A malformed escape can still be part of a literal element ID.
    }

    // Published Google Docs use id="h.…", while edit links use #heading=h.….
    // Prefer a literal ID so ordinary HTML fragments keep their meaning.
    const headingId = new URLSearchParams(id).get("heading");
    for (const candidate of [id, headingId]) {
      if (!candidate) continue;
      const target = document.getElementById(candidate);
      if (target && mainRef.current?.contains(target)) return target;
    }
    return null;
  }, []);

  const scrollToHash = useCallback(
    (hash: string, behavior: ScrollBehavior = "auto") => {
      const main = mainRef.current;
      if (!main) {
        return false;
      }

      const target = findHashTarget(hash);
      if (!target) {
        return false;
      }

      const mainRect = main.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();
      // Leave breathing room below the reader's clipping edge.
      const nextTop = Math.max(0, targetRect.top - mainRect.top + main.scrollTop - 16);
      main.scrollTo({ top: nextTop, behavior });

      document.body.scrollTop = 0;
      document.documentElement.scrollTop = 0;
      return true;
    },
    [findHashTarget]
  );

  useEffect(() => {
    const main = mainRef.current;
    if (!main || (renderedLessonRouteKey && renderedLessonRouteKey !== currentLessonRouteKey)) {
      return;
    }

    let observer: MutationObserver | undefined;
    /**
     * Retry an incoming deep link when streamed lesson HTML arrives. Disconnect
     * after success so later content changes cannot pull the reader back.
     */
    const handleHash = () => {
      observer?.disconnect();
      const hash = window.location.hash;
      if (!hash || scrollToHash(hash)) return;

      observer = new MutationObserver(() => {
        if (window.location.hash !== hash || scrollToHash(hash)) observer?.disconnect();
      });
      observer.observe(main, { childList: true, subtree: true });
    };

    // The mobile layout widens the reader after hydration. Recompute the target
    // after that reflow so a position measured in the narrow desktop grid is not retained.
    handleHash();
    return () => {
      observer?.disconnect();
    };
  }, [currentLessonRouteKey, renderedLessonRouteKey, lessonHash, isMobile, scrollToHash]);

  const handleMainClick = useCallback(
    (event: React.MouseEvent<HTMLElement>) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.altKey ||
        event.ctrlKey ||
        event.shiftKey
      )
        return;

      const target = event.target as HTMLElement | null;
      const anchor = target?.closest("a[href]");
      if (
        !(anchor instanceof HTMLAnchorElement) ||
        anchor.hasAttribute("download") ||
        (anchor.target && anchor.target !== "_self")
      ) {
        return;
      }

      const href = anchor.getAttribute("href");
      if (!href) {
        return;
      }

      let url: URL;
      try {
        url = new URL(href, window.location.href);
      } catch {
        return;
      }
      if (
        url.origin !== window.location.origin ||
        url.pathname !== window.location.pathname ||
        url.search !== window.location.search ||
        !findHashTarget(url.hash)
      ) {
        return;
      }

      event.preventDefault();

      if (window.location.hash !== url.hash) {
        // Scroll in the effect after hash-dependent lesson content has rendered.
        pushLessonHash(url.hash);
      } else {
        scrollToHash(url.hash);
      }
    },
    [findHashTarget, scrollToHash]
  );

  const handleNavigatorClick = useCallback(
    (event: ReactMouseEvent<HTMLElement>) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.altKey ||
        event.ctrlKey ||
        event.shiftKey
      ) {
        return;
      }

      const target = event.target as HTMLElement | null;
      const anchor = target?.closest("a[href]");
      if (!(anchor instanceof HTMLAnchorElement)) {
        return;
      }

      if (anchor.target && anchor.target !== "_self") {
        return;
      }

      const href = anchor.getAttribute("href");
      if (!href) {
        return;
      }

      let url: URL;
      try {
        url = new URL(href, window.location.href);
      } catch {
        return;
      }

      if (url.origin !== window.location.origin || !url.pathname.startsWith("/lesson/")) {
        return;
      }

      const targetSearch = url.searchParams.toString();
      const targetPath = targetSearch ? `${url.pathname}?${targetSearch}` : url.pathname;

      if (targetPath === currentLessonRouteKey) {
        return;
      }

      setPendingLessonNavigation({
        fromPath: currentLessonRouteKey,
        targetPath,
      });
      setIndicatorReadyNavigation(null);
      mainRef.current?.scrollTo?.({ top: 0, behavior: "auto" });
      if (isMobile) {
        setIsCollapsed(true);
      }
    },
    [currentLessonRouteKey, isMobile]
  );

  useEffect(() => {
    if (!pendingLessonNavigation) {
      return;
    }

    const indicatorTimer = window.setTimeout(() => {
      setIndicatorReadyNavigation(pendingLessonNavigation);
    }, LESSON_NAVIGATION_INDICATOR_DELAY_MS);
    const failsafeTimer = window.setTimeout(() => {
      setPendingLessonNavigation((currentPending) =>
        isSamePendingLessonNavigation(currentPending, pendingLessonNavigation)
          ? null
          : currentPending
      );
      setIndicatorReadyNavigation((currentNavigation) =>
        isSamePendingLessonNavigation(currentNavigation, pendingLessonNavigation)
          ? null
          : currentNavigation
      );
    }, LESSON_NAVIGATION_FAILSAFE_MS);

    return () => {
      window.clearTimeout(indicatorTimer);
      window.clearTimeout(failsafeTimer);
    };
  }, [pendingLessonNavigation]);

  useEffect(() => {
    if (!pendingLessonNavigation || currentLessonRouteKey === pendingLessonNavigation.fromPath) {
      return;
    }

    const settledNavigation = pendingLessonNavigation;
    const settleTimer = window.setTimeout(() => {
      setPendingLessonNavigation((currentPending) =>
        isSamePendingLessonNavigation(currentPending, settledNavigation) ? null : currentPending
      );
      setIndicatorReadyNavigation((currentNavigation) =>
        isSamePendingLessonNavigation(currentNavigation, settledNavigation)
          ? null
          : currentNavigation
      );
    }, 0);

    return () => window.clearTimeout(settleTimer);
  }, [currentLessonRouteKey, pendingLessonNavigation]);

  useEffect(() => {
    if (
      !pendingLessonNavigation ||
      !renderedLessonRouteKey ||
      renderedLessonRouteKey === pendingLessonNavigation.fromPath
    ) {
      return;
    }

    const settledNavigation = pendingLessonNavigation;
    const settleTimer = window.setTimeout(() => {
      setPendingLessonNavigation((currentPending) =>
        isSamePendingLessonNavigation(currentPending, settledNavigation) ? null : currentPending
      );
      setIndicatorReadyNavigation((currentNavigation) =>
        isSamePendingLessonNavigation(currentNavigation, settledNavigation)
          ? null
          : currentNavigation
      );
    }, 0);

    return () => window.clearTimeout(settleTimer);
  }, [pendingLessonNavigation, renderedLessonRouteKey]);

  const isLessonNavigationPending = Boolean(
    pendingLessonNavigation &&
    isSamePendingLessonNavigation(indicatorReadyNavigation, pendingLessonNavigation) &&
    currentLessonRouteKey === pendingLessonNavigation.fromPath &&
    (!renderedLessonRouteKey || renderedLessonRouteKey === pendingLessonNavigation.fromPath)
  );

  return (
    <div
      ref={containerRef}
      className={`page-content relative mx-auto grid h-full min-h-0 w-full max-w-[1400px] grid-rows-[minmax(0,1fr)] items-start gap-0 px-2 sm:px-3 md:px-6 ${gridClass}`}
    >
      {showEdgeTab ? (
        // On desktop it sits in the lesson card's side padding, so it never covers text.
        <button
          ref={edgeTabRef}
          type="button"
          onClick={toggleNavigator}
          className={`absolute top-4 z-30 flex h-10 items-center justify-center rounded-r-full border border-l-0 border-[color:var(--line-soft)] bg-[color:var(--wash-0)] text-[color:var(--ink-700)] shadow-[var(--shadow-soft)] transition hover:border-[color:var(--ink-900)] ${
            isMobile ? "left-0 w-6" : "left-[25px] w-7"
          }`}
          aria-label="Open navigator"
          aria-controls="lesson-navigator"
        >
          <svg
            aria-hidden="true"
            className="h-3.5 w-3.5 rotate-180 transition"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 6l-6 6 6 6" />
          </svg>
        </button>
      ) : null}
      {showMobileOverlay ? (
        <button
          type="button"
          aria-label="Close navigator"
          onClick={() => setIsCollapsed(true)}
          className="absolute inset-0 z-20 bg-[color:var(--scrim)]/20"
        />
      ) : null}
      {!isMobile && !isCollapsed ? (
        // The offsets center it on the navigator's title row and over its column of arrows.
        <NavigatorToggle
          isCollapsed={false}
          toggle={toggleNavigator}
          toggleRef={toggleRef}
          className="absolute left-[33px] top-[37px] z-40"
        />
      ) : null}
      <aside
        id="lesson-navigator"
        aria-label="Lesson navigator"
        onClickCapture={handleNavigatorClick}
        className={`min-h-0 overflow-hidden ${
          isMobile
            ? `absolute inset-y-0 left-0 z-30 h-full w-[min(92vw,360px)] transform rounded-2xl border border-[color:var(--line-soft)] bg-[color:var(--wash-0)] shadow-[var(--shadow-card)] transition-transform duration-200 ${
                isCollapsed ? "-translate-x-full invisible pointer-events-none" : "translate-x-0"
              }`
            : `h-full ${
                isCollapsed
                  ? `invisible pointer-events-none absolute left-0 top-0 ${HIDDEN_WIDTH_CLASS[navigatorWidth]}`
                  : ""
              }`
        }`}
        aria-hidden={isCollapsed}
        inert={isCollapsed}
      >
        <div className="flex h-full flex-col">
          {isMobile ? (
            <div className="flex items-center justify-between border-b border-[color:var(--line-soft)] py-3 pl-5 pr-4">
              <span className="text-sm font-semibold text-[color:var(--ink-700)]">
                Lesson navigator
              </span>
              <button
                type="button"
                onClick={() => setIsCollapsed(true)}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[color:var(--line-soft)] bg-[color:var(--wash-0)] text-[color:var(--ink-700)] transition hover:border-[color:var(--ink-900)]"
                aria-label="Close navigator"
              >
                <svg
                  aria-hidden="true"
                  className="h-3.5 w-3.5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 6l12 12M18 6l-12 12" />
                </svg>
              </button>
            </div>
          ) : null}
          {/* One structure for both layouts, so rotating a tablet keeps the open modules. */}
          <div className={`min-h-0 flex-1 ${isMobile ? "" : "pb-6 pr-0.5 pt-6"}`}>
            <div
              className={`h-full ${
                isMobile
                  ? ""
                  : "overflow-hidden rounded-2xl border border-[color:var(--line-soft)] bg-[color:var(--wash-0)] shadow-[var(--shadow-soft)]"
              }`}
              data-testid="lesson-navigator-card"
            >
              {navigator}
            </div>
          </div>
        </div>
      </aside>

      {!isMobile ? (
        <div
          className={`group relative z-40 flex h-full min-h-0 items-center justify-center touch-none ${
            isDragging ? "cursor-col-resize" : "cursor-ew-resize"
          } ${isCollapsed ? "-ml-3 w-3" : ""}`}
          onPointerDown={handlePointerDown}
          role="separator"
          tabIndex={0}
          aria-controls="lesson-navigator"
          aria-orientation="vertical"
          aria-valuemin={0}
          aria-valuemax={MAX_WIDTH}
          aria-valuenow={isCollapsed ? 0 : navigatorWidth}
          aria-valuetext={
            isCollapsed ? "Navigator collapsed" : `Navigator width ${navigatorWidth}%`
          }
          onKeyDown={handleResizeKeyDown}
        >
          <div
            className={`absolute inset-y-6 left-1/2 w-px -translate-x-1/2 bg-[color:var(--line-strong)] transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 ${
              isDragging ? "opacity-100" : "opacity-0"
            }`}
          />
        </div>
      ) : null}

      <main
        id="main-content"
        tabIndex={-1}
        ref={mainRef}
        onClickCapture={handleMainClick}
        onScroll={(event) =>
          setIsToggleScrolledAway(event.currentTarget.scrollTop > TOGGLE_HIDDEN_SCROLL_TOP)
        }
        aria-busy={isLessonNavigationPending}
        className={`scroll-panel relative -mr-2 flex h-full min-h-0 min-w-0 flex-col gap-6 overflow-y-auto overscroll-y-contain pb-4 pr-2 pt-4 sm:-mr-3 sm:pr-3 md:-mr-6 md:pb-6 md:pr-6 md:pt-6 ${
          isMobile || isCollapsed ? "-ml-2 pl-2 sm:-ml-3 sm:pl-3 md:-ml-6 md:pl-6" : "pl-0.5"
        }`}
      >
        <div
          className={`flex shrink-0 flex-col gap-6 transition-opacity ${
            isLessonNavigationPending ? "opacity-30" : ""
          }`}
        >
          <NavigatorToggleContext value={toggleState}>{children}</NavigatorToggleContext>
        </div>
        {isLessonNavigationPending ? (
          <div
            className="absolute inset-0 z-20 flex min-h-full items-start justify-center px-4 py-8"
            data-testid="lesson-navigation-loading"
          >
            <div
              className="mt-10 flex w-full max-w-md items-center gap-3 rounded-xl border border-[color:var(--line-soft)] bg-[color:var(--wash-0)] px-4 py-3 text-sm font-semibold text-[color:var(--ink-700)] shadow-[var(--shadow-card)]"
              role="status"
              aria-atomic="true"
            >
              <span
                aria-hidden="true"
                className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-[color:var(--line-soft)] border-t-[color:var(--accent-700)]"
              />
              <span>Loading lesson...</span>
            </div>
          </div>
        ) : null}
      </main>
    </div>
  );
}
