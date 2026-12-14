import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const sendSignInLink = vi.fn();
vi.mock("../actions", () => ({ sendSignInLink: (...args: unknown[]) => sendSignInLink(...args) }));

import LoginPage from "../page";

describe("login page", () => {
  it('shows one email field and one button named "Email me a sign-in link"', () => {
    render(<LoginPage />);
    expect(screen.getAllByRole("textbox")).toHaveLength(1);
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Email me a sign-in link" })).toBeInTheDocument();
  });

  it('after submit shows "Check your email for your sign-in link."', async () => {
    sendSignInLink.mockResolvedValue({ ok: true });
    render(<LoginPage />);
    await userEvent.type(screen.getByLabelText("Email"), "jess@example.com");
    await userEvent.click(screen.getByRole("button", { name: "Email me a sign-in link" }));
    expect(await screen.findByText("Check your email for your sign-in link.")).toBeInTheDocument();
  });

  it('rejects an invalid email with "Please enter a valid email."', async () => {
    sendSignInLink.mockReset();
    render(<LoginPage />);
    await userEvent.type(screen.getByLabelText("Email"), "not-an-email");
    await userEvent.click(screen.getByRole("button", { name: "Email me a sign-in link" }));
    expect(await screen.findByText("Please enter a valid email.")).toBeInTheDocument();
    expect(sendSignInLink).not.toHaveBeenCalled();
  });
});
