/** Words as a reader would count them: runs of letters/numbers, with hyphenated words as one. */
export function countWords(text: string): number {
  return text.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu)?.length ?? 0;
}

/** Essays are capped at 3,000 words unless the teacher sets a higher limit. */
export const DEFAULT_ESSAY_MAX_WORDS = 3000;

/** Both limits are enforced: at least the minimum, and no more than the maximum. */
export function wordLimitError(words: number, minWords: number | null, maxWords: number | null): string | null {
  if (minWords && words < minWords) return `Please write at least ${minWords} words. You have ${words}.`;
  if (maxWords && words > maxWords)
    return `Please keep it to ${maxWords.toLocaleString("en-US")} words or fewer. You have ${words.toLocaleString("en-US")}.`;
  return null;
}

export function wordTarget(minWords: number | null, maxWords: number | null): string | null {
  if (minWords && maxWords) return `${minWords}–${maxWords} words`;
  if (minWords) return `At least ${minWords} words`;
  if (maxWords) return `Up to ${maxWords} words`;
  return null;
}
