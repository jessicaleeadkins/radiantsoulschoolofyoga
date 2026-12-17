import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";

import { ModulePicker } from "@/app/teach/content/ModulePicker";

const modules = [
  { id: "a1", program: "200HR", number: 1, title: "Foundations" },
  { id: "a2", program: "200HR", number: 2, title: "Breath" },
  { id: "b1", program: "300HR", number: 1, title: "Embodied anatomy" },
  { id: "b2", program: "300HR", number: 2, title: "Subtle body" },
];

function Harness({ start = [] as string[], placed = [] as string[] }) {
  const [sel, setSel] = useState(start);
  return <ModulePicker modules={modules} selected={sel} onChange={setSel} placed={placed} />;
}

describe("ModulePicker", () => {
  it("shows one training's modules at a time", async () => {
    render(<Harness />);
    expect(screen.getByLabelText("Module 1: Foundations")).toBeInTheDocument();
    expect(screen.queryByLabelText("Module 1: Embodied anatomy")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Embodiment (300HR)" }));
    expect(screen.getByLabelText("Module 1: Embodied anatomy")).toBeInTheDocument();
    expect(screen.queryByLabelText("Module 1: Foundations")).not.toBeInTheDocument();
  });

  it("keeps picks from the other training and counts them", async () => {
    render(<Harness />);
    await userEvent.click(screen.getByLabelText("Module 2: Breath"));
    await userEvent.click(screen.getByRole("button", { name: "Embodiment (300HR)" }));
    await userEvent.click(screen.getByLabelText("Module 2: Subtle body"));
    expect(screen.getByRole("button", { name: "Radiance (200HR) · 1 chosen" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Radiance (200HR) · 1 chosen" }));
    expect(screen.getByLabelText("Module 2: Breath")).toBeChecked();
  });

  it("opens on the training an item is already in", () => {
    render(<Harness placed={["b1"]} />);
    expect(screen.getByLabelText(/Module 1: Embodied anatomy/)).toBeDisabled();
  });
});
