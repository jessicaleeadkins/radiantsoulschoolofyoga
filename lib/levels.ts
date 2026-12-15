// Account level rules. Plans 2 (graduation) and 3 (Stripe webhooks) call this;
// profiles.level and profiles.modules_paused store the result. Nothing is ever deleted here.

export type Level = "free" | "member" | "trainee" | "alumni";
export type LevelEvent =
  | "membership_started"
  | "membership_ended"
  | "enrolled"
  | "graduated"
  | "plan_overdue_14d"
  | "plan_caught_up";

export type LevelState = { level: Level; modulesPaused: boolean };

export function applyLevelEvent(state: LevelState, event: LevelEvent): LevelState {
  switch (event) {
    case "membership_started":
      return state.level === "free" ? { ...state, level: "member" } : state;
    case "membership_ended":
      // Trainees and alumni keep their level when a membership lapses.
      return state.level === "member" ? { ...state, level: "free" } : state;
    case "enrolled":
      return { ...state, level: "trainee" };
    case "graduated":
      return state.level === "trainee" ? { level: "alumni", modulesPaused: false } : state;
    case "plan_overdue_14d":
      return { ...state, modulesPaused: true };
    case "plan_caught_up":
      return { ...state, modulesPaused: false };
  }
}

/** Live classes and workshops come with the account: active members, trainees, alumni and staff. Free accounts pay. */
export function classesIncluded(p: { level: string; role: string }): boolean {
  return ["member", "trainee", "alumni"].includes(p.level) || p.role === "teacher" || p.role === "admin";
}
