/** Words as a reader would count them: runs of letters/numbers, with hyphenated words as one. */
export function countWords(text: string): number {
  return text.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu)?.length ?? 0;
}

/** Only the minimum is enforced; the maximum is a target shown to the student. */
export function wordLimitError(words: number, minWords: number | null, _maxWords: number | null): string | null {
  if (minWords && words < minWords) return `Please write at least ${minWords} words. You have ${words}.`;
  return null;
}

export function wordTarget(minWords: number | null, maxWords: number | null): string | null {
  if (minWords && maxWords) return `${minWords}–${maxWords} words`;
  if (minWords) return `At least ${minWords} words`;
  if (maxWords) return `Up to ${maxWords} words`;
  return null;
}
