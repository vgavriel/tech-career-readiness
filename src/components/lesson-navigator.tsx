"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef } from "react";

import { useFocus } from "@/components/focus-provider";
import { useProgress } from "@/components/progress-provider";
import SignInCta from "@/components/sign-in-cta";
import { FOCUS_OPTIONS } from "@/lib/focus-options";
import { orderModulesForFocus } from "@/lib/focus-order";
import { isExtraCreditLesson } from "@/lib/lesson-classification";
import {
  getModuleProgressSnapshot,
  isCurrentModuleVisibleForFocus,
  summarizeVisibleLessonProgress,
} from "@/lib/lesson-navigator";
import type { RoadmapLesson, RoadmapModule } from "@/lib/roadmap-types";

/**
 * Props for the lesson navigator rail.
 */
type LessonNavigatorProps = {
  modules: RoadmapModule[];
  currentLessonSlug: string;
  currentModuleKey: string | null;
};

type NavigatorLesson = RoadmapLesson;

type LessonCompletionSource = "toggle" | "navigator";

type UpdateLessonCompletion = (
  lessonSlug: string,
  completed: boolean,
  source?: LessonCompletionSource
) => Promise<void>;

/**
 * Build a stable DOM id for scrolling to a lesson entry.
 */
const buildLessonId = (lessonSlug: string) =>
  `navigator-lesson-${lessonSlug.replace(/[^a-z0-9-]/gi, "-")}`;

type NavigatorLessonRowProps = {
  lesson: NavigatorLesson;
  moduleOrder: number;
  currentLessonSlug: string;
  isReady: boolean;
  isMerging: boolean;
  isLessonCompleted: (lessonSlug: string) => boolean;
  setLessonCompletion: UpdateLessonCompletion;
  showExtraTag?: boolean;
};

/**
 * Check glyph shared by completed modules and completed lessons.
 */
const CheckIcon = () => (
  <svg
    aria-hidden="true"
    className="h-3 w-3"
    fill="none"
    viewBox="0 0 24 24"
    stroke="currentColor"
    strokeWidth={3}
  >
    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
  </svg>
);

/**
 * Disclosure arrow in the panel's left column. Points right when closed, down when open.
 */
const DisclosureIcon = ({ className }: { className: string }) => (
  <svg
    aria-hidden="true"
    className={`h-4 w-4 shrink-0 text-[color:var(--ink-500)] transition-transform ${className}`}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
  >
    <path strokeLinecap="round" strokeLinejoin="round" d="M9 6l6 6-6 6" />
  </svg>
);

/**
 * Shared row layout: arrow on the left, then the label, count, and check columns.
 *
 * @remarks
 * Rows span the full width of a scrolling panel, so the focus ring is drawn
 * inside the row, where the panel can't clip it.
 */
const summaryRowClass =
  "summary-clean flex min-h-11 cursor-pointer items-center gap-3 pl-5 pr-4 text-sm font-semibold transition-colors hover:bg-[color:var(--wash-50)] focus-visible:-outline-offset-3!";

/**
 * Label and count sit side by side when the panel has room, and stack when it's narrow.
 */
const summaryLabelClass =
  "flex min-w-0 flex-1 flex-col @min-[17rem]:flex-row @min-[17rem]:items-center @min-[17rem]:gap-3";

/**
 * Render a single lesson row with completion controls.
 */
