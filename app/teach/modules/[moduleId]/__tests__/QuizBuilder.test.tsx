import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";

const saveQuiz = vi.hoisted(() => vi.fn());
const refresh = vi.hoisted(() => vi.fn());
vi.mock("@/app/teach/content/actions", () => ({ saveQuiz }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

import { QuizBuilder } from "@/app/teach/modules/[moduleId]/QuizBuilder";

describe("QuizBuilder", () => {
  beforeEach(() => saveQuiz.mockReset());

  it("writes a question with its answers and the right one, then saves", async () => {
    saveQuiz.mockResolvedValue({ ok: true });
    render(<QuizBuilder lessonId="l1" initial={[]} />);
    await userEvent.click(screen.getByRole("button", { name: "Add a question" }));
    const q = screen.getByRole("group", { name: "Question 1" });
    await userEvent.type(within(q).getByLabelText("Question"), "Yoga means");
    await userEvent.type(within(q).getByLabelText("Answer 1"), "To stretch");
    await userEvent.type(within(q).getByLabelText("Answer 2"), "To yoke");
    await userEvent.click(within(q).getByRole("radio", { name: "Answer 2 is right" }));
    await userEvent.type(within(q).getByLabelText("Why (shown after they answer)"), "Yuj: to join.");
    await userEvent.click(screen.getByRole("button", { name: "Save quiz" }));
    await waitFor(() =>
      expect(saveQuiz).toHaveBeenCalledWith("l1", [
        { prompt: "Yoga means", options: ["To stretch", "To yoke"], correctIndex: 1, explanation: "Yuj: to join." },
      ]),
    );
    expect(await screen.findByRole("status")).toHaveTextContent("Quiz saved.");
    expect(refresh).toHaveBeenCalled();
  });

  it("adds and removes answers, and shows what the server says is wrong", async () => {
    saveQuiz.mockResolvedValue({ ok: false, error: "Question 1: pick which answer is right." });
    render(<QuizBuilder lessonId="l1" initial={[{ prompt: "P", options: ["a", "b"], correctIndex: -1, explanation: "" }]} />);
    const q = screen.getByRole("group", { name: "Question 1" });
    await userEvent.click(within(q).getByRole("button", { name: "Add an answer" }));
    expect(within(q).getByLabelText("Answer 3")).toBeInTheDocument();
    await userEvent.click(within(q).getByRole("button", { name: "Remove answer 3" }));
    expect(within(q).queryByLabelText("Answer 3")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Save quiz" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Question 1: pick which answer is right.");
  });

  it("removing every question and saving takes the quiz off the lecture", async () => {
    saveQuiz.mockResolvedValue({ ok: true });
    render(<QuizBuilder lessonId="l1" initial={[{ prompt: "P", options: ["a", "b"], correctIndex: 0, explanation: "" }]} />);
    await userEvent.click(screen.getByRole("button", { name: "Remove question 1" }));
    await userEvent.click(screen.getByRole("button", { name: "Save quiz" }));
    await waitFor(() => expect(saveQuiz).toHaveBeenCalledWith("l1", []));
    expect(await screen.findByRole("status")).toHaveTextContent("Quiz removed. Students mark this lecture done themselves.");
  });
});
