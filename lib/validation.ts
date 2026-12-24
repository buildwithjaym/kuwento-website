import { z } from "zod";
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
  "kwento",
  "login",
  "logout",
  "map",
  "moderator",
  "more",
  "official",
  "privacy",
  "random",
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
      .min(10, "Your kwento needs at least 10 characters.")
      .max(1500, "Keep your kwento under 1,500 characters."),
    emotion: z.enum(EMOTION_VALUES),
    customEmotion: z
      .string()
      .trim()
      .max(30, "Keep the custom feeling under 30 characters.")
      .nullish(),
    /** When true, the author is hidden from public views and profile pages. */
    isAnonymous: z.boolean().default(false),
    locationMode: z.enum(["approximate", "manual", "none"]),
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
    if (value.locationMode === "manual") {
      if (!value.city?.trim()) {
        ctx.addIssue({
          code: "custom",
          path: ["city"],
          message: "Choose a city or province.",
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
