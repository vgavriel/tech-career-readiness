import { cookies } from "next/headers";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { type ReactNode, Suspense, use } from "react";

import LessonAnalytics, {
  type LessonDataSource,
  LessonLoadReport,
} from "@/components/lesson-analytics";
import LessonContent from "@/components/lesson-content";
import LessonContentLoading from "@/components/lesson-content-loading";
import LessonNavigator from "@/components/lesson-navigator";
import LessonNextCoreCta from "@/components/lesson-next-core-cta";
import LessonProgressToggle from "@/components/lesson-progress-toggle";
import NavigatorLayout, { NavigatorExpandButton } from "@/components/navigator-layout";
import RecruitingTimeline from "@/components/recruiting-timeline";
import { fetchLessonContent } from "@/lib/lesson-content";
import { getLessonDocLinkMap } from "@/lib/lesson-doc-link-map";
import { rewriteLessonDocLinks } from "@/lib/lesson-doc-links";
import { getLessonExample } from "@/lib/lesson-examples";
import { buildLessonRedirectPath, findLessonBySlug } from "@/lib/lesson-slug";
import { getStaticLessonContent } from "@/lib/lesson-static-content";
import { NAVIGATOR_COOKIE } from "@/lib/navigator-state";
import { parseRecruitingTimeline } from "@/lib/recruiting-timeline";
import { getRoadmapModules } from "@/lib/roadmap-modules";

/**
 * Route params supplied by the App Router.
 */
