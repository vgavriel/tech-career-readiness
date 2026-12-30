import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import LessonNavigator from "@/components/lesson-navigator";
import type { RoadmapModule } from "@/lib/roadmap-types";

const routerMocks = vi.hoisted(() => ({
  replace: vi.fn(),
}));

const focusMocks = vi.hoisted(() => ({
  focusKey: null as string | null,
  setFocusKey: vi.fn(),
}));

const progressMocks = vi.hoisted(() => ({
  isLessonCompleted: vi.fn(),
  isReady: true,
  isAuthenticated: true,
  isMerging: false,
  progressError: null as { message: string; source: string } | null,
  clearProgressError: vi.fn(),
  setLessonCompletion: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => routerMocks,
}));

vi.mock("@/components/focus-provider", () => ({
  useFocus: () => ({
    focusKey: focusMocks.focusKey,
    setFocusKey: focusMocks.setFocusKey,
  }),
}));

vi.mock("@/components/progress-provider", () => ({
  useProgress: () => ({
    isLessonCompleted: progressMocks.isLessonCompleted,
    isReady: progressMocks.isReady,
    isAuthenticated: progressMocks.isAuthenticated,
    isMerging: progressMocks.isMerging,
    progressError: progressMocks.progressError,
    clearProgressError: progressMocks.clearProgressError,
    setLessonCompletion: progressMocks.setLessonCompletion,
  }),
}));

