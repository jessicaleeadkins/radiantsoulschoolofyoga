import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";

const sendSignInLink = vi.hoisted(() => vi.fn());
const requestAccessName = vi.hoisted(() => vi.fn());
vi.mock("@/app/login/actions", () => ({ sendSignInLink, requestAccessName }));

import { LoginForm } from "@/app/login/LoginForm";

describe("login page", () => {
  beforeEach(() => {
    sendSignInLink.mockReset();
    sendSignInLink.mockResolvedValue({ ok: true });
  });

  it('shows one email field and one button named "Email me a sign-in link"', () => {
    render(<LoginForm />);
    expect(screen.getAllByRole("textbox")).toHaveLength(1);
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Email me a sign-in link" })).toBeInTheDocument();
  });

  it('after submit shows "Check your email for your sign-in link."', async () => {
    render(<LoginForm />);
    await userEvent.type(screen.getByLabelText("Email"), "ana@example.com");
    await userEvent.click(screen.getByRole("button", { name: "Email me a sign-in link" }));
    await waitFor(() => expect(screen.getByText("Check your email for your sign-in link.")).toBeInTheDocument());
    expect(sendSignInLink).toHaveBeenCalledTimes(1);
    const formData = sendSignInLink.mock.calls[0][0] as FormData;
    expect(formData.get("email")).toBe("ana@example.com");
  });

  it('rejects an invalid email with "Please enter a valid email."', async () => {
    render(<LoginForm />);
    await userEvent.type(screen.getByLabelText("Email"), "not-an-email");
    await userEvent.click(screen.getByRole("button", { name: "Email me a sign-in link" }));
    expect(await screen.findByText("Please enter a valid email.")).toBeInTheDocument();
    expect(sendSignInLink).not.toHaveBeenCalled();
  });

  it("shows the server's message when the link could not be sent", async () => {
    sendSignInLink.mockResolvedValue({ ok: false, error: "We couldn't send the link. Please try again in a minute." });
    render(<LoginForm />);
    await userEvent.type(screen.getByLabelText("Email"), "ana@example.com");
    await userEvent.click(screen.getByRole("button", { name: "Email me a sign-in link" }));
    expect(await screen.findByText("We couldn't send the link. Please try again in a minute.")).toBeInTheDocument();
  });

  it("tells someone new their request is in, and lets them add their name", async () => {
    sendSignInLink.mockResolvedValue({ ok: true, pending: true });
    requestAccessName.mockResolvedValue({ ok: true });
    render(<LoginForm />);
    await userEvent.type(screen.getByLabelText("Email"), "new@example.com");
    await userEvent.click(screen.getByRole("button", { name: "Email me a sign-in link" }));
    expect(await screen.findByText(/your request to join is in/i)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Your name"), "Nia New");
    await userEvent.click(screen.getByRole("button", { name: "Send my name" }));
    await waitFor(() => expect(requestAccessName).toHaveBeenCalledWith("new@example.com", "Nia New"));
    expect(await screen.findByText(/Thanks, Nia/)).toBeInTheDocument();
  });
});
