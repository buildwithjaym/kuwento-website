/**
 * Profanity guard for stories, titles, and public story thread messages.
 *
 * The list below covers the words this community asked us to block, including
 * common Filipino/English variants and easy disguises (letter swaps, repeated
 * letters, spaces or punctuation dropped in between letters). Everything is
 * normalised first so "putang ina", "put4ngina" and "P U T A N G I N A" are
 * treated the same.
 *
 * The server checks every story and message with `hasProfanity()` before it is
 * sent to the database; the database repeats a simpler version of the check
 * inside its RPC functions as a second line of defence.
 */

/** All leet/obfuscation characters folded back into plain letters. */
const LEET_MAP: Record<string, string> = {
  "0": "o",
  "1": "i",
  "3": "e",
  "4": "a",
  "5": "s",
  "7": "t",
  "8": "b",
  "9": "g",
  "@": "a",
  "$": "s",
  "!": "i",
  "|": "i",
  "+": "t",
};

/**
 * Stems we never want to see. We build a forgiving regex for each one so
 * repeated letters ("fuuuck"), inflections ("motherfuckers") and letters
 * broken up by spaces/dots/hyphens ("f u c k", "bu-sit") all still match.
 */
const BLOCKED_STEMS = [
  "fuck", // also covers "fuck you", "fucking", and is the tail of "motherfucker"
  "yawa",
  "busit",
  "bullshit",
  "motherfuck",
  "putangina", // letters may be separated: "putang ina", "puta ng ina"
  "tangina",
] as const;

/** Any run of non-letters (spaces, punctuation, symbols) between letters. */
const SEP = "[^a-z]*";

function flexibleStem(stem: string): string {
  return Array.from(stem)
    .map((letter) => `${letter}+`)
    .join(SEP);
}

const BLOCKED_PATTERNS = BLOCKED_STEMS.map(
  (stem) =>
    // Leading boundary keeps "bayawan" or "ambusit" from matching "yawa"/"busit".
    // Trailing [a-z]* allows common extensions (fucking, motherfuckers, ...).
    new RegExp(`(^|[^a-z])(?:${flexibleStem(stem)}[a-z]*)([^a-z]|$)`),
);

/** Normalises text for detection; never used for display or storage. */
export function normalizeProfanityText(
  input: string,
  starChoices: readonly string[] = [],
): string {
  const lowered = input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

  let folded = "";
  let starIndex = 0;
  for (const char of lowered) {
    if (char === "*") {
      const replacement = starChoices[starIndex++] ?? "";
      folded += replacement ? ` ${replacement} ` : " ";
      continue;
    }
    folded += LEET_MAP[char] ?? char;
  }

  // Keep only letters, with single spaces between everything else.
  return ` ${folded.replace(/[^a-z]+/g, " ").trim()} `;
}

const STAR_VOWELS = ["a", "e", "i", "o", "u"] as const;

function starReadings(count: number): string[][] {
  if (count <= 0 || count > 3) return [[]];
  if (count === 1) return STAR_VOWELS.map((vowel) => [vowel]);
  const rest = starReadings(count - 1);
  return STAR_VOWELS.flatMap((vowel) =>
    rest.map((reading) => [vowel, ...reading]),
  );
}

/**
 * True when the text contains any blocked word. Handles case, diacritics,
 * leet substitutions, repeated letters, dropped punctuation and letter
 * spacing ("f u c k   y o u", "putang ina", "sh*t").
 */
export function hasProfanity(input: string | null | undefined): boolean {
  if (!input || typeof input !== "string") return false;
  const stars = (input.match(/\*/g) ?? []).length;

  // "*" is commonly typed in place of a vowel ("f*ck", "b*llsh*t"), so try
  // every vowel reading of up to three stars before giving up.
  for (const reading of starReadings(stars)) {
    const normalized = normalizeProfanityText(input, reading);
    if (BLOCKED_PATTERNS.some((pattern) => pattern.test(normalized))) {
      return true;
    }
  }
  return false;
}

/** Friendly, non-echoing error shown whenever a blocked word is detected. */
export const PROFANITY_ERROR =
  "Let's keep it kind — that wording breaks our Community Guidelines. Try saying it another way.";

/** Story variant so share-form and action errors stay in sync. */
export const PROFANITY_STORY_ERROR =
  "Let's keep it kind — please reword that before sharing.";
