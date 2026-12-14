import { render, screen, within } from "@testing-library/react";
import { HomeTiles } from "@/components/HomeTiles";

function tileNames() {
  const nav = screen.getByRole("navigation", { name: "Sections" });
  return within(nav).getAllByRole("link").map((a) => a.textContent);
}

describe("HomeTiles", () => {
  it("trainee sees My Training, My Hours, Community, Book a Check-in", () => {
    render(<HomeTiles level="trainee" firstName="Ana" nextUp={null} totalMinutes={0} requiredMinutes={12000} />);
    expect(tileNames()).toEqual(["My Training", "My Hours", "Community", "Book a Check-in"]);
    expect(screen.getByRole("link", { name: "Log practice" })).toHaveAttribute("href", "/app/log");
  });

  it("member and free see Live Classes and Library instead of My Training and My Hours", () => {
    for (const level of ["member", "free"] as const) {
      const { unmount } = render(
        <HomeTiles level={level} firstName={null} nextUp={null} totalMinutes={0} requiredMinutes={0} />,
      );
      expect(tileNames()).toEqual(["Live Classes", "Library", "Community", "Book a Check-in"]);
      expect(screen.queryByText(/hours$/)).not.toBeInTheDocument();
      unmount();
    }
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
});
