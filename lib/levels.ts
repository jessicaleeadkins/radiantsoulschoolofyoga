// Account level rules. Pure: Stripe webhooks (Plan 3) and graduation (Plan 2) call this,
// and the result is stored in profiles.level / profiles.modules_paused.
// A level change never deletes anything a person made.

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
      // Trainees and alumni already have everything a membership gives.
      return state.level === "free" ? { ...state, level: "member" } : { ...state };
    case "membership_ended":
      // Only a plain member drops back to free; trainees and alumni keep their level.
      return state.level === "member" ? { ...state, level: "free" } : { ...state };
    case "enrolled":
      return { ...state, level: "trainee" };
    case "graduated":
      return state.level === "trainee" ? { level: "alumni", modulesPaused: false } : { ...state, modulesPaused: false };
    case "plan_overdue_14d":
      return { ...state, modulesPaused: true };
    case "plan_caught_up":
      return { ...state, modulesPaused: false };
    default: {
      const unknown: never = event;
      throw new Error(`Unknown level event: ${String(unknown)}`);
    }
  }
}
