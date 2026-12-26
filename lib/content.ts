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
    eyebrow: "About LetItOut",
    title: "Every place has a story.",
    intro:
      "LetItOut is an anonymous, location-based storytelling platform for people across the Philippines. It is a quiet corner of the internet where you can share a memory, a feeling, or a piece of your life without revealing who you are.",
    sections: [
      {
        heading: "Why LetItOut exists",
        paragraphs: [
          "Every city, island, and barangay in the Philippines holds thousands of stories that never get told. LetItOut gives those stories a place to live — pinned to the places that shaped them, and shared with people who might need to read them.",
          "We believe a story can connect us more than a profile ever could. That is why LetItOut is built around three simple actions:",
        ],
        bullets: [
          "Discover — find stories on an interactive map of the Philippines.",
          "Share — let it out as a note, a thought, a piece, or a rant, in your own words.",
          "Connect — join the public message thread on a story that stayed with you, with your username or anonymously.",
        ],
      },
      {
        heading: "What LetItOut is not",
        paragraphs: [
          "LetItOut is not social media. There are no public likes, followers, or popularity scores — no one is performing for an algorithm here. Instead, every story has a public message thread where readers can reply with kindness, and the story owner gets a private notification when someone does.",
          "Every feature has to make it easier to share a story, discover one, or talk about one kindly. If it doesn't, it doesn't belong.",
        ],
      },
      {
        heading: "Made with love in the Philippines",
        paragraphs: [
          "LetItOut is built for Filipinos, in Filipino and English, with the belief that our smallest moments are worth remembering. Every place has a story — including yours.",
        ],
      },
    ],
  },
  "how-it-works": {
    slug: "how-it-works",
    eyebrow: "How LetItOut Works",
    title: "Discover. Share. Connect.",
    intro:
      "From a single thought to a story on the map — here is the whole journey, with no surprises.",
    sections: [
      {
        heading: "1. Discover stories on the map",
        paragraphs: [
          "Home is a full-screen map of the Philippines. Every glowing golden marker is a published story from that area. Tap a marker to preview it, open its public message thread, or use the emotion filter to see only the feelings you're looking for. On desktop, right-click a marker to jump straight to its messages.",
          "You can explore without ever sharing your location or creating an account.",
        ],
      },
      {
        heading: "2. Read and wander",
        paragraphs: [
          "Explore lets you search and browse stories by emotion. Random surprises you with one published story you might never have found otherwise — tap “Another One” for a different story.",
          "Every story has its own public link you can copy or share, and a report option if something feels wrong. If a story touches you, you can reply on its public thread — with your username or anonymously.",
        ],
      },
      {
        heading: "3. Share your story",
        paragraphs: [
          "Sharing needs an account, so every story is tied to a username instead of nameless spam. Sign up with email and password, then walk through quick steps: pick whether you're sharing a Note, Thought, Piece, or Rant, choose how you feel, write your story, and place it on the map.",
          "A location is required so every story can appear on the map — choose your approximate location or search every city and municipality in the Philippines (from Manila to Isabela City and Lamitan).",
          "Your identity stays private. Only your username is shown, or choose to post anonymously, and your exact GPS coordinates are never saved or displayed.",
        ],
      },
      {
        heading: "4. Published right away",
        paragraphs: [
          "Your story goes live the moment you press Publish — it appears on the map, in Explore, in Random, and on your storyteller page immediately. There is no waiting queue.",
          "Moderators still patrol the map. If a story breaks our Community Guidelines or gets reported, a human moderator can remove it at any time. Blocked or abusive words are stopped before a story is published.",
        ],
      },
      {
        heading: "5. Your place on the map",
        paragraphs: [
          "Every story needs a place, and we keep it approximate. If you share your current location, we round it to about 1 kilometre before it is stored. Exact GPS coordinates are never saved, shown, or shared. Manual locations use a city or municipality centroid.",
        ],
      },
      {
        heading: "6. Public story threads",
        paragraphs: [
          "Every story has a public message thread. Anyone can read it, and signed-in readers can reply with their username or anonymously — including on anonymous stories.",
          "When someone posts on your story, you get a private notification in Messages, even if your story is anonymous. Your identity stays hidden on the story, and the reply itself lives in the public thread.",
          "You can delete your own replies, and story owners can remove replies from their threads. Hurtful or abusive words are blocked before posting, and posting is rate-limited so threads stay readable.",
        ],
      },
      {
        heading: "Your username is your storyteller page",
        paragraphs: [
          "Every account claims a username like letitout.site/your_username. Stories you publish show up there with their dates and times, and your email and personal details stay private.",
          "Reading, exploring, Random, and reading story threads never need an account — you only sign in to share, post in a thread, or moderate.",
        ],
      },
    ],
  },
  privacy: {
    slug: "privacy",
    eyebrow: "Privacy Policy",
    title: "Your identity stays private.",
    intro:
      "Privacy is fundamental to LetItOut. This page explains, in plain language, what we collect, why we collect it, and what we will never do with it.",
    sections: [
      {
        heading: "What we collect",
        bullets: [
          "The content of your story, as you wrote it.",
          "The emotion you selected, and an optional custom feeling.",
          "The approximate place you attached to the story — a location is required so it can appear on the map.",
          "Your sign-in account (email and a securely hashed password), used to sign you in and tie your stories and messages to your username.",
          "Messages you post on public story threads, your username when you don't post anonymously, and a hidden record of who posted so moderators can act on abuse.",
          "Read/unread notification state for story owners, so only they see their notification list.",
          "A salted, non-reversible fingerprint hash used only to limit spam and rate-limit submissions, messages, and reports.",
        ],
      },
      {
        heading: "What we never show publicly",
        bullets: [
          "Your exact GPS coordinates — if you use your location, we round it to roughly 1 km before it is stored or displayed.",
          "Your email address or any sign-in credentials.",
          "Your real identity — stories are shown only with the username you chose.",
          "The identity of an anonymous message sender — everyone sees only “Anonymous”.",
          "The identity of an anonymous story's author — even when they reply in their own thread.",
          "Your notification inbox or read state — only you see notifications about your own stories.",
          "Legacy private notes sent before public threads existed — those stay visible only to the recipient.",
          "Who reported a story — reports are anonymous.",
          "Pending, rejected, or removed stories.",
          "Internal hashes or moderation notes.",
        ],
      },
      {
        heading: "Where your data lives",
        paragraphs: [
          "Stories, profiles, reports, and story threads are stored in Supabase (PostgreSQL) with Row Level Security enabled. Public surfaces read published stories and public thread messages from dedicated public views that hide anonymous identities, and each owner's notification list is scoped to their account.",
          "The map is rendered with MapLibre using dark basemap tiles from CARTO and OpenStreetMap contributors. Your device connects to those tile servers to display the map.",
          "When you sign in, Supabase sets secure authentication cookies so your session stays active.",
        ],
      },
      {
        heading: "Moderation",
        paragraphs: [
          "A limited team of moderators can review published stories, reports, and thread messages in a protected dashboard. Moderator actions are recorded in a moderation log. This is necessary to keep LetItOut safe.",
          "Blocked or abusive words are filtered automatically before a story or message is accepted.",
        ],
      },
      {
        heading: "Removing your story",
        paragraphs: [
          "If you need a story removed and no longer have access to it, use the Report button on the story and choose “Other”, mentioning that the story is yours and that you would like it removed. A moderator will handle it. You can delete your own thread messages at any time, and story owners can remove replies from their own story threads through Messages.",
        ],
      },
    ],
  },
  guidelines: {
    slug: "guidelines",
    eyebrow: "Community Guidelines",
    title: "Keep LetItOut kind.",
    intro:
      "LetItOut is a shared space for real people and real experiences. These simple guidelines keep it safe and meaningful for everyone.",
    sections: [
      {
        heading: "Do",
        bullets: [
          "Share your own experiences, memories, thoughts, and feelings.",
          "Write from the heart — short and simple stories are just as powerful as long ones.",
          "Respect the privacy of other people. Avoid naming private individuals.",
          "Be kind in public story threads. Anyone can read and reply — even on anonymous stories.",
          "Report stories or messages that feel unsafe or harmful.",
        ],
      },
      {
        heading: "Don't",
        bullets: [
          "Don't post personal information — yours or anyone else's — such as full names, phone numbers, addresses, school IDs, or account handles.",
          "No harassment, bullying, threats, or hateful content.",
          "No profanity, insults, or abusive language — blocked words are stopped before publishing or sending.",
          "No spam, advertisements, scams, MLM offers, or repeated submissions.",
          "Don't use story threads to harass, advertise, spam, or flood a conversation.",
          "Don't try to guess or reveal who wrote an anonymous story or message.",
          "No sexual content involving minors, and no content that promotes self-harm or violence.",
          "Don't impersonate other people or organizations.",
          "Don't attempt to de-anonymize other storytellers.",
        ],
      },
      {
        heading: "How moderation works",
        paragraphs: [
          "Every story is checked for blocked language before it is published, then stays open to review. Moderators can remove a story that breaks these guidelines at any time, and every report is looked at by a human. Repeated rate-limit abuse is blocked automatically.",
          "Story threads are public. Anyone signed in can reply with their username or anonymously; blocked words are filtered before posting and posting is rate-limited.",
          "Story owners get private notifications about replies on their stories, including anonymous stories, and can remove replies from their own threads.",
          "Sharing requires an account — one account per person, tied to one username.",
          "Our decisions are made carefully and at our discretion to protect the community.",
        ],
      },
    ],
  },
};
