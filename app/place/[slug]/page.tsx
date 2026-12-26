import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  ArrowUpRight,
  CalendarDays,
  Compass,
  MapPin,
  Sparkles,
} from "lucide-react";
import { BackButton } from "@/components/layout/back-button";
import { StoryCard } from "@/components/story/story-card";
import { EmotionIcon } from "@/components/story/emotion-icon";
import { getApprovedStories } from "@/lib/data/stories";
import { EMOTIONS } from "@/lib/emotions";
import { truncate } from "@/lib/format";
import {
  findPlaceBySlug,
  placeLabel,
  placeSlug,
  storyMatchesPlace,
} from "@/lib/locations";
import { placePostcardPath } from "@/lib/postcards";

export const instant = false;

interface PlacePageProps {
  params: Promise<{ slug: string }>;
}

function siteUrl() {
  return (
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") ||
    "https://letitout.site"
  );
}

function placeName(place: { city: string; province: string }) {
  return placeLabel(place.city, place.province) || place.city;
}

export async function generateMetadata({
  params,
}: PlacePageProps): Promise<Metadata> {
  const { slug } = await params;
  const place = findPlaceBySlug(slug);
  if (!place) return { title: "Place not found" };

  const canonicalSlug = placeSlug(place);
  const canonical = `/place/${canonicalSlug}`;
  const name = placeName(place);
  const title = `Stories from ${name}`;
  const description = `Read anonymous stories from ${name} (${place.region}). Discover stories from ${place.city} on LetItOut — every place has a story.`;
  const image = placePostcardPath(canonicalSlug);
  const imageAlt = `Stories from ${name} — LetItOut`;

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      title: `${title} · LetItOut`,
      description,
      type: "website",
      url: canonical,
      siteName: "LetItOut",
      locale: "en_PH",
      images: [
        {
          url: image,
          width: 1200,
          height: 630,
          alt: imageAlt,
          type: "image/png",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} · LetItOut`,
      description,
      images: [image],
    },
  };
}

export default async function PlacePage({ params }: PlacePageProps) {
  const { slug } = await params;
  const place = findPlaceBySlug(slug);
  if (!place) notFound();

  const { stories, reachable } = await getApprovedStories();
  const placeStories = stories.filter((story) =>
    storyMatchesPlace(story, place),
  );

  const counts = new Map<string, number>();
  for (const story of placeStories) {
    const key = String(story.emotion);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const emotionRows = EMOTIONS.map((emotion) => ({
    ...emotion,
    count: counts.get(emotion.value) ?? 0,
  })).filter((emotion) => emotion.count > 0);

  const canonicalSlug = placeSlug(place);
  const name = placeName(place);
  const mapHref = `/?place=${encodeURIComponent(canonicalSlug)}`;
  const shareHref = `/share?place=${encodeURIComponent(canonicalSlug)}`;
  const storyCount = placeStories.length;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: `Stories from ${name}`,
    description: `Anonymous stories from ${name}, ${place.region}.`,
    url: `${siteUrl()}/place/${canonicalSlug}`,
    about: {
      "@type": "Place",
      name,
      address: {
        "@type": "PostalAddress",
        addressLocality: place.city,
        addressRegion: place.province,
        addressCountry: "PH",
      },
      geo: {
        "@type": "GeoCoordinates",
        latitude: place.lat,
        longitude: place.lng,
      },
    },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: storyCount,
      itemListElement: placeStories.slice(0, 10).map((story, index) => ({
        "@type": "ListItem",
        position: index + 1,
        url: `${siteUrl()}/story/${story.id}`,
        name: story.title?.trim() || truncate(story.message, 70),
      })),
    },
  };

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pt-[max(14px,env(safe-area-inset-top))] pb-28 md:px-8 md:pt-8 md:pb-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />

      <div className="flex items-center justify-between">
        <BackButton fallbackHref="/explore" />
        <Link
          href={shareHref}
          className="inline-flex items-center gap-1.5 rounded-full bg-gold px-3.5 py-2 text-xs font-bold text-ink shadow-[0_8px_22px_-8px_rgba(255,198,41,0.8)] transition-all hover:brightness-105 active:scale-95"
        >
          <Sparkles aria-hidden className="size-3.5" strokeWidth={2.4} />
          Share yours
        </Link>
      </div>

      {/* Place header */}
      <header className="animate-rise relative mt-4 overflow-hidden rounded-3xl border border-white/[0.07] bg-[#151518]">
        <div
          aria-hidden
          className="relative h-28 overflow-hidden bg-[radial-gradient(120%_160%_at_15%_0%,rgba(255,198,41,0.42),transparent_55%),radial-gradient(90%_140%_at_100%_100%,rgba(229,168,23,0.28),transparent_60%),linear-gradient(160deg,#221b0d,#111113)]"
        >
          <div className="starfield absolute inset-0 opacity-70" />
          <span className="absolute top-5 left-[22%] size-1 rounded-full bg-white/70" />
          <span className="absolute top-8 right-[26%] size-1.5 rounded-full bg-gold/80 shadow-[0_0_10px_2px_rgba(255,198,41,0.6)]" />
          <span className="absolute bottom-4 left-[52%] size-1 rounded-full bg-white/40" />
        </div>

        <div className="px-5 pb-5 sm:px-6">
          <div className="-mt-8 flex items-end justify-between gap-3">
            <span className="grid size-16 shrink-0 place-items-center rounded-2xl border border-gold/40 bg-[#151518] text-gold shadow-[0_12px_32px_-8px_rgba(255,198,41,0.55)]">
              <MapPin aria-hidden className="size-8" strokeWidth={2.1} />
            </span>
            <span className="mb-1 inline-flex items-center gap-1.5 rounded-full border border-gold/30 bg-gold/10 px-3 py-1.5 text-[11px] font-semibold text-gold">
              <Compass aria-hidden className="size-3.5" />
              {place.region}
            </span>
          </div>

          <p className="mt-5 text-[11px] font-semibold tracking-[0.16em] text-gold/85 uppercase">
            Place stories
          </p>
          <h1 className="mt-1 font-display text-[32px] leading-[1.1] font-medium tracking-tight text-cream sm:text-4xl">
            Stories from {place.city}
          </h1>
          <p className="mt-1.5 text-sm font-medium text-gold/90">
            {place.city === place.province
              ? place.region
              : `${place.province} · ${place.region}`}
          </p>
          <p className="mt-3 max-w-lg text-[14px] leading-relaxed text-ash">
            Anonymous stories shared from {name}. Every place has a story —
            these are the ones people chose to leave here.
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/[0.07] pt-4 text-[13px]">
            <span className="inline-flex items-center gap-2 text-cream">
              <CalendarDays aria-hidden className="size-4 text-gold" />
              <strong className="font-semibold">
                {storyCount} {storyCount === 1 ? "story" : "stories"}
              </strong>
              <span className="text-ash">shared here</span>
            </span>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href={mapHref}
              className="inline-flex items-center gap-1.5 rounded-full border border-gold/40 bg-gold/10 px-4 py-2 text-xs font-bold text-gold transition-all outline-none hover:bg-gold/15 focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-[0.98]"
            >
              <MapPin aria-hidden className="size-3.5" />
              View on map
              <ArrowUpRight aria-hidden className="size-3.5" />
            </Link>
            <Link
              href={shareHref}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.04] px-4 py-2 text-xs font-semibold text-cream/85 transition-colors outline-none hover:border-gold/40 hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70"
            >
              Share from {place.city}
            </Link>
          </div>
        </div>
      </header>

      {/* Emotion counts */}
      {emotionRows.length > 0 ? (
        <section className="mt-6" aria-labelledby="place-emotions-heading">
          <h2
            id="place-emotions-heading"
            className="text-[11px] font-semibold tracking-[0.16em] text-ash/85 uppercase"
          >
            Feelings shared here
          </h2>
          <ul className="mt-2.5 flex flex-wrap gap-2">
            {emotionRows.map((emotion) => (
              <li
                key={emotion.value}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.035] px-3 py-1.5 text-xs font-semibold text-cream/85"
              >
                <EmotionIcon
                  emotion={emotion.value}
                  className="size-3.5 text-gold"
                  strokeWidth={2.3}
                />
                {emotion.label}
                <span className="rounded-full bg-gold/15 px-1.5 py-0.5 text-[10px] font-bold text-gold tabular-nums">
                  {emotion.count}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* Stories */}
      <section className="mt-7" aria-labelledby="place-stories-heading">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2
              id="place-stories-heading"
              className="font-display text-[22px] leading-none font-medium text-cream"
            >
              Stories from {place.city}
            </h2>
            <p className="mt-1.5 text-xs text-ash">
              Latest approved stories pinned to this place.
            </p>
          </div>
        </div>

        {placeStories.length > 0 ? (
          <div className="mt-4 flex flex-col gap-3">
            {placeStories.map((story, index) => (
              <StoryCard
                key={story.id}
                story={story}
                style={{ animationDelay: `${Math.min(index, 8) * 45}ms` }}
              />
            ))}
          </div>
        ) : (
          <div className="surface-card animate-rise mt-4 rounded-3xl px-6 py-10 text-center">
            <div className="mx-auto grid size-16 place-items-center rounded-full border border-gold/25 bg-gold/10 text-gold">
              <MapPin aria-hidden className="size-7" />
            </div>
            <p className="mt-4 font-display text-xl leading-snug text-cream">
              {reachable
                ? `No Stories from ${place.city} yet.`
                : `We couldn't load stories from ${place.city} right now.`}
            </p>
            <p className="mx-auto mt-1.5 max-w-xs text-sm leading-relaxed text-ash">
              {reachable
                ? `Maybe yours will be the first story from ${place.city}.`
                : "Please try again in a moment."}
            </p>
            {reachable ? (
              <Link
                href={shareHref}
                className="mt-5 inline-flex rounded-full bg-gold px-5 py-2.5 text-xs font-bold text-ink transition-all hover:brightness-105"
              >
                Share the first story
              </Link>
            ) : null}
          </div>
        )}
      </section>

      <p className="mt-8 text-center text-[11px] leading-relaxed text-ash/70">
        LetItOut is a space for anonymous stories. No likes or followers — just
        stories that connect us, with a public thread on every story.
      </p>
    </div>
  );
}
