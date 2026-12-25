export const EMOTION_VALUES = [
  "happy",
  "grateful",
  "hopeful",
  "lonely",
  "peaceful",
  "reflective",
  "missing_someone",
  "inspired",
  "other",
] as const;

export type EmotionValue = (typeof EMOTION_VALUES)[number];

export type StoryStatus = "pending" | "approved" | "rejected" | "removed";

export interface Story {
  id: string;
  title: string | null;
  message: string;
  emotion: EmotionValue | string;
  custom_emotion: string | null;
  city: string | null;
  province: string | null;
  latitude: number | null;
  longitude: number | null;
  author_id: string | null;
  author_username: string | null;
  status: StoryStatus | string;
  created_at: string;
  approved_at: string | null;
  /** Only present on private "My Kwentos" reads for the story owner. */
  is_anonymous?: boolean;
}

export interface PublicProfile {
  id: string;
  username: string;
  display_name: string | null;
  bio: string | null;
  created_at: string;
  story_count: number;
}

export type ReportReason =
  | "inappropriate"
  | "harassment"
  | "spam"
  | "personal_info"
  | "other";

export type ReportStatus = "pending" | "reviewed" | "resolved" | "dismissed";

export interface ReportRow {
  id: string;
  story_id: string;
  reason: ReportReason | string;
  details: string | null;
  status: ReportStatus | string;
  created_at: string;
  resolved_at: string | null;
}

export type ModerationAction = "approved" | "rejected" | "removed";

export interface ModerationLogRow {
  id: string;
  story_id: string | null;
  moderator_id: string | null;
  moderator_username?: string | null;
  action: ModerationAction | string;
  notes: string | null;
  created_at: string;
}
