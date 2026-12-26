import type { ReactionCounts, ReactionKey } from "@/lib/data/messages";

/** Canonical display order for Facebook-style reactions. */
export const REACTION_KEYS: readonly ReactionKey[] = [
  "like",
  "love",
  "haha",
  "wow",
  "sad",
  "angry",
];

export interface ReactionMeta {
  label: string;
  /** Tailwind gradient stops for the colored reaction badge. */
  gradient: string;
  /** Tailwind ring/glow accent used when the viewer picked this reaction. */
  accent: string;
}

export const REACTION_META: Record<ReactionKey, ReactionMeta> = {
  like: {
    label: "Like",
    gradient: "from-sky-400 to-blue-600",
    accent: "border-sky-400/60 bg-sky-400/15",
  },
  love: {
    label: "Love",
    gradient: "from-rose-400 to-red-600",
    accent: "border-rose-400/60 bg-rose-400/15",
  },
  haha: {
    label: "Haha",
    gradient: "from-amber-300 to-orange-500",
    accent: "border-amber-300/60 bg-amber-300/15",
  },
  wow: {
    label: "Wow",
    gradient: "from-yellow-300 to-amber-500",
    accent: "border-yellow-300/60 bg-yellow-300/15",
  },
  sad: {
    label: "Sad",
    gradient: "from-sky-300 to-indigo-500",
    accent: "border-sky-300/60 bg-sky-300/15",
  },
  angry: {
    label: "Angry",
    gradient: "from-orange-400 to-red-600",
    accent: "border-orange-400/60 bg-orange-400/15",
  },
};

export function isReactionKey(value: unknown): value is ReactionKey {
  return (
    typeof value === "string" &&
    (REACTION_KEYS as readonly string[]).includes(value)
  );
}

/** Keep only known reactions with positive integer counts. */
export function normalizeReactionCounts(raw: unknown): ReactionCounts {
  const counts: ReactionCounts = {};
  if (!raw || typeof raw !== "object") return counts;

  const record = raw as Record<string, unknown>;
  for (const key of REACTION_KEYS) {
    const value = record[key];
    if (typeof value === "number" && Number.isFinite(value) && value > 0) {
      counts[key] = Math.floor(value);
    }
  }
  return counts;
}

/** Move one reaction count from `previous` to `next` without mutating input. */
export function applyReactionToggle(
  counts: ReactionCounts,
  previous: ReactionKey | null,
  next: ReactionKey | null,
): ReactionCounts {
  const updated: ReactionCounts = { ...counts };

  if (previous) {
    const remaining = (updated[previous] ?? 0) - 1;
    if (remaining > 0) updated[previous] = remaining;
    else delete updated[previous];
  }

  if (next) {
    updated[next] = (updated[next] ?? 0) + 1;
  }

  return updated;
}

/** Existing reactions in canonical order, for summary pills. */
export function activeReactions(counts: ReactionCounts): ReactionKey[] {
  return REACTION_KEYS.filter((key) => (counts[key] ?? 0) > 0);
}
