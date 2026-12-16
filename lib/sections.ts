// The parts of the platform a role can be given, for Teach → People → Roles.

export const APP_SECTIONS = [
  { key: "training", label: "Training" },
  { key: "coach", label: "Cue Coach" },
  { key: "hours", label: "Hours log" },
  { key: "classes", label: "Live classes" },
  { key: "library", label: "Class library" },
  { key: "community", label: "Community" },
] as const;

/** Teaching sections only take effect for people whose account is Teacher. */
export const TEACH_SECTIONS = [
  { key: "teach_review", label: "Teach: Review" },
  { key: "teach_curriculum", label: "Teach: Curriculum" },
  { key: "teach_classes", label: "Teach: Classes and library" },
] as const;

export const ALL_SECTIONS: string[] = [...APP_SECTIONS, ...TEACH_SECTIONS].map((s) => s.key);

/** The built-in role an account follows when it has no custom role. */
export function accountRole(p: { role: string; level: string }): string {
  if (p.role === "admin") return "admin";
  if (p.role === "teacher") return "teacher";
  return p.level;
}
