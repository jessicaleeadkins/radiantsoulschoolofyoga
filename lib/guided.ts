// Guided reflections: an assignment with several prompts, each with its own answer box and word limits.
import { z } from "zod";
import { countWords } from "@/lib/words";

export type AssignmentKind = "essay" | "reading" | "guided";

export const ASSIGNMENT_KIND_LABEL: Record<AssignmentKind, string> = {
  essay: "Reflective essay",
  reading: "Reading",
  guided: "Guided reflection",
};

export const kindLabel = (kind: string) => ASSIGNMENT_KIND_LABEL[kind as AssignmentKind] ?? "Assignment";

/** Each prompt asks for 50 to 2,000 words unless the teacher narrows it; 2,000 is the most. */
export const PROMPT_MIN_WORDS = 50;
export const PROMPT_MAX_WORDS = 2000;
export const MAX_PROMPTS = 20;

export type Prompt = { id: string; text: string; minWords: number; maxWords: number };
export type Answer = { promptId: string; prompt: string; text: string };

const promptSchema = z
  .object({
    id: z.string().min(1).max(40),
    text: z.string().trim().min(1, "Every prompt needs its question.").max(2000, "Please keep each prompt under 2,000 characters."),
    minWords: z.coerce.number().int().min(1, "A prompt's minimum is at least 1 word.").max(PROMPT_MAX_WORDS, "A prompt can ask for up to 2,000 words."),
    maxWords: z.coerce.number().int().min(1).max(PROMPT_MAX_WORDS, "A prompt can ask for up to 2,000 words."),
  })
  .refine((p) => p.minWords <= p.maxWords, "A prompt's minimum can't be more than its maximum.");

/** The prompts a form sends, as JSON text in a hidden field. */
export const promptsField = z.preprocess(
  (v) => {
    if (typeof v !== "string") return v ?? [];
    if (v.trim() === "") return [];
    try {
      return JSON.parse(v);
    } catch {
      return null;
    }
  },
  z.array(promptSchema, { invalid_type_error: "We couldn't read the prompts. Please try again." }).max(MAX_PROMPTS, "Please keep it to 20 prompts or fewer."),
);

/** Stored as [{id, text, min_words, max_words}]. */
export function promptsToDb(prompts: Prompt[]) {
  return prompts.map((p) => ({ id: p.id, text: p.text, min_words: p.minWords, max_words: p.maxWords }));
}

/** Read stored prompts, skipping anything malformed. */
export function readPrompts(json: unknown): Prompt[] {
  if (!Array.isArray(json)) return [];
  return json.flatMap((p) => {
    if (!p || typeof p !== "object") return [];
    const r = p as Record<string, unknown>;
    if (typeof r.id !== "string" || typeof r.text !== "string") return [];
    return [{ id: r.id, text: r.text, minWords: Number(r.min_words) || PROMPT_MIN_WORDS, maxWords: Number(r.max_words) || PROMPT_MAX_WORDS }];
  });
}

/** Read stored answers: [{prompt_id, prompt, text}]. */
export function readAnswers(json: unknown): Answer[] {
  if (!Array.isArray(json)) return [];
  return json.flatMap((a) => {
    if (!a || typeof a !== "object") return [];
    const r = a as Record<string, unknown>;
    if (typeof r.prompt_id !== "string" || typeof r.text !== "string") return [];
    return [{ promptId: r.prompt_id, prompt: typeof r.prompt === "string" ? r.prompt : "", text: r.text }];
  });
}

/** Teachers' notes on single answers: {prompt_id: note}. */
export function readAnswerNotes(json: unknown): Record<string, string> {
  if (!json || typeof json !== "object" || Array.isArray(json)) return {};
  return Object.fromEntries(Object.entries(json as Record<string, unknown>).filter(([, v]) => typeof v === "string" && v.trim() !== "")) as Record<
    string,
    string
  >;
}

/** "50–2,000 words" for one prompt. */
export function promptTarget(p: Prompt) {
  return `${p.minWords.toLocaleString("en-US")}–${p.maxWords.toLocaleString("en-US")} words`;
}

/** The first answer that's missing or outside its prompt's limits, said the way the student needs to hear it. */
export function answersError(prompts: Prompt[], answers: Record<string, string>): { promptId: string; message: string } | null {
  for (const [i, p] of prompts.entries()) {
    const words = countWords(answers[p.id] ?? "");
    const which = prompts.length > 1 ? `Prompt ${i + 1}` : "Your answer";
    if (words === 0)
      return { promptId: p.id, message: prompts.length > 1 ? `${which} still needs an answer.` : "Please write your answer before you send it." };
    if (words < p.minWords) return { promptId: p.id, message: `${which} needs at least ${p.minWords.toLocaleString("en-US")} words. It has ${words}.` };
    if (words > p.maxWords)
      return {
        promptId: p.id,
        message: `${which} can be up to ${p.maxWords.toLocaleString("en-US")} words. It has ${words.toLocaleString("en-US")}.`,
      };
  }
  return null;
}

/** The whole reflection as one text: each prompt followed by its answer. Kept in body for lists and exports. */
export function composeBody(answers: Answer[]): string {
  return answers.map((a) => `${a.prompt}\n\n${a.text.trim()}`).join("\n\n———\n\n");
}

/** Answers in prompt order, with each prompt's wording as the student saw it. */
export function answersFor(prompts: Prompt[], byId: Record<string, string>): Answer[] {
  return prompts.map((p) => ({ promptId: p.id, prompt: p.text, text: (byId[p.id] ?? "").trim() }));
}

export function answersToDb(answers: Answer[]) {
  return answers.map((a) => ({ prompt_id: a.promptId, prompt: a.prompt, text: a.text }));
}

/** Switching an essay to a guided reflection: its prompt becomes Prompt 1. */
export function promptsFromEssay(instructions: string, newId: () => string): Prompt[] {
  const text = instructions.trim();
  return [{ id: newId(), text, minWords: PROMPT_MIN_WORDS, maxWords: PROMPT_MAX_WORDS }];
}

/** Switching a guided reflection to an essay: the introduction, then the prompts numbered, as one essay prompt. */
export function essayFromPrompts(intro: string, prompts: Prompt[]): string {
  const list = prompts.filter((p) => p.text.trim()).map((p, i) => `${i + 1}. ${p.text.trim()}`);
  return [intro.trim(), list.join("\n\n")].filter(Boolean).join("\n\n");
}
