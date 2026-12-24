import type { EmotionValue } from "@/lib/types";

export interface EmotionMeta {
  value: EmotionValue;
  label: string;
  /** Soft accent (RGB triplet) used for glows, gradients, and icon tints. */
  glow: string;
}

export const EMOTIONS: EmotionMeta[] = [
  { value: "happy", label: "Happy", glow: "255, 198, 41" },
  { value: "grateful", label: "Grateful", glow: "244, 114, 114" },
  { value: "hopeful", label: "Hopeful", glow: "255, 214, 102" },
  { value: "lonely", label: "Lonely", glow: "125, 155, 214" },
  { value: "peaceful", label: "Peaceful", glow: "148, 210, 190" },
  { value: "reflective", label: "Reflective", glow: "176, 170, 214" },
  {
    value: "missing_someone",
    label: "Missing Someone",
    glow: "146, 178, 230",
  },
  { value: "inspired", label: "Inspired", glow: "255, 198, 41" },
  { value: "other", label: "Other", glow: "245, 241, 232" },
];

export const EMOTION_MAP: Record<string, EmotionMeta> = Object.fromEntries(
  EMOTIONS.map((e) => [e.value, e]),
);

const FALLBACK: EmotionMeta = {
  value: "other",
  label: "Other",
  glow: "245, 241, 232",
};

export function getEmotionMeta(
  emotion: string | null | undefined,
  customEmotion?: string | null,
): EmotionMeta {
  const meta = EMOTION_MAP[emotion ?? ""] ?? FALLBACK;
  if (meta.value === "other" && customEmotion?.trim()) {
    return { ...meta, label: customEmotion.trim() };
  }
  return meta;
}
