import { vi } from "vitest";
vi.mock("@/app/app/_actions/interest", () => ({ registerInterest: vi.fn(async () => ({ ok: true })) }));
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
    expect(screen.queryByText("Want to learn more about yoga?")).not.toBeInTheDocument();
  });

  it("free accounts and members see classes and the 200-hour invitation, no hours", () => {
    for (const level of ["free", "member"] as const) {
      const { unmount } = render(<HomeDashboard {...base} level={level} continueLesson={null} hours={null} assignments={null} />);
      expect(screen.queryByRole("link", { name: "Log practice" })).not.toBeInTheDocument();
      expect(screen.getByRole("heading", { name: "Want to learn more about yoga?" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Tell me about teacher training" })).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "See the trainings and prices" })).toHaveAttribute("href", "/app/enrol");
      unmount();
    }
  });

  it("free accounts get the membership as their next step; members don't", () => {
    const { unmount } = render(<HomeDashboard {...base} level="free" continueLesson={null} hours={null} assignments={null} membershipPrice="$25" />);
    expect(screen.getByRole("link", { name: /Unlimited Online Streaming Membership · \$25\/month/ })).toHaveAttribute("href", "/app/membership");
    unmount();
    render(<HomeDashboard {...base} level="member" continueLesson={null} hours={null} assignments={null} membershipPrice="$25" />);
    expect(screen.queryByText(/Unlimited Online Streaming Membership/)).not.toBeInTheDocument();
  });

  it("alumni get no invitation", () => {
    render(<HomeDashboard {...base} level="alumni" continueLesson={null} hours={null} assignments={null} />);
    expect(screen.queryByText("Want to learn more about yoga?")).not.toBeInTheDocument();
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

  it("puts the announcement first, then Getting started, and lets your practice card hold the next class", () => {
    render(
      <HomeDashboard
        {...base}
        level="member"
        continueLesson={null}
        hours={null}
        assignments={null}
        announcement={{ id: "n1", title: "New moon workshop", body: "Saturday at 10", link_url: null, created_at: "2026-12-14T15:00:00Z" }}
        nextClass={{ title: "Slow flow", when: "Sun, Dec 20 · 6:00 PM ET" }}
        guide={<p>Getting started line</p>}
        practice={<p>Practice and next class</p>}
      />,
    );
    const announcement = screen.getByRole("heading", { name: "New moon workshop" });
    const guide = screen.getByText("Getting started line");
    const practice = screen.getByText("Practice and next class");
    expect(announcement.compareDocumentPosition(guide) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(guide.compareDocumentPosition(practice) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByText("Slow flow")).not.toBeInTheDocument();
  });
});
