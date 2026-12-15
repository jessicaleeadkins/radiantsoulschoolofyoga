import { render, screen, within } from "@testing-library/react";
import { HomeTiles } from "@/components/HomeTiles";

function tileNames() {
  const nav = screen.getByRole("navigation", { name: "Sections" });
  return within(nav).getAllByRole("link").map((a) => a.textContent);
}

describe("HomeTiles", () => {
  it("trainee sees training, assignments, hours, library, community and check-in", () => {
    render(<HomeTiles level="trainee" firstName="Ana" nextUp={null} totalMinutes={0} requiredMinutes={12000} />);
    expect(tileNames()).toEqual(["My Training", "My Assignments", "My Hours", "Class Library", "Community", "Book a Check-in"]);
    expect(screen.queryByText(/Ready to teach/)).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Log practice" })).toHaveAttribute("href", "/app/hours");
  });

  it("member and free see classes, workshops and the library, no hours or practice log, and the 200-hour invitation", () => {
    for (const level of ["member", "free"] as const) {
      const { unmount } = render(
        <HomeTiles level={level} firstName={null} nextUp={null} totalMinutes={0} requiredMinutes={0} />,
      );
      expect(tileNames()).toEqual(["Live Classes", "Workshops", "Class Library", "Community"]);
      expect(screen.queryByText(/hours$/)).not.toBeInTheDocument();
      expect(screen.queryByRole("link", { name: "Log practice" })).not.toBeInTheDocument();
      expect(screen.getByRole("heading", { name: "Ready to teach?" })).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "See the 200-hour training" })).toHaveAttribute(
        "href",
        "https://radiantsoulschoolofyoga.com/1230-2/",
      );
      unmount();
    }
  });

  it("alumni get no 200-hour invitation", () => {
    render(<HomeTiles level="alumni" firstName={null} nextUp={null} totalMinutes={0} requiredMinutes={0} />);
    expect(screen.queryByText("Ready to teach?")).not.toBeInTheDocument();
  });

  it('shows "86.0 of 200 hours"', () => {
    render(<HomeTiles level="trainee" firstName="Ana" nextUp={null} totalMinutes={5160} requiredMinutes={12000} />);
    expect(screen.getByText("86.0 of 200 hours")).toBeInTheDocument();
  });

  it("greets by first name and shows what is next", () => {
    render(
      <HomeTiles level="trainee" firstName="Ana" nextUp="Anatomy lab · Sat, Dec 19" totalMinutes={0} requiredMinutes={12000} />,
    );
    expect(screen.getByRole("heading", { name: "Welcome, Ana" })).toBeInTheDocument();
    expect(screen.getByText("Next up: Anatomy lab · Sat, Dec 19")).toBeInTheDocument();
  });

  it("shows the latest announcement when there is one", () => {
    render(
      <HomeTiles
        level="free"
        firstName={null}
        nextUp={null}
        totalMinutes={0}
        requiredMinutes={0}
        announcement={{ id: "n1", title: "New moon workshop", body: "Saturday at 10", link_url: null, created_at: "2026-12-14T15:00:00Z" }}
      />,
    );
    expect(screen.getByRole("heading", { name: "New moon workshop" })).toBeInTheDocument();
    expect(screen.getByText("Saturday at 10")).toBeInTheDocument();
  });
});