const NavigatorLessonRow = ({
  lesson,
  moduleOrder,
  currentLessonSlug,
  isReady,
  isMerging,
  isLessonCompleted,
  setLessonCompletion,
  showExtraTag = false,
}: NavigatorLessonRowProps) => {
  const isActive = lesson.slug === currentLessonSlug;
  const isCompleted = isReady && isLessonCompleted(lesson.slug);
  const isExtra = isExtraCreditLesson(lesson);
  const isDisabled = !isReady || isMerging;
  const metaTextColor = isActive ? "text-[color:var(--ink-700)]" : "text-[color:var(--ink-600)]";

  return (
    <div
      // Padding lines the text up with the module titles and the button with the module checks.
      className={`flex min-h-11 items-center gap-3 rounded-xl border py-1 pl-3 pr-[7px] text-sm transition-colors @min-[17rem]:pl-[39px] ${
        isActive
          ? "border-[color:var(--accent-700)] bg-[color:var(--accent-300)] text-[color:var(--ink-900)]"
          : "border-transparent bg-[color:var(--wash-0)] text-[color:var(--ink-700)] hover:bg-[color:var(--wash-50)]"
      }`}
    >
      <Link
        href={`/lesson/${lesson.slug}`}
        data-analytics-nav="lesson_navigator"
        className="no-underline flex min-w-0 flex-1 flex-wrap items-center gap-2 py-1"
        aria-current={isActive ? "page" : undefined}
        id={buildLessonId(lesson.slug)}
      >
        <span className="text-sm font-semibold text-[color:var(--ink-900)]">
          <span className={`text-sm font-semibold ${metaTextColor}`}>
            {moduleOrder}.{lesson.order}
          </span>{" "}
          {lesson.title}
        </span>
        {showExtraTag && isExtra ? (
          <span className="rounded-full border border-[color:var(--line-soft)] bg-[color:var(--wash-0)] px-2 py-0.5 text-sm font-semibold text-[color:var(--ink-600)]">
            Extra credit
          </span>
        ) : null}
      </Link>
      <button
        type="button"
        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition disabled:cursor-not-allowed disabled:opacity-60 ${
          isCompleted
            ? "border-[color:var(--accent-700)] bg-[color:var(--accent-700)] text-[color:var(--wash-0)]"
            : "border-[color:var(--control-outline)] bg-[color:var(--wash-0)] text-[color:var(--ink-600)]"
        }`}
        aria-pressed={isCompleted}
        aria-label={
          isCompleted ? `Mark ${lesson.title} incomplete` : `Mark ${lesson.title} complete`
        }
        disabled={isDisabled}
        onClick={() => void setLessonCompletion(lesson.slug, !isCompleted, "navigator")}
      >
        {isCompleted ? <CheckIcon /> : null}
      </button>
    </div>
  );
};

/**
 * Render the lesson navigator with progress controls and focus filtering.
 *
 * @remarks
 * Fills the panel drawn by `NavigatorLayout`: a card on desktop, an overlay on
 * mobile. The title leaves room for the layout's desktop collapse button.
 */
export default function LessonNavigator({
  modules,
  currentLessonSlug,
  currentModuleKey,
}: LessonNavigatorProps) {
  const { focusKey, setFocusKey } = useFocus();
  const {
    isLessonCompleted,
    isReady,
    isAuthenticated,
    isMerging,
    progressError,
    clearProgressError,
    setLessonCompletion,
  } = useProgress();
  const router = useRouter();
  const scrollPanelRef = useRef<HTMLDivElement | null>(null);
  const lastScrollKeyRef = useRef<string | null>(null);

  const visibleModules = useMemo(
    () => orderModulesForFocus(modules, focusKey),
    [modules, focusKey]
  );

  const isCurrentModuleVisible = useMemo(
    () =>
      isCurrentModuleVisibleForFocus({
        focusKey,
        currentModuleKey,
        visibleModules,
      }),
    [currentModuleKey, focusKey, visibleModules]
  );

  useEffect(() => {
    if (!focusKey || isCurrentModuleVisible) {
      return;
    }

    const firstLesson = visibleModules[0]?.lessons[0];
    if (firstLesson && firstLesson.slug !== currentLessonSlug) {
      router.replace(`/lesson/${firstLesson.slug}`);
    }
  }, [currentLessonSlug, focusKey, isCurrentModuleVisible, router, visibleModules]);

  useEffect(() => {
    if (typeof window === "undefined" || !isCurrentModuleVisible) {
      return;
    }

    const scrollPanel = scrollPanelRef.current;
    if (!scrollPanel) {
      return;
    }

    const scrollKey = `${currentLessonSlug}-${focusKey ?? "all"}`;
    if (lastScrollKeyRef.current === scrollKey) {
      return;
    }

    const target = document.getElementById(buildLessonId(currentLessonSlug));
    if (!target) {
      return;
    }

    const panelRect = scrollPanel.getBoundingClientRect();
    const targetRect = target.getBoundingClientRect();
    const isVisible = targetRect.top >= panelRect.top && targetRect.bottom <= panelRect.bottom;

    if (!isVisible) {
      const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const nextTop =
        targetRect.top -
        panelRect.top +
        scrollPanel.scrollTop -
        panelRect.height / 2 +
        targetRect.height / 2;

      scrollPanel.scrollTo({
        top: Math.max(0, nextTop),
        behavior: prefersReducedMotion ? "auto" : "smooth",
      });
    }

    lastScrollKeyRef.current = scrollKey;
  }, [currentLessonSlug, focusKey, isCurrentModuleVisible]);

  const focusLabel = focusKey
    ? `Focus: ${FOCUS_OPTIONS.find((option) => option.key === focusKey)?.label ?? "Focus"}`
    : "Full curriculum";

  const { coreCompleted, coreTotal, extraCompleted, extraTotal } = useMemo(
    () =>
      summarizeVisibleLessonProgress({
        modules: visibleModules,
        isReady,
        isLessonCompleted,
      }),
    [isLessonCompleted, isReady, visibleModules]
  );

  return (
    <div className="@container flex h-full flex-col">
      <div className="shrink-0 border-b border-[color:var(--line-soft)] bg-[color:var(--wash-50)] px-5 pb-4 pt-3">
        <div className="flex flex-wrap items-center justify-between gap-x-3 min-[961px]:pl-7">
          <p className="flex min-h-10 flex-1 basis-32 items-center text-sm font-semibold text-[color:var(--ink-900)]">
            {focusLabel}
          </p>
          {focusKey ? (
            <button
              type="button"
              onClick={() => {
                void setFocusKey(null);
              }}
              className="min-h-10 rounded-full border border-[color:var(--line-soft)] px-3 py-1 text-sm font-semibold text-[color:var(--ink-700)] transition hover:border-[color:var(--ink-900)]"
            >
              Clear focus
            </button>
          ) : null}
        </div>
        <div className="mt-2 grid grid-cols-2 gap-4 text-sm text-[color:var(--ink-600)]">
          <div className="flex flex-col">
            <span>Core progress</span>
            <span className="font-semibold text-[color:var(--ink-900)]">
              {isReady ? `${coreCompleted} / ${coreTotal}` : "Loading"}
            </span>
          </div>
          <div className="flex flex-col">
            <span>Extra credit</span>
            <span className="font-semibold text-[color:var(--ink-900)]">
              {isReady ? `${extraCompleted} / ${extraTotal}` : "Loading"}
            </span>
          </div>
        </div>
      </div>

      <div
        ref={scrollPanelRef}
        className="scroll-panel min-h-0 flex-1 divide-y divide-[color:var(--line-soft)] overflow-y-auto"
      >
        {visibleModules.map((module) => {
          const isActiveModule = module.key === currentModuleKey;
          const {
            coreLessons,
            extraLessons,
            extraCompletedCount,
            isModuleComplete,
            progressLabel,
            isActiveExtra,
          } = getModuleProgressSnapshot({
            module,
            currentLessonSlug,
            isReady,
            isLessonCompleted,
          });

          return (
            <details key={module.id} open={isActiveModule} className="group/module">
              <summary className={`${summaryRowClass} py-2.5`}>
                <DisclosureIcon className="group-open/module:rotate-90" />
                <div className={summaryLabelClass}>
                  <div className="min-w-0 flex-1">
                    <p className="text-[color:var(--ink-500)]">Module {module.order}</p>
                    <p className="text-[color:var(--ink-900)]">{module.title}</p>
                  </div>
                  <span className="shrink-0 whitespace-nowrap font-normal text-[color:var(--ink-600)]">
                    {isReady ? progressLabel : "Loading"}
                  </span>
                </div>
                {/* The slot stays when empty so the counts line up from row to row. */}
                <span className="flex w-5 shrink-0">
                  {isModuleComplete ? (
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[color:var(--accent-700)] text-[color:var(--wash-0)]">
                      <span className="sr-only">Module completed</span>
                      <CheckIcon />
                    </span>
                  ) : null}
                </span>
              </summary>
              <div className="pb-2.5">
                {coreLessons.length ? (
                  <div className="space-y-0.5 px-2">
                    {coreLessons.map((lesson) => (
                      <NavigatorLessonRow
                        key={lesson.id}
                        lesson={lesson}
                        moduleOrder={module.order}
                        currentLessonSlug={currentLessonSlug}
                        isReady={isReady}
                        isMerging={isMerging}
                        isLessonCompleted={isLessonCompleted}
                        setLessonCompletion={setLessonCompletion}
                      />
                    ))}
                  </div>
                ) : null}
                {extraLessons.length ? (
                  <details open={isActiveExtra || coreLessons.length === 0} className="group/extra">
                    <summary className={`${summaryRowClass} text-[color:var(--ink-600)]`}>
                      <DisclosureIcon className="group-open/extra:rotate-90" />
                      <span className={summaryLabelClass}>
                        <span className="min-w-0 flex-1">Extra credit</span>
                        <span className="shrink-0 whitespace-nowrap font-normal">
                          {isReady ? `${extraCompletedCount} / ${extraLessons.length}` : "Loading"}
                        </span>
                      </span>
                      <span className="w-5 shrink-0" />
                    </summary>
                    <div className="space-y-0.5 px-2">
                      {extraLessons.map((lesson) => (
                        <NavigatorLessonRow
                          key={lesson.id}
                          lesson={lesson}
                          moduleOrder={module.order}
                          currentLessonSlug={currentLessonSlug}
                          isReady={isReady}
                          isMerging={isMerging}
                          isLessonCompleted={isLessonCompleted}
                          setLessonCompletion={setLessonCompletion}
                          showExtraTag
                        />
                      ))}
                    </div>
                  </details>
                ) : null}
              </div>
            </details>
          );
        })}
      </div>

      <div className="shrink-0 border-t border-[color:var(--line-soft)] bg-[color:var(--wash-50)] px-5 py-3 text-sm text-[color:var(--ink-600)]">
        {isAuthenticated
          ? "Progress syncs to your account."
          : "Progress is saved locally in browser."}
        {isMerging ? " Syncing guest progress..." : ""}
        {!isAuthenticated ? (
          <SignInCta className="mt-3 inline-flex min-h-10 items-center rounded-full bg-[color:var(--accent-700)] text-[color:var(--wash-0)] hover:bg-[color:var(--ink-800)] px-4 py-2 text-sm font-semibold transition hover:border-[color:var(--ink-900)]">
            Sign in to save to your account.
          </SignInCta>
        ) : null}
        {progressError?.source === "navigator" ? (
          <div
            className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[color:var(--line-soft)] pt-3 text-[color:var(--ink-700)]"
            role="status"
          >
            <span>{progressError.message}</span>
            <button
              type="button"
              onClick={clearProgressError}
              className="text-[color:var(--ink-900)] underline underline-offset-2"
            >
              Dismiss
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
