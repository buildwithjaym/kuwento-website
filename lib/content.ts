export type ContentSlug = "about" | "how-it-works" | "privacy" | "guidelines";

export interface ContentSection {
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
}

export interface ContentPageData {
  slug: ContentSlug;
  eyebrow: string;
  title: string;
  intro: string;
  sections: ContentSection[];
}

export const CONTENT_PAGES: Record<ContentSlug, ContentPageData> = {
  about: {
    slug: "about",
    eyebrow: "About KWENTO",
    title: "Every place has a story.",
    intro:
      "KWENTO is an anonymous, location-based storytelling platform for people across the Philippines. It is a quiet corner of the internet where you can share a memory, a feeling, or a piece of your life without revealing who you are.",
    sections: [
      {
        heading: "Why KWENTO exists",
        paragraphs: [
          "Every city, island, and barangay in the Philippines holds thousands of stories that never get told. KWENTO gives those stories a place to live — pinned to the places that shaped them, and shared with people who might need to read them.",
          "We believe a story can connect us more than a profile ever could. That is why KWENTO is built around three simple actions:",
        ],
        bullets: [
          "Discover — find stories on an interactive map of the Philippines.",
          "Share — tell your story anonymously, in your own words.",
          "Connect — feel a little closer to someone, somewhere.",
        ],
      },
      {
        heading: "What KWENTO is not",
        paragraphs: [
          "KWENTO is not social media. There are no likes, comments, followers, direct messages, or public popularity scores. No one is performing for an algorithm here.",
          "Every feature has to make it easier to share a story or discover one. If it doesn't, it doesn't belong.",
        ],
      },
      {
        heading: "Made with love in the Philippines",
        paragraphs: [
          "KWENTO is built for Filipinos, in Filipino and English, with the belief that our smallest moments are worth remembering. Every place has a story — including yours.",
        ],
      },
    ],
  },
  "how-it-works": {
    slug: "how-it-works",
    eyebrow: "How KWENTO Works",
    title: "Discover. Share. Connect.",
    intro:
      "From a single thought to a story on the map — here is the whole journey, with no surprises.",
    sections: [
      {
        heading: "1. Discover stories on the map",
        paragraphs: [
          "Home is a full-screen map of the Philippines. Every glowing golden marker is a published story from that area. Tap a marker to preview it, or use the emotion filter to see only the feelings you're looking for.",
          "You can explore without ever sharing your location or creating an account.",
        ],
      },
      {
        heading: "2. Read and wander",
        paragraphs: [
          "Explore lets you search and browse stories by emotion. Random surprises you with one published story you might never have found otherwise — tap “Another One” for a different kwento.",
          "Every story has its own public link you can copy or share, and a report option if something feels wrong.",
        ],
      },
      {
        heading: "3. Share your kwento",
        paragraphs: [
          "Sharing needs an account, so every kwento is tied to a username instead of nameless spam. Sign up with email and password, then walk through three quick steps: pick how you're feeling, write your story, and choose where it's from — your approximate location, a searchable list of every city and municipality in the Philippines (from Manila to Isabela City and Lamitan), or no location at all.",
          "Your identity stays private. Only your username is shown, and your exact GPS coordinates are never saved or displayed.",
        ],
      },
      {
        heading: "4. Published right away",
        paragraphs: [
          "Your kwento goes live the moment you press Publish — it appears on the map, in Explore, in Random, and on your storyteller page immediately. There is no waiting queue.",
          "Moderators still patrol the map. If a story breaks our Community Guidelines or gets reported, a human moderator can remove it at any time.",
        ],
      },
      {
        heading: "5. Your approximate location",
        paragraphs: [
          "If you share your location, we round it to about 1 kilometre before it is stored. Exact GPS coordinates are never saved, shown, or shared. Manual locations use a city or province centroid.",
          "If you chose “No location”, your story simply appears in Explore without a map pin.",
        ],
      },
      {
        heading: "Your username is your storyteller page",
        paragraphs: [
          "Every account claims a username like kwento.site/your_username. Kwentos you publish show up there with their dates and times, and your email and personal details stay private.",
          "Reading, exploring, and Random never need an account — you only sign in to share or to moderate.",
        ],
      },
    ],
  },
  privacy: {
    slug: "privacy",
    eyebrow: "Privacy Policy",
    title: "Your identity stays private.",
    intro:
      "Privacy is fundamental to KWENTO. This page explains, in plain language, what we collect, why we collect it, and what we will never do with it.",
    sections: [
      {
        heading: "What we collect",
        bullets: [
          "The content of your story, as you wrote it.",
          "The emotion you selected, and an optional custom feeling.",
          "The approximate place you chose to attach to the story.",
          "Your sign-in account (email and a securely hashed password), used to sign you in and tie your kwentos to your username.",
          "A salted, non-reversible fingerprint hash used only to limit spam and rate-limit submissions and reports.",
        ],
      },
      {
        heading: "What we never show publicly",
        bullets: [
          "Your exact GPS coordinates — if you use your location, we round it to roughly 1 km before it is stored or displayed.",
          "Your email address or any sign-in credentials.",
          "Your real identity — stories are shown only with the username you chose.",
          "Who reported a story — reports are anonymous.",
          "Pending, rejected, or removed stories.",
          "Internal hashes or moderation notes.",
        ],
      },
      {
        heading: "Where your data lives",
        paragraphs: [
          "Stories, profiles, and reports are stored in Supabase (PostgreSQL) with Row Level Security enabled. Public surfaces only read published stories from dedicated public views.",
          "The map is rendered with MapLibre using dark basemap tiles from CARTO and OpenStreetMap contributors. Your device connects to those tile servers to display the map.",
          "When you sign in, Supabase sets secure authentication cookies so your session stays active.",
        ],
      },
      {
        heading: "Moderation",
        paragraphs: [
          "A limited team of moderators can review published stories and reports in a protected dashboard. Moderator actions are recorded in a moderation log. This is necessary to keep KWENTO safe.",
        ],
      },
      {
        heading: "Removing your story",
        paragraphs: [
          "If you need a story removed and no longer have access to it, use the Report button on the story and choose “Other”, mentioning that the story is yours and that you would like it removed. A moderator will handle it.",
        ],
      },
    ],
  },
  guidelines: {
    slug: "guidelines",
    eyebrow: "Community Guidelines",
    title: "Keep KWENTO kind.",
    intro:
      "KWENTO is a shared space for real people and real experiences. These simple guidelines keep it safe and meaningful for everyone.",
    sections: [
      {
        heading: "Do",
        bullets: [
          "Share your own experiences, memories, thoughts, and feelings.",
          "Write from the heart — short and simple stories are just as powerful as long ones.",
          "Respect the privacy of other people. Avoid naming private individuals.",
          "Report stories that feel unsafe or harmful.",
        ],
      },
      {
        heading: "Don't",
        bullets: [
          "Don't post personal information — yours or anyone else's — such as full names, phone numbers, addresses, school IDs, or account handles.",
          "No harassment, bullying, threats, or hateful content.",
          "No spam, advertisements, scams, MLM offers, or repeated submissions.",
          "No sexual content involving minors, and no content that promotes self-harm or violence.",
          "Don't impersonate other people or organizations.",
          "Don't attempt to de-anonymize other storytellers.",
        ],
      },
      {
        heading: "How moderation works",
        paragraphs: [
          "Every kwento is published as soon as it is submitted, then stays open to review. Moderators can remove a story that breaks these guidelines at any time, and every report is looked at by a human. Repeated rate-limit abuse is blocked automatically.",
          "Sharing requires an account — one account per person, tied to one username.",
          "Our decisions are made carefully and at our discretion to protect the community.",
        ],
      },
    ],
  },
};
