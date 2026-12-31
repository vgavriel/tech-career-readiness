/**
 * Navigator widths the reader can choose, as a percentage of the lesson page.
 */
export const NAVIGATOR_WIDTHS = [20, 22, 24, 26, 28, 30, 32, 34] as const;

export type NavigatorWidth = (typeof NAVIGATOR_WIDTHS)[number];

/**
 * How the reader last left the desktop navigator.
 */
export type NavigatorState = {
  isCollapsed: boolean;
  width: NavigatorWidth;
};

export const DEFAULT_NAVIGATOR_STATE: NavigatorState = { isCollapsed: false, width: 26 };

/**
 * Browser-only preference; independent of account and progress settings.
 *
 * @remarks
 * A cookie rather than localStorage, because the server needs it to send the
 * lesson already laid out. Links inside lessons load a whole new page, so the
 * navigator would otherwise flash open on each one.
 */
export const NAVIGATOR_COOKIE = "tcr-navigator";
const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

/**
 * Latest state in this page load. Newer than the cookie value in a cached lesson,
 * and still there when the browser blocks cookies. Never set on the server.
 */
let latestState: NavigatorState | null = null;

/**
 * Read a saved value such as "closed:26". Anything unexpected gives the default.
 */
export const parseNavigatorState = (value: string | undefined): NavigatorState => {
  const match = /^(open|closed):(\d+)$/.exec(value ?? "");
  const width = NAVIGATOR_WIDTHS.find((candidate) => String(candidate) === match?.[2]);
  return match && width ? { isCollapsed: match[1] === "closed", width } : DEFAULT_NAVIGATOR_STATE;
};

/**
 * Get the state a new lesson page starts with, given the cookie the server received.
 */
export const getInitialNavigatorState = (cookieValue: string | undefined): NavigatorState =>
  latestState ?? parseNavigatorState(cookieValue);

/**
 * Remember the state for the next lesson and the next visit. Browser only.
 */
export const saveNavigatorState = (state: NavigatorState) => {
  latestState = state;
  const value = `${state.isCollapsed ? "closed" : "open"}:${state.width}`;
  const secure = window.location.protocol === "https:" ? "; secure" : "";
  document.cookie = `${NAVIGATOR_COOKIE}=${value}; path=/; max-age=${COOKIE_MAX_AGE_SECONDS}; samesite=lax${secure}`;
};
