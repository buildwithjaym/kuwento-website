/** Shared brand constants for LetItOut. */
export const BRAND_NAME = "LetItOut";
export const BRAND_TAGLINE = "Every place has a story.";
export const BRAND_DESCRIPTION =
  "LetItOut is an anonymous, location-based storytelling platform for people across the Philippines. Discover stories on the map, let yours out, and join the public message thread on any story.";

/** Public origin used for metadata, share text, and profile URLs. */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://letitout.site"
).replace(/\/$/, "");
export const SITE_HOST = SITE_URL.replace(/^https?:\/\//, "");
