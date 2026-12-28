import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";

const sendSignInLink = vi.hoisted(() => vi.fn());
const requestAccessName = vi.hoisted(() => vi.fn());
const signInWithPassword = vi.hoisted(() => vi.fn());
const resetPassword = vi.hoisted(() => vi.fn());
vi.mock("@/app/login/actions", () => ({ sendSignInLink, requestAccessName, signInWithPassword, resetPassword }));

import { LoginForm } from "@/app/login/LoginForm";

describe("login page", () => {
  beforeEach(() => {
    sendSignInLink.mockReset();
    sendSignInLink.mockResolvedValue({ ok: true });
  });

  it("starts with email and password, and a way to get an emailed link instead", () => {
    render(<LoginForm />);
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign in" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Email me a sign-in link instead" })).toBeInTheDocument();
  });

  it("after an expired link, starts on getting a new link", () => {
    render(<LoginForm linkError />);
    expect(screen.getByRole("button", { name: "Email me a sign-in link" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Password")).toBeNull();
  });

  it("signs in with a password", async () => {
    signInWithPassword.mockResolvedValue({ ok: false, error: "That email and password don't match. Try again, or email yourself a sign-in link." });
    render(<LoginForm />);
    await userEvent.type(screen.getByLabelText("Email"), "ana@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "wrong-one");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("don't match");
    const fd = signInWithPassword.mock.calls[0][0] as FormData;
    expect(fd.get("password")).toBe("wrong-one");
    expect(sendSignInLink).not.toHaveBeenCalled();
  });

  it("sends a reset link for a forgotten password", async () => {
    resetPassword.mockResolvedValue({ ok: true });
    render(<LoginForm />);
    await userEvent.type(screen.getByLabelText("Email"), "ana@example.com");
    await userEvent.click(screen.getByRole("button", { name: "Forgot your password?" }));
    expect(await screen.findByRole("status")).toHaveTextContent("a link to choose a new password is on its way");
    expect(resetPassword).toHaveBeenCalledWith("ana@example.com");
  });

  it('after submit shows "Check your email for your sign-in link."', async () => {
    render(<LoginForm />);
    await userEvent.click(screen.getByRole("button", { name: "Email me a sign-in link instead" }));
    await userEvent.type(screen.getByLabelText("Email"), "ana@example.com");
    await userEvent.click(screen.getByRole("button", { name: "Email me a sign-in link" }));
    await waitFor(() => expect(screen.getByText("Check your email for your sign-in link.")).toBeInTheDocument());
    expect(sendSignInLink).toHaveBeenCalledTimes(1);
    const formData = sendSignInLink.mock.calls[0][0] as FormData;
    expect(formData.get("email")).toBe("ana@example.com");
  });

  it('rejects an invalid email with "Please enter a valid email."', async () => {
    render(<LoginForm />);
    await userEvent.click(screen.getByRole("button", { name: "Email me a sign-in link instead" }));
    await userEvent.type(screen.getByLabelText("Email"), "not-an-email");
    await userEvent.click(screen.getByRole("button", { name: "Email me a sign-in link" }));
    expect(await screen.findByText("Please enter a valid email.")).toBeInTheDocument();
    expect(sendSignInLink).not.toHaveBeenCalled();
  });

  it("shows the server's message when the link could not be sent", async () => {
    sendSignInLink.mockResolvedValue({ ok: false, error: "We couldn't send the link. Please try again in a minute." });
    render(<LoginForm />);
    await userEvent.click(screen.getByRole("button", { name: "Email me a sign-in link instead" }));
    await userEvent.type(screen.getByLabelText("Email"), "ana@example.com");
    await userEvent.click(screen.getByRole("button", { name: "Email me a sign-in link" }));
    expect(await screen.findByText("We couldn't send the link. Please try again in a minute.")).toBeInTheDocument();
  });

  it("tells someone new their request is in, and lets them add their name", async () => {
    sendSignInLink.mockResolvedValue({ ok: true, pending: true });
    requestAccessName.mockResolvedValue({ ok: true });
    render(<LoginForm />);
    await userEvent.click(screen.getByRole("button", { name: "Email me a sign-in link instead" }));
    await userEvent.type(screen.getByLabelText("Email"), "new@example.com");
    await userEvent.click(screen.getByRole("button", { name: "Email me a sign-in link" }));
    expect(await screen.findByText(/your request to join is in/i)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Your name"), "Nia New");
    await userEvent.click(screen.getByRole("button", { name: "Send my name" }));
    await waitFor(() => expect(requestAccessName).toHaveBeenCalledWith("new@example.com", "Nia New"));
    expect(await screen.findByText(/Thanks, Nia/)).toBeInTheDocument();
  });
});
