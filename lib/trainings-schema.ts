import { z } from "zod";
import { cents } from "@/lib/stripe-form";

const blank = (v: unknown) => (v === "" || v === undefined || v === null ? null : v);
const hoursField = (what: string) =>
  z.preprocess(
    blank,
    z.coerce
      .number({ invalid_type_error: `Type the ${what} as a number.` })
      .positive(`Type the ${what} as a number above 0.`)
      .max(1000, `The ${what} can be up to 1,000.`)
      .refine((n) => Math.round(n * 10) === n * 10, "Use whole hours or one decimal place, like 1.5.")
      .nullable(),
  );

/** A training as an admin fills it in on the Trainings page. */
export const trainingSchema = z.object({
  name: z.string().trim().min(2, "Give the training a name.").max(80, "Please keep the name under 80 characters."),
  shortName: z.string().trim().min(1, 'Give it a short name, like "Trauma-informed".').max(30, "Please keep the short name under 30 characters."),
  kind: z.enum(["ytt", "ce", "course"], {
    errorMap: () => ({ message: "Pick what kind of training it is." }),
  }),
  pacing: z.enum(["self_paced", "cohort"], {
    errorMap: () => ({ message: "Pick how people move through it." }),
  }),
  hours: hoursField("hours to finish"),
  ceHours: hoursField("CE hours"),
  price: z.preprocess(blank, z.string().nullable()).transform((v, ctx) => {
    if (v === null) return null;
    const c = cents(v);
    if (c === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Type the price in dollars, like 250 or 249.99.",
      });
      return z.NEVER;
    }
    return c;
  }),
  memberPercent: z.preprocess(
    blank,
    z.coerce
      .number({
        invalid_type_error: "Type the members' discount as a percent.",
      })
      .int("Use a whole percent.")
      .min(1, "The members' discount is 1 to 100 percent, or leave it empty.")
      .max(100, "The members' discount is 1 to 100 percent, or leave it empty.")
      .nullable(),
  ),
  description: z.string().trim().max(2000, "Please keep the description under 2,000 characters.").default(""),
  openForSignup: z.preprocess((v) => v === true || v === "on" || v === "true", z.boolean()),
});

export type TrainingInput = z.infer<typeof trainingSchema>;

/** A training's code, as links and forms send it. */
export const trainingCode = z.string().regex(/^[A-Z0-9][A-Z0-9-]{1,23}$/, "Pick a training.");
