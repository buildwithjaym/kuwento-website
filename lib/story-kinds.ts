/**
 * The four ways someone can let it out. A "kind" is the tone/format picked in
 * the share flow (Note, Thought, Piece, Rant) and drives the copy, placeholder
 * and publish button. It is optional and defaults to "note".
 */
export const STORY_KIND_VALUES = ["note", "thought", "piece", "rant"] as const;

export type StoryKind = (typeof STORY_KIND_VALUES)[number];

export interface StoryKindMeta {
  value: StoryKind;
  /** Short noun for this submission, e.g. "note". */
  noun: string;
  /** Title-case label, e.g. "Note". */
  label: string;
  /** Primary CTA, e.g. "Share a Note". */
  action: string;
  /** Share-step heading, e.g. "Write a note." */
  stepHeading: string;
  /** One-line guidance under the heading. */
  helper: string;
  /** Textarea placeholder. */
  placeholder: string;
  /** Final publish button label. */
  publishLabel: string;
  /** Pending label while publishing. */
  publishPending: string;
  /** Heading on the success screen. */
  successHeading: string;
  /** Toast title after publishing. */
  toastTitle: string;
  /** Extra reminder shown only for rants. */
  note?: string;
}

export const STORY_KINDS: Record<StoryKind, StoryKindMeta> = {
  note: {
    value: "note",
    noun: "note",
    label: "Note",
    action: "Share a Note",
    stepHeading: "Write a note.",
    helper: "A small moment, a quick hello — something worth noticing.",
    placeholder: "A short note from where you are...",
    publishLabel: "Share a Note",
    publishPending: "Sharing your note…",
    successHeading: "Your note is live!",
    toastTitle: "Your note is live!",
  },
  thought: {
    value: "thought",
    noun: "thought",
    label: "Thought",
    action: "Drop a Thought",
    stepHeading: "Drop a thought.",
    helper: "What's on your mind right now? Say it plainly — no pressure.",
    placeholder: "What are you thinking about?...",
    publishLabel: "Drop a Thought",
    publishPending: "Dropping your thought…",
    successHeading: "Your thought is live!",
    toastTitle: "Your thought is live!",
  },
  piece: {
    value: "piece",
    noun: "piece",
    label: "Piece",
    action: "Leave a Piece",
    stepHeading: "Leave a piece.",
    helper: "A memory, a scene, a piece of your story — as much as you want to share.",
    placeholder: "A memory, a scene, a piece of your story...",
    publishLabel: "Leave a Piece",
    publishPending: "Leaving your piece…",
    successHeading: "Your piece is live!",
    toastTitle: "Your piece is live!",
  },
  rant: {
    value: "rant",
    noun: "rant",
    label: "Rant",
    action: "Post a Rant",
    stepHeading: "Let out a rant.",
    helper: "What's bothering you? Let it out — keep it about the situation, not a person.",
    placeholder: "What's bothering you? Let it out...",
    publishLabel: "Post a Rant",
    publishPending: "Posting your rant…",
    successHeading: "Your rant is live!",
    toastTitle: "Your rant is live!",
    note: "Rants are welcome — hate, threats, and naming private people are not.",
  },
};

export const STORY_KIND_LIST: StoryKindMeta[] = STORY_KIND_VALUES.map(
  (value) => STORY_KINDS[value],
);

export function normalizeStoryKind(value: unknown): StoryKind | null {
  if (typeof value !== "string") return null;
  const key = value.trim().toLowerCase();
  return (STORY_KIND_VALUES as readonly string[]).includes(key)
    ? (key as StoryKind)
    : null;
}

export function getStoryKind(value: unknown): StoryKindMeta {
  return STORY_KINDS[normalizeStoryKind(value) ?? "note"];
}
