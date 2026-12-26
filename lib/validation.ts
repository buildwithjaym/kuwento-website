import { z } from "zod";
import {
  PROFANITY_ERROR,
  PROFANITY_STORY_ERROR,
  hasProfanity,
} from "@/lib/profanity";
import { EMOTION_VALUES } from "@/lib/types";

export const USERNAME_REGEX = /^[a-z0-9_]{3,24}$/;

/** Top-level routes and system words that cannot be claimed as usernames. */
export const RESERVED_USERNAMES = new Set([
  "admin",
  "administrator",
  "api",
  "auth",
  "about",
  "explore",
  "guidelines",
  "home",
  "how-it-works",
  "inbox",
  "kwento",
  "letitout",
  "login",
  "logout",
  "map",
  "messages",
  "moderator",
  "more",
  "notes",
  "official",
  "pieces",
  "privacy",
  "random",
  "rants",
  "report",
  "settings",
  "share",
  "signin",
  "signout",
  "signup",
  "stories",
  "story",
  "support",
  "system",
  "thoughts",
  "null",
  "undefined",
  "new",
  "root",
  "www",
]);

export function normalizeUsername(raw: string) {
  return raw.trim().toLowerCase();
}

export function usernameError(raw: string): string | null {
  const username = normalizeUsername(raw);
  if (!username) return "Choose a username.";
  if (!USERNAME_REGEX.test(username)) {
    return "Use 3–24 characters: lowercase letters, numbers, or underscores.";
  }
  if (RESERVED_USERNAMES.has(username)) return "That username is reserved.";
  return null;
}

export const REPORT_REASONS = [
  { value: "inappropriate", label: "Inappropriate content" },
  { value: "harassment", label: "Harassment" },
  { value: "spam", label: "Spam" },
  { value: "personal_info", label: "Personal information" },
  { value: "other", label: "Other" },
] as const;

export const REPORT_REASON_VALUES = [
  "inappropriate",
  "harassment",
  "spam",
  "personal_info",
  "other",
] as const;

export const MESSAGE_MIN_LENGTH = 1;
export const MESSAGE_MAX_LENGTH = 500;

export const storySubmissionSchema = z
  .object({
    title: z
      .string()
      .trim()
      .max(100, "Keep the title under 100 characters.")
      .nullish(),
    message: z
      .string()
      .trim()
      .min(10, "Your story needs at least 10 characters.")
      .max(1500, "Keep your story under 1,500 characters."),
    emotion: z.enum(EMOTION_VALUES),
    customEmotion: z
      .string()
      .trim()
      .max(30, "Keep the custom feeling under 30 characters.")
      .nullish(),
    /** When true, the author is hidden from public views and profile pages. */
    isAnonymous: z.boolean().default(false),
    /** Every story must carry an approximate place so it can be pinned. */
    locationMode: z.enum(["approximate", "manual"], {
      error: "Add an approximate place before publishing.",
    }),
    city: z.string().trim().max(80).nullish(),
    barangay: z.string().trim().max(60).nullish(),
    province: z.string().trim().max(80).nullish(),
    latitude: z.number().finite().min(4).max(22).nullish(),
    longitude: z.number().finite().min(116).max(128).nullish(),
  })
  .superRefine((value, ctx) => {
    if (value.emotion === "other" && !value.customEmotion?.trim()) {
      ctx.addIssue({
        code: "custom",
        path: ["customEmotion"],
        message: "Name the feeling in a word or two.",
      });
    }
    if (hasProfanity(value.message)) {
      ctx.addIssue({
        code: "custom",
        path: ["message"],
        message: PROFANITY_STORY_ERROR,
      });
    }
    if (value.title && hasProfanity(value.title)) {
      ctx.addIssue({
        code: "custom",
        path: ["title"],
        message: PROFANITY_STORY_ERROR,
      });
    }
    if (value.customEmotion && hasProfanity(value.customEmotion)) {
      ctx.addIssue({
        code: "custom",
        path: ["customEmotion"],
        message: PROFANITY_STORY_ERROR,
      });
    }
    if (value.locationMode === "manual") {
      if (!value.city?.trim() || !value.province?.trim()) {
        ctx.addIssue({
          code: "custom",
          path: ["city"],
          message: "Choose a city or province to place your story.",
        });
      }
      if (value.latitude == null || value.longitude == null) {
        ctx.addIssue({
          code: "custom",
          path: ["city"],
          message: "We couldn't find that place. Choose another one.",
        });
      }
    }
    if (value.locationMode === "approximate") {
      if (value.latitude == null || value.longitude == null) {
        ctx.addIssue({
          code: "custom",
          path: ["latitude"],
          message: "Share your approximate location first, or choose a place.",
        });
      }
    }
  });

export type StorySubmissionInput = z.infer<typeof storySubmissionSchema>;

/** Public message posted on a story's thread. */
export const messageSchema = z
  .object({
    storyId: z.string().min(1, "Story not found.").max(64),
    body: z
      .string()
      .trim()
      .min(MESSAGE_MIN_LENGTH, "Write a short message first.")
      .max(
        MESSAGE_MAX_LENGTH,
        `Keep your message under ${MESSAGE_MAX_LENGTH} characters.`,
      ),
    /** When true, the public thread shows "Anonymous" instead of a username. */
    isAnonymous: z.boolean().default(false),
    /** Optional public message being replied to (validated as a UUID server-side). */
    replyToId: z.string().max(64).nullable().optional(),
  })
  .superRefine((value, ctx) => {
    if (hasProfanity(value.body)) {
      ctx.addIssue({
        code: "custom",
        path: ["body"],
        message: PROFANITY_ERROR,
      });
    }
  });

export type MessageInput = z.infer<typeof messageSchema>;

export const reportSchema = z.object({
  storyId: z.string().min(1),
  reason: z.enum(REPORT_REASON_VALUES),
  details: z
    .string()
    .trim()
    .max(300, "Keep the details under 300 characters.")
    .optional()
    .or(z.literal("")),
});

export const signInSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});

export const signUpSchema = z.object({
  username: z
    .string()
    .transform((v) => normalizeUsername(v))
    .superRefine((value, ctx) => {
      const error = usernameError(value);
      if (error) ctx.addIssue({ code: "custom", message: error });
    }),
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  password: z
    .string()
    .min(8, "Use at least 8 characters.")
    .max(72, "Password is too long."),
});

export const profileUpdateSchema = z.object({
  username: z
    .string()
    .transform((v) => normalizeUsername(v))
    .superRefine((value, ctx) => {
      const error = usernameError(value);
      if (error) ctx.addIssue({ code: "custom", message: error });
    }),
  displayName: z
    .string()
    .trim()
    .max(50, "Keep your display name under 50 characters.")
    .optional()
    .or(z.literal("")),
  bio: z
    .string()
    .trim()
    .max(200, "Keep your bio under 200 characters.")
    .optional()
    .or(z.literal("")),
});

export function firstZodError(error: z.ZodError): string {
  return (
    error.issues[0]?.message ?? "Please check the form and try again."
  );
}
