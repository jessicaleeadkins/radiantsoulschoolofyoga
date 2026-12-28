import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";

const registerAccount = vi.hoisted(() => vi.fn());
vi.mock("@/app/login/actions", () => ({ registerAccount }));

import { RegisterForm } from "@/app/register/RegisterForm";

describe("register form", () => {
  beforeEach(() => registerAccount.mockReset());

  it("asks for name, email, password and an optional phone", () => {
    render(<RegisterForm />);
    expect(screen.getByLabelText("Your name")).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "password");
    expect(screen.getByLabelText("Phone (optional)")).toHaveAttribute("type", "tel");
    expect(screen.getByRole("button", { name: "Create account" })).toBeInTheDocument();
  });

  it("shows the password when asked", async () => {
    render(<RegisterForm />);
    await userEvent.click(screen.getByRole("button", { name: "Show" }));
    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "text");
  });

  it("points at the field to fix before sending anything", async () => {
    render(<RegisterForm />);
    await userEvent.type(screen.getByLabelText("Your name"), "Nia");
    await userEvent.type(screen.getByLabelText("Email"), "nia@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "short");
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("at least 8 characters");
    expect(screen.getByLabelText("Password")).toHaveAttribute("aria-invalid", "true");
    expect(registerAccount).not.toHaveBeenCalled();
  });

  it("sends the form, and shows the server's message", async () => {
    registerAccount.mockResolvedValue({ ok: false, error: "There's already an account for this email.", field: "email" });
    render(<RegisterForm next="/app/coach" />);
    await userEvent.type(screen.getByLabelText("Your name"), "Nia New");
    await userEvent.type(screen.getByLabelText("Email"), "nia@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "lotus-pose-9");
    await userEvent.type(screen.getByLabelText("Phone (optional)"), "502 555 0123");
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("already an account");
    const fd = registerAccount.mock.calls[0][0] as FormData;
    expect([fd.get("name"), fd.get("email"), fd.get("password"), fd.get("phone"), fd.get("next")]).toEqual([
      "Nia New",
      "nia@example.com",
      "lotus-pose-9",
      "502 555 0123",
      "/app/coach",
    ]);
    expect(screen.getByLabelText("Email")).toHaveAttribute("aria-invalid", "true");
    expect(fd.get("hp_extra")).toBe("");
    expect(Number(fd.get("form_started"))).toBeGreaterThan(0);
  });
});