vi.mock("@/components/sign-in-cta", () => ({
  default: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const mockMatchMedia = (matches = false) => {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  });
};

describe("LessonNavigator", () => {
  beforeEach(() => {
    mockMatchMedia(false);
    routerMocks.replace.mockReset();
    focusMocks.setFocusKey.mockReset();
    focusMocks.focusKey = null;
    progressMocks.isLessonCompleted.mockReset();
    progressMocks.isLessonCompleted.mockReturnValue(false);
    progressMocks.setLessonCompletion.mockReset();
    progressMocks.isReady = true;
    progressMocks.isAuthenticated = true;
    progressMocks.isMerging = false;
    progressMocks.progressError = null;
    progressMocks.clearProgressError.mockReset();
  });

  it("scrolls the navigator panel to the active lesson when it is out of view", async () => {
    const modules: RoadmapModule[] = [
      {
        id: "module-1",
        key: "start-here",
        title: "Start here",
        description: null,
        order: 1,
        lessons: [
          {
            id: "lesson-1",
            slug: "lesson-one",
            title: "Lesson One",
            order: 1,
            estimatedMinutes: null,
          },
          {
            id: "lesson-2",
            slug: "lesson-two",
            title: "Lesson Two",
            order: 2,
            estimatedMinutes: null,
          },
        ],
      },
    ];

    const { container, rerender } = render(
      <LessonNavigator
        modules={modules}
        currentLessonSlug="lesson-one"
        currentModuleKey="start-here"
      />
    );

    const scrollPanel = container.querySelector(".scroll-panel") as HTMLDivElement;
    const target = container.querySelector("#navigator-lesson-lesson-two") as HTMLElement;

    expect(scrollPanel).not.toBeNull();
    expect(target).not.toBeNull();

    const scrollToMock = vi.fn();
    Object.defineProperty(scrollPanel, "scrollTo", {
      value: scrollToMock,
    });
    Object.defineProperty(scrollPanel, "scrollTop", {
      value: 0,
      writable: true,
    });

    const panelRect = {
      top: 0,
      bottom: 200,
      left: 0,
      right: 300,
      width: 300,
      height: 200,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    } as DOMRect;
    const targetRect = {
      top: 300,
      bottom: 340,
      left: 0,
      right: 300,
      width: 300,
      height: 40,
      x: 0,
      y: 300,
      toJSON: () => ({}),
    } as DOMRect;

    Object.defineProperty(scrollPanel, "getBoundingClientRect", {
      value: () => panelRect,
    });
    Object.defineProperty(target, "getBoundingClientRect", {
      value: () => targetRect,
    });

    rerender(
      <LessonNavigator
        modules={modules}
        currentLessonSlug="lesson-two"
        currentModuleKey="start-here"
      />
    );

    await waitFor(() => {
      expect(scrollToMock).toHaveBeenCalledWith(
        expect.objectContaining({ top: 220, behavior: "smooth" })
      );
    });
  });

  it("clears focus selection when prompted", async () => {
    const user = userEvent.setup();
    focusMocks.focusKey = "applying-soon";

    const modules: RoadmapModule[] = [
      {
        id: "module-1",
        key: "start-here",
        title: "Start here",
        description: null,
        order: 1,
        lessons: [
          {
            id: "lesson-1",
            slug: "start-to-finish-roadmap",
            title: "Start to finish",
            order: 1,
            estimatedMinutes: null,
          },
        ],
      },
    ];

    render(
      <LessonNavigator
        modules={modules}
        currentLessonSlug="start-to-finish-roadmap"
        currentModuleKey="start-here"
      />
    );

    await user.click(screen.getByRole("button", { name: /clear focus/i }));

    expect(focusMocks.setFocusKey).toHaveBeenCalledWith(null);
  });

  it("redirects to the first visible lesson when the current module is filtered out", async () => {
    focusMocks.focusKey = "offer-in-hand";

    const modules: RoadmapModule[] = [
      {
        id: "module-1",
        key: "start-here",
        title: "Start here",
        description: null,
        order: 1,
        lessons: [
          {
            id: "lesson-1",
            slug: "start-here-lesson",
            title: "Start here lesson",
            order: 1,
            estimatedMinutes: null,
          },
        ],
      },
      {
        id: "module-2",
        key: "offers",
        title: "Offers",
        description: null,
        order: 2,
        lessons: [
          {
            id: "lesson-2",
            slug: "offers-lesson",
            title: "Offers lesson",
            order: 1,
            estimatedMinutes: null,
          },
        ],
      },
    ];

    render(
      <LessonNavigator
        modules={modules}
        currentLessonSlug="start-here-lesson"
        currentModuleKey="start-here"
      />
    );

    await waitFor(() => {
      expect(routerMocks.replace).toHaveBeenCalledWith("/lesson/offers-lesson");
    });
  });

  it("renders extra credit lessons and toggles completion", async () => {
    const user = userEvent.setup();

    const modules: RoadmapModule[] = [
      {
        id: "module-1",
        key: "start-here",
        title: "Start here",
        description: null,
        order: 1,
        lessons: [
          {
            id: "lesson-1",
            slug: "start-to-finish-roadmap",
            title: "Start to Finish Roadmap",
            order: 1,
            estimatedMinutes: null,
          },
          {
            id: "lesson-2",
            slug: "tech-career-stories",
            title: "Tech Career Stories",
            order: 2,
            estimatedMinutes: null,
          },
        ],
      },
    ];

    render(
      <LessonNavigator
        modules={modules}
        currentLessonSlug="tech-career-stories"
        currentModuleKey="start-here"
      />
    );

    expect(screen.getAllByText(/extra credit/i).length).toBeGreaterThan(0);

    await user.click(screen.getByRole("button", { name: /mark tech career stories complete/i }));

    expect(progressMocks.setLessonCompletion).toHaveBeenCalledWith(
      "tech-career-stories",
      true,
      "navigator"
    );
  });

  it("shows module counts and marks only finished modules as completed", () => {
    const lesson = (slug: string, order: number) => ({
      id: slug,
      slug,
      title: slug,
      order,
      estimatedMinutes: null,
    });
    const modules: RoadmapModule[] = [
      {
        id: "module-1",
        key: "start-here",
        title: "Start here",
        description: null,
        order: 1,
        lessons: [lesson("done-one", 1), lesson("done-two", 2)],
      },
      {
        id: "module-2",
        key: "offers",
        title: "Offers",
        description: null,
        order: 2,
        lessons: [lesson("done-three", 1), lesson("not-done", 2)],
      },
    ];
    progressMocks.isLessonCompleted.mockImplementation((slug: string) => slug.startsWith("done"));

    render(
      <LessonNavigator
        modules={modules}
        currentLessonSlug="done-one"
        currentModuleKey="start-here"
      />
    );

    const finished = screen.getByText("Start here").closest("summary")!;
    const unfinished = screen.getByText("Offers").closest("summary")!;
    expect(finished).toHaveTextContent("2/2 core");
    expect(within(finished).getByText("Module completed")).toBeInTheDocument();
    expect(unfinished).toHaveTextContent("1/2 core");
    expect(within(unfinished).queryByText("Module completed")).not.toBeInTheDocument();
  });

  it("shows a navigator progress error that can be dismissed", async () => {
    const user = userEvent.setup();
    progressMocks.progressError = { message: "Could not save progress.", source: "navigator" };

    render(<LessonNavigator modules={[]} currentLessonSlug="any" currentModuleKey={null} />);

    expect(screen.getByRole("status")).toHaveTextContent("Could not save progress.");
    await user.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(progressMocks.clearProgressError).toHaveBeenCalled();
  });
});
