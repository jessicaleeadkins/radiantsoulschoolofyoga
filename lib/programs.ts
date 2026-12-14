export type ProgramCode = "200HR" | "300HR";

export const PROGRAMS: Record<ProgramCode, { name: string; requiredMinutes: number }> = {
  "200HR": { name: "Radiance 200-hour", requiredMinutes: 200 * 60 },
  "300HR": { name: "Embodiment 300-hour", requiredMinutes: 300 * 60 },
};
