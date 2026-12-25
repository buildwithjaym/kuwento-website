export interface WritingPrompt {
  id: string;
  /** Short chip label shown in the spark picker. */
  label: string;
  /** Suggested first line inserted into the story box when tapped. */
  opening: string;
}

/**
 * Simple story starters for the top of the Kwento step. Tapping one drops its
 * opening line into the story box where the writer can edit it freely.
 */
export const WRITING_PROMPTS: readonly WritingPrompt[] = [
  {
    id: "home-smell",
    label: "Home smells",
    opening: "The smell of home always reminds me of",
  },
  {
    id: "place-you-miss",
    label: "A place I miss",
    opening: "There's a place I still miss:",
  },
  {
    id: "childhood-street",
    label: "Childhood street",
    opening: "I still hear our old street whenever I think of",
  },
  {
    id: "meal-made-for-you",
    label: "A meal made for me",
    opening: "I can still taste the",
  },
  {
    id: "rainy-afternoon",
    label: "Rainy afternoon",
    opening: "The rain always takes me back to",
  },
  {
    id: "sea-lesson",
    label: "What the sea taught me",
    opening: "The sea taught me",
  },
  {
    id: "kind-stranger",
    label: "A kind stranger",
    opening: "I never forgot the stranger who",
  },
  {
    id: "laugh-until-hurt",
    label: "Laughing until it hurt",
    opening: "I laughed until it hurt the day",
  },
  {
    id: "jeepney-ride",
    label: "A jeepney ride",
    opening: "I still remember that jeepney ride when",
  },
  {
    id: "younger-self",
    label: "A note to my younger self",
    opening: "To my younger self, I would say:",
  },
  {
    id: "fiesta",
    label: "Fiesta season",
    opening: "Fiesta season in",
  },
  {
    id: "taught-cook",
    label: "Who taught me to cook",
    opening: "I learned to cook because of",
  },
  {
    id: "song-home",
    label: "A song that brings me home",
    opening: "The first few notes of",
  },
  {
    id: "quiet-morning",
    label: "A quiet morning at home",
    opening: "In my hometown, the morning began with",
  },
] as const;

export const PROMPT_BATCH_SIZE = 4;

/** Prompts are saved in drafts by id - older drafts may hold the label. */
export function findWritingPrompt(
  value: string | null | undefined,
): WritingPrompt | null {
  if (!value) return null;
  const needle = value.trim();
  if (!needle) return null;
  return (
    WRITING_PROMPTS.find(
      (prompt) => prompt.id === needle || prompt.label === needle,
    ) ?? null
  );
}