type LessonPageProps = {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

const GOOGLE_DOC_ONLY_LESSON_URLS = new Map([
  [
    "tech-resume-example",
    "https://docs.google.com/document/d/1eP7sJtgJxT0i9vR7bsSfQY3wFb7_5ewCOcscenBLkyQ/",
  ],
]);

const buildLessonRouteKey = (
  slug: string,
  rawSearchParams?: Record<string, string | string[] | undefined>
) => {
  const searchParams = new URLSearchParams();

  for (const [key, value] of Object.entries(rawSearchParams ?? {})) {
    if (Array.isArray(value)) {
      for (const item of value) {
        if (item !== undefined) {
          searchParams.append(key, item);
        }
      }
      continue;
    }

    if (value !== undefined) {
      searchParams.set(key, value);
    }
  }

  const serializedSearchParams = searchParams.toString();
  return serializedSearchParams ? `/lesson/${slug}?${serializedSearchParams}` : `/lesson/${slug}`;
};

type BuildLessonContentPanelProps = {
  googleDocOnlyUrl: string | null;
  lesson: {
    id: string;
    publishedUrl: string;
    slug: string;
  };
  lessonDocLinkMap: Awaited<ReturnType<typeof getLessonDocLinkMap>>;
  lessonExample: ReturnType<typeof getLessonExample>;
  staticLesson: ReturnType<typeof getStaticLessonContent>;
};

type LessonContentPanelProps = {
  contentPromise: Promise<ReactNode>;
};

/**
 * Resolve the lesson content body inside the lesson card.
 *
 * @remarks
 * This function intentionally owns the slow published-content fetch so the
 * page can stream the lesson frame while this panel shows a focused loading
 * state during cache misses.
 */
async function buildLessonContentPanel({
  googleDocOnlyUrl,
  lesson,
  lessonDocLinkMap,
  lessonExample,
  staticLesson,
}: BuildLessonContentPanelProps) {
  let contentHtml = googleDocOnlyUrl ? null : (staticLesson?.contentHtml ?? null);
  let contentSource: "static" | "fetch" | "example" | null = contentHtml ? "static" : null;
  let showFallbackNotice = false;
  let showErrorState = false;

  if (!contentHtml && !googleDocOnlyUrl) {
    let lessonContent: Awaited<ReturnType<typeof fetchLessonContent>> | null = null;
    let contentError = false;

    try {
      lessonContent = await fetchLessonContent(
        {
          id: lesson.id,
          publishedUrl: lesson.publishedUrl,
        },
        { docIdMap: lessonDocLinkMap }
      );
    } catch {
      contentError = true;
    }

    const fallbackHtml = contentError ? (lessonExample?.contentHtml ?? null) : null;
    contentHtml = lessonContent?.html ?? fallbackHtml;
    if (lessonContent?.html) {
      contentSource = "fetch";
    } else if (fallbackHtml) {
      contentSource = "example";
    } else {
      contentSource = null;
    }
    showFallbackNotice = Boolean(contentError && fallbackHtml);
    showErrorState = Boolean(contentError && !fallbackHtml);
  }
  if (contentHtml && contentSource !== "fetch") {
    contentHtml = rewriteLessonDocLinks(contentHtml, lessonDocLinkMap);
  }
  const dataSource: LessonDataSource = googleDocOnlyUrl
    ? "google_doc"
    : contentSource === "static"
      ? "built_in"
      : contentSource === "fetch"
        ? "live"
        : contentSource === "example"
          ? "sample"
          : "none";
  const recruitingTimeline =
    lesson.slug === "tech-recruiting-timeline" && contentHtml
      ? parseRecruitingTimeline(contentHtml)
      : null;

  return (
    <>
      <LessonLoadReport dataSource={dataSource} />
      {googleDocOnlyUrl ? (
        <div className="space-y-4" data-testid="google-doc-only-notice">
          <div className="space-y-2">
            <h2 className="font-display text-2xl text-[color:var(--ink-900)] md:text-3xl">
              Open this lesson in Google Docs
            </h2>
            <p className="max-w-3xl text-md leading-7 text-[color:var(--ink-700)]">
              This annotated resume does not render accurately in the course reader. Use the
              original Google Doc for the full example and annotations.
            </p>
          </div>
          <a
            href={googleDocOnlyUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="no-underline inline-flex min-h-11 items-center justify-center rounded-full bg-[color:var(--accent-700)] px-4 py-2 text-sm font-semibold text-[color:var(--wash-0)] shadow-[var(--shadow-soft)] transition hover:bg-[color:var(--ink-800)]"
          >
            Open Google Doc
          </a>
        </div>
      ) : null}
      {showFallbackNotice ? (
        <div className="rounded-2xl border border-[color:var(--line-soft)] bg-[color:var(--wash-50)] p-3 text-sm text-[color:var(--ink-700)]">
          The live document is still syncing. Showing a full sample lesson below in the meantime.
        </div>
      ) : null}
      {showErrorState ? (
        <div className="rounded-2xl border border-[color:var(--line-soft)] bg-[color:var(--wash-50)] p-3 text-sm text-[color:var(--ink-700)]">
          Lesson content is unavailable right now.{" "}
          <Link
            href={`/lesson/${lesson.slug}`}
            className="font-semibold text-[color:var(--accent-700)] underline"
          >
            Try again
          </Link>{" "}
          or{" "}
          <a
            href={lesson.publishedUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-[color:var(--accent-700)] underline"
          >
            open the source doc
          </a>
          .
        </div>
      ) : null}
      {contentHtml ? (
        <div className="mt-4 first:mt-0">
          {recruitingTimeline ? (
            <RecruitingTimeline content={recruitingTimeline} sourceHtml={contentHtml} />
          ) : (
            <LessonContent html={contentHtml} />
          )}
        </div>
      ) : null}
    </>
  );
}

/**
 * Suspend only the lesson body while content resolves.
 */
function LessonContentPanel({ contentPromise }: LessonContentPanelProps) {
  return use(contentPromise);
}

/**
 * Render the lesson page with content and progress actions.
 *
 * @remarks
 * Fetches lesson data/content on the server and handles content errors while
 * composing navigation and progress UI.
 */
export default async function LessonPage({ params, searchParams }: LessonPageProps) {
  const { slug } = await params;
  const rawSearchParams = searchParams ? await searchParams : undefined;
  const { lesson, isAlias } = await findLessonBySlug(slug);

  if (!lesson) {
    notFound();
  }

  if (lesson.isArchived) {
    if (lesson.supersededBy && !lesson.supersededBy.isArchived) {
      permanentRedirect(buildLessonRedirectPath(lesson.supersededBy.slug, rawSearchParams));
    }

    notFound();
  }

  if (isAlias) {
    permanentRedirect(buildLessonRedirectPath(lesson.slug, rawSearchParams));
  }

  const [modules, lessonDocLinkMap, cookieStore] = await Promise.all([
    getRoadmapModules(),
    getLessonDocLinkMap(),
    cookies(),
  ]);

  const lessonExample = getLessonExample(lesson.slug);
  const staticLesson = getStaticLessonContent(lesson.slug);
  const googleDocOnlyUrl = GOOGLE_DOC_ONLY_LESSON_URLS.get(lesson.slug) ?? null;
  const estimatedMinutes =
    lesson.estimatedMinutes ?? staticLesson?.estimatedMinutes ?? lessonExample?.estimatedMinutes;
  const renderedLessonRouteKey = buildLessonRouteKey(lesson.slug, rawSearchParams);
  const contentPromise = buildLessonContentPanel({
    googleDocOnlyUrl,
    lesson: {
      id: lesson.id,
      publishedUrl: lesson.publishedUrl,
      slug: lesson.slug,
    },
    lessonDocLinkMap,
    lessonExample,
    staticLesson,
  });

  return (
    <div className="page-shell h-full overflow-hidden">
      <NavigatorLayout
        renderedLessonRouteKey={renderedLessonRouteKey}
        savedNavigatorState={cookieStore.get(NAVIGATOR_COOKIE)?.value}
        navigator={
          <LessonNavigator
            modules={modules}
            currentLessonSlug={lesson.slug}
            currentModuleKey={lesson.module?.key ?? null}
          />
        }
      >
        <div className="relative flex shrink-0 flex-col gap-4">
          <article className="rounded-2xl border border-[color:var(--line-soft)] bg-[color:var(--wash-0)] p-5 shadow-[var(--shadow-soft)] md:px-8 md:pb-8 md:pt-6">
            <header className="border-b border-[color:var(--line-soft)] pb-5 md:pb-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3 text-sm font-semibold text-[color:var(--ink-600)]">
                  <NavigatorExpandButton />
                  <span className="rounded-full border border-[color:var(--line-soft)] bg-[color:var(--wash-50)] px-2.5 py-0.5 text-[color:var(--ink-700)]">
                    Module {lesson.module?.order ?? "?"}
                  </span>
                  <span className="rounded-full border border-[color:var(--line-soft)] bg-[color:var(--wash-0)] px-2.5 py-0.5 text-[color:var(--ink-700)]">
                    Lesson {lesson.order}
                  </span>
                  {estimatedMinutes ? (
                    <span className="rounded-full border border-[color:var(--line-soft)] bg-[color:var(--wash-0)] px-2.5 py-0.5 text-[color:var(--ink-700)]">
                      {estimatedMinutes} min estimated reading time
                    </span>
                  ) : null}
                </div>
                <LessonProgressToggle lessonSlug={lesson.slug} />
              </div>
              <h1 className="font-display mt-5 text-balance text-2xl text-[color:var(--ink-900)] md:text-3xl lg:text-4xl">
                {lesson.title}
              </h1>
            </header>

            <LessonAnalytics key={lesson.slug} lessonSlug={lesson.slug} lessonTitle={lesson.title}>
              <section className="pt-5 md:pt-6">
                <Suspense fallback={<LessonContentLoading />}>
                  <LessonContentPanel contentPromise={contentPromise} />
                </Suspense>
              </section>
            </LessonAnalytics>
          </article>
          <LessonNextCoreCta modules={modules} currentLessonSlug={lesson.slug} />
        </div>
      </NavigatorLayout>
    </div>
  );
}
