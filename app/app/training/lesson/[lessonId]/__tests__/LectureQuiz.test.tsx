import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";

const submitQuiz = vi.hoisted(() => vi.fn());
const refresh = vi.hoisted(() => vi.fn());
vi.mock("@/app/app/training/actions", () => ({ submitQuiz }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

import { LectureQuiz } from "@/app/app/training/lesson/[lessonId]/LectureQuiz";

const questions = [
  { id: "q1", prompt: "Yoga means", options: ["To stretch", "To yoke"] },
  { id: "q2", prompt: "Sutras count", options: ["108", "196"] },
];

describe("LectureQuiz", () => {
  beforeEach(() => submitQuiz.mockReset());

  it("checks answers once every question is answered, and opens the next lesson on a pass", async () => {
    submitQuiz.mockResolvedValue({ ok: true, score: 2, total: 2, passed: true, wrong: [] });
    render(<LectureQuiz lessonId="l1" questions={questions} passed={false} nextHref="/app/training/lesson/l2" />);
    const check = screen.getByRole("button", { name: "Check my answers" });
    await userEvent.click(check);
    expect(await screen.findByRole("alert")).toHaveTextContent("Answer every question");
    expect(submitQuiz).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("radio", { name: "To yoke" }));
    await userEvent.click(screen.getByRole("radio", { name: "196" }));
    await userEvent.click(check);
    await waitFor(() => expect(submitQuiz).toHaveBeenCalledWith("l1", [1, 1]));
    expect(await screen.findByRole("status")).toHaveTextContent("You passed: 2 of 2");
    expect(screen.getByRole("link", { name: "Next lesson" })).toHaveAttribute("href", "/app/training/lesson/l2");
    expect(refresh).toHaveBeenCalled();
  });

  it("points to the questions to revisit and lets them try again", async () => {
    submitQuiz.mockResolvedValue({ ok: true, score: 1, total: 2, passed: false, wrong: ["q2"] });
    render(<LectureQuiz lessonId="l1" questions={questions} passed={false} nextHref="/x" />);
    await userEvent.click(screen.getByRole("radio", { name: "To yoke" }));
    await userEvent.click(screen.getByRole("radio", { name: "108" }));
    await userEvent.click(screen.getByRole("button", { name: "Check my answers" }));
    expect(await screen.findByRole("status")).toHaveTextContent("1 of 2. You need 80% to pass");
    expect(screen.getByText("Revisit this one")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(screen.queryByText("Revisit this one")).not.toBeInTheDocument();
  });

  it("shows a passed quiz as done", () => {
    render(<LectureQuiz lessonId="l1" questions={questions} passed nextHref="/x" />);
    expect(screen.getByText(/passed this quiz/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Check my answers" })).not.toBeInTheDocument();
  });
});
