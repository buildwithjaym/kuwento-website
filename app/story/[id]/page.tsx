import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays, EyeOff, MapPin } from "lucide-react";
import { BackButton } from "@/components/layout/back-button";
import { EmotionBadge } from "@/components/story/emotion-badge";
import { ReportDialogButton } from "@/components/story/report-story";
import { SaveStoryButton } from "@/components/story/save-story-button";
import {
  CopyLinkButton,
  PostcardLink,
  ShareStoryButton,
} from "@/components/story/share-story";
import { StoryArt } from "@/components/story/story-art";
import { StoryThread } from "@/components/thread/story-thread";
import { getStoryThread } from "@/lib/data/messages";
import { getStoryById } from "@/lib/data/stories";
import { formatStoryDateTime, truncate } from "@/lib/format";
import { placeLabel, storyPlaceHref } from "@/lib/locations";
import { storyPostcardPath } from "@/lib/postcards";

export const instant = false;

interface StoryPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: StoryPageProps): Promise<Metadata> {
  const { id } = await params;
  const story = await getStoryById(id);
  if (!story) return { title: "Story not found" };

  const title = story.title?.trim() || truncate(story.message, 56);
  const description = truncate(story.message, 155);
  const place = placeLabel(story.city, story.province);
  const postcard = storyPostcardPath(story.id);
  const imageAlt = `${title} — a LetItOut story from ${
    place || "the Philippines"
  }`;
  return {
    title,
    description,
    openGraph: {
      title: `${title} · LetItOut`,
      description,
      type: "article",
      url: `/story/${story.id}`,
      siteName: "LetItOut",
      locale: "en_PH",
      images: [
        {
          url: postcard,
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
      images: [{ url: postcard, alt: imageAlt }],
    },
    alternates: { canonical: `/story/${story.id}` },
  };
}

export default async function StoryPage({ params }: StoryPageProps) {
  const { id } = await params;
  const story = await getStoryById(id);
  if (!story) notFound();

  const initialThread = await getStoryThread(story.id);
  const place = placeLabel(story.city, story.province);
  const placeHref = storyPlaceHref(story.city, story.province);
  const date = formatStoryDateTime(story.approved_at ?? story.created_at);
  const hasTitle = Boolean(story.title?.trim());
  const isShortQuote = !hasTitle && story.message.length <= 140;
  const shareTitle = story.title?.trim() || truncate(story.message, 60);

  return (
    <article className="mx-auto w-full max-w-2xl px-4 pt-[max(10px,env(safe-area-inset-top))] pb-28 md:px-8 md:pt-8 md:pb-16">
      {/* Top bar */}
      <div className="flex items-center justify-between">
        <BackButton fallbackHref="/explore" />
        <ShareStoryButton
          storyId={story.id}
          title={shareTitle}
          excerpt={truncate(story.message, 120)}
          variant="icon"
        />
      </div>

      {/* Hero art */}
      <div className="relative mt-2 overflow-hidden rounded-3xl ring-1 ring-white/10 sm:mt-3">
        <StoryArt
          emotion={story.emotion}
          customEmotion={story.custom_emotion}
          seed={story.id}
          variant="hero"
          className="aspect-[4/3] w-full sm:aspect-[16/9]"
        />
        <div
          aria-hidden
          className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#0b0b0d] via-[#0b0b0d]/50 to-transparent"
        />
        <div className="absolute top-4 left-4 flex flex-wrap items-center gap-2">
          <EmotionBadge
            emotion={story.emotion}
            customEmotion={story.custom_emotion}
            size="md"
            variant="onArt"
          />
        </div>
      </div>

      {/* Story body */}
      <div className="mt-5 px-0.5 sm:mt-7">
        {hasTitle ? (
          <>
            <h1 className="font-display text-[28px] leading-[1.15] font-medium tracking-tight text-cream sm:text-4xl">
              {story.title}
            </h1>
            <p className="mt-4 text-[16px] leading-[1.85] whitespace-pre-wrap text-cream/90 sm:text-[17px]">
              {story.message}
            </p>
          </>
        ) : isShortQuote ? (
          <blockquote className="font-display text-[27px] leading-[1.3] font-medium tracking-tight text-cream sm:text-[34px]">
            &ldquo;{story.message}&rdquo;
          </blockquote>
        ) : (
          <p className="font-display text-[21px] leading-[1.55] font-medium whitespace-pre-wrap text-cream sm:text-[24px] sm:leading-[1.6]">
            {story.message}
          </p>
        )}

        {/* Meta */}
        <div className="mt-6 flex flex-wrap items-center gap-x-7 gap-y-2.5 border-y border-white/[0.07] py-4 text-[13px] text-cream/80">
          <span className="inline-flex items-center gap-2">
            <MapPin aria-hidden className="size-4 text-gold" />
            {place && placeHref ? (
              <Link
                href={placeHref}
                className="underline-offset-4 transition-colors hover:text-gold hover:underline"
              >
                {place}
              </Link>
            ) : (
              place || "Somewhere in the Philippines"
            )}
          </span>
          <span className="inline-flex items-center gap-2">
            <CalendarDays aria-hidden className="size-4 text-gold" />
            {date}
          </span>
          {story.author_username ? (
            <Link
              href={`/${story.author_username}`}
              className="inline-flex items-center gap-1.5 text-gold/90 underline-offset-4 transition-colors hover:text-gold hover:underline"
            >
              @{story.author_username}
            </Link>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-ash">
              <EyeOff aria-hidden className="size-4" />
              Anonymous
            </span>
          )}
        </div>

        {/* Actions */}
        <div className="mt-6 space-y-3">
          <ShareStoryButton
            storyId={story.id}
            title={shareTitle}
            excerpt={truncate(story.message, 120)}
          />
          <SaveStoryButton story={story} variant="pill" />
          <div className="flex flex-wrap items-center justify-center gap-1">
            <CopyLinkButton storyId={story.id} />
            <PostcardLink storyId={story.id} />
            <ReportDialogButton storyId={story.id} />
          </div>
        </div>

        {/* Public message thread */}
        <div className="mt-7">
          <StoryThread storyId={story.id} initial={initialThread} />
        </div>

        <p className="mt-6 text-center text-[11px] leading-relaxed text-ash/70">
          LetItOut is a space for honest stories. No likes or followers — just
          stories that connect us, and public message threads where anyone can
          reply kindly, with a username or anonymously.
        </p>
      </div>
    </article>
  );
}
