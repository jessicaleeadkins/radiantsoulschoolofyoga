import { render, screen } from "@testing-library/react";
import { HomeDashboard } from "@/components/HomeDashboard";

const base = { firstName: "Ana", announcement: null, nextClass: null, recentClasses: [] };

describe("HomeDashboard", () => {
  it("trainees see where to continue, their hours and assignments, and a log button", () => {
    render(
      <HomeDashboard
        {...base}
        level="trainee"
        continueLesson={{ lessonId: "l1", lessonTitle: "History of Bhakti", moduleNumber: 1, done: 2, total: 7 }}
        hours={{ total: 5160, required: 12000 }}
        assignments={{ passed: 3, total: 28, needsRevision: 1 }}
      />,
    );
    expect(screen.getByRole("heading", { name: "Ana" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Module 1 · History of Bhakti/ })).toHaveAttribute("href", "/app/training/lesson/l1");
    expect(screen.getByText("86")).toBeInTheDocument();
    expect(screen.getByText("1 needs a revision")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Log practice" })).toHaveAttribute("href", "/app/hours");
    expect(screen.queryByText("Ready to teach?")).not.toBeInTheDocument();
  });

  it("free accounts and members see classes and the 200-hour invitation, no hours", () => {
    for (const level of ["free", "member"] as const) {
      const { unmount } = render(<HomeDashboard {...base} level={level} continueLesson={null} hours={null} assignments={null} />);
      expect(screen.queryByRole("link", { name: "Log practice" })).not.toBeInTheDocument();
      expect(screen.getByRole("heading", { name: "Ready to teach?" })).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "See the 200-hour training" })).toHaveAttribute("href", "https://radiantsoulschoolofyoga.com/1230-2/");
      unmount();
    }
  });

  it("alumni get no invitation", () => {
    render(<HomeDashboard {...base} level="alumni" continueLesson={null} hours={null} assignments={null} />);
    expect(screen.queryByText("Ready to teach?")).not.toBeInTheDocument();
  });

  it("shows the newest announcement and the next live class", () => {
    render(
      <HomeDashboard
        {...base}
        level="free"
        continueLesson={null}
        hours={null}
        assignments={null}
        announcement={{ id: "n1", title: "New moon workshop", body: "Saturday at 10", link_url: null, created_at: "2026-12-14T15:00:00Z" }}
        nextClass={{ title: "Slow flow", when: "Sun, Dec 20 · 6:00 PM ET" }}
      />,
    );
    expect(screen.getByRole("heading", { name: "New moon workshop" })).toBeInTheDocument();
    expect(screen.getByText("Slow flow")).toBeInTheDocument();
    expect(screen.getByText("Sun, Dec 20 · 6:00 PM ET")).toBeInTheDocument();
  });
});
