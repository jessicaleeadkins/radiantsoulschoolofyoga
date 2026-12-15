import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";

const logPractice = vi.hoisted(() => vi.fn());
const refresh = vi.hoisted(() => vi.fn());
vi.mock("@/app/app/log/actions", () => ({ logPractice }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

import { QuickLog } from "@/app/app/hours/QuickLog";

describe("QuickLog", () => {
  beforeEach(() => {
    logPractice.mockReset();
    logPractice.mockResolvedValue({ ok: true });
  });

  it("logs with two taps: a type and a length, dated today", async () => {
    render(<QuickLog today="2026-12-14" />);
    await userEvent.click(screen.getByRole("radio", { name: "Meditation" }));
    await userEvent.click(screen.getByRole("radio", { name: "30 min" }));
    await userEvent.click(screen.getByRole("button", { name: "Log 30 min" }));
    await waitFor(() => expect(logPractice).toHaveBeenCalledTimes(1));
    expect(logPractice.mock.calls[0][0]).toMatchObject({ kind: "meditation", minutes: "30", loggedOn: "2026-12-14" });
    expect(await screen.findByRole("status")).toHaveTextContent("30 min of meditation logged");
    expect(refresh).toHaveBeenCalled();
  });

  it("keeps the day and note tucked away until asked", async () => {
    render(<QuickLog today="2026-12-14" />);
    expect(screen.queryByRole("radio", { name: "Yesterday" })).not.toBeInTheDocument();
    expect(screen.getByText("Today")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Add a note" }));
    expect(screen.getByLabelText("Note")).toBeInTheDocument();
  });

  it("asks for a length before saving", async () => {
    render(<QuickLog today="2026-12-14" />);
    expect(screen.getByRole("button", { name: "Log practice" })).toBeDisabled();
  });

  it("other length and yesterday", async () => {
    render(<QuickLog today="2026-12-14" />);
    await userEvent.click(screen.getByRole("radio", { name: "Other" }));
    await userEvent.type(screen.getByLabelText("Minutes"), "75");
    await userEvent.click(screen.getByRole("button", { name: "Change day" }));
    await userEvent.click(screen.getByRole("radio", { name: "Yesterday" }));
    await userEvent.click(screen.getByRole("button", { name: "Log 75 min" }));
    await waitFor(() => expect(logPractice).toHaveBeenCalledTimes(1));
    expect(logPractice.mock.calls[0][0]).toMatchObject({ kind: "class", minutes: "75", loggedOn: "2026-12-13" });
  });

  it("shows the server's message when saving fails", async () => {
    logPractice.mockResolvedValue({ ok: false, error: "That date hasn't happened yet." });
    render(<QuickLog today="2026-12-14" />);
    await userEvent.click(screen.getByRole("radio", { name: "60 min" }));
    await userEvent.click(screen.getByRole("button", { name: "Log 60 min" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("That date hasn't happened yet.");
  });

  it("in preview, shows how logging works without saving anything", async () => {
    render(<QuickLog today="2026-12-14" preview />);
    await userEvent.click(screen.getByRole("radio", { name: "30 min" }));
    await userEvent.click(screen.getByRole("button", { name: "Log 30 min" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Preview: a student's 30 min of class would be saved");
    expect(logPractice).not.toHaveBeenCalled();
  });
});
