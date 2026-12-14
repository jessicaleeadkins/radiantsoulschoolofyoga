import { z } from "zod";

export const INVALID_EMAIL = "Please enter a valid email.";

const emailSchema = z.string().trim().email();

export function isValidEmail(value: string): boolean {
  return emailSchema.safeParse(value).success;
}
