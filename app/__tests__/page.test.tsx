import { render, screen } from "@testing-library/react";
import Home from "@/app/page";

describe("landing page", () => {
  it("renders the school name", () => {
    render(<Home />);
    expect(screen.getByText("Radiant Soul School of Yoga")).toBeInTheDocument();
    const login = screen.getByRole("link", { name: "Log in" });
    expect(login).toHaveAttribute("href", "/login");
  });
});
