import { render, screen } from "@testing-library/react";
import Home from "../page";

describe("landing page", () => {
  it("renders the school name", () => {
    render(<Home />);
    expect(screen.getByText("Radiant Soul School of Yoga")).toBeInTheDocument();
    const link = screen.getByRole("link", { name: "Log in" });
    expect(link).toHaveAttribute("href", "/login");
  });
});
