import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import HomeTiles from "../HomeTiles";

const props = { firstName: "Ana", nextUp: null, totalMinutes: 0, requiredMinutes: 12000 };

describe("HomeTiles", () => {
  it("trainee sees My Training, My Hours, Community, Book a Check-in", () => {
    render(<HomeTiles level="trainee" {...props} />);
    for (const name of ["My Training", "My Hours", "Community", "Book a Check-in"]) {
      expect(screen.getByRole("link", { name: new RegExp(name) })).toBeInTheDocument();
    }
    expect(screen.queryByText("Live Classes")).toBeNull();
  });

  it("member and free see Live Classes and Library instead of My Training and My Hours", () => {
    for (const level of ["member", "free"] as const) {
      const { unmount } = render(<HomeTiles level={level} {...props} />);
      expect(screen.getByRole("link", { name: /Live Classes/ })).toBeInTheDocument();
      expect(screen.getByRole("link", { name: /Library/ })).toBeInTheDocument();
      expect(screen.queryByText("My Training")).toBeNull();
      expect(screen.queryByText("My Hours")).toBeNull();
      unmount();
    }
  });

  it('shows "86.0 of 200 hours"', () => {
    render(<HomeTiles level="trainee" {...props} totalMinutes={5160} requiredMinutes={12000} />);
    expect(screen.getByText("86.0 of 200 hours")).toBeInTheDocument();
  });
});

describe("HomeTiles for staff", () => {
  it("teachers and admins see a Teacher view link to /teach; students do not", () => {
    const { unmount } = render(<HomeTiles level="free" {...props} isStaff />);
    expect(screen.getByRole("link", { name: "Teacher view" })).toHaveAttribute("href", "/teach");
    unmount();
    render(<HomeTiles level="trainee" {...props} />);
    expect(screen.queryByRole("link", { name: "Teacher view" })).toBeNull();
  });
});
