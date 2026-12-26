import type { Metadata } from "next";
import { ShareAuthGate } from "@/components/share/share-auth-gate";
import { ShareForm } from "@/components/share/share-form";
import { getSessionProfile } from "@/lib/auth";
import { findPlaceBySlug } from "@/lib/locations";
import { normalizeStoryKind } from "@/lib/story-kinds";

export const instant = false;

export const metadata: Metadata = {
  title: "Share Your Story",
  description:
    "Let it out in four quick steps — feeling, story, place, and preview. Share a note, drop a thought, leave a piece, or post a rant — with your username or anonymously.",
};

interface SharePageProps {
  searchParams: Promise<{
    place?: string | string[];
    kind?: string | string[];
  }>;
}

export default async function SharePage({ searchParams }: SharePageProps) {
  const [session, params] = await Promise.all([getSessionProfile(), searchParams]);

  if (!session?.profile) {
    return <ShareAuthGate />;
  }

  const rawPlace = Array.isArray(params.place) ? params.place[0] : params.place;
  const initialPlace = rawPlace ? findPlaceBySlug(rawPlace) : null;
  const rawKind = Array.isArray(params.kind) ? params.kind[0] : params.kind;
  const initialKind = normalizeStoryKind(rawKind);

  return (
    <ShareForm
      username={session.profile.username}
      initialPlace={initialPlace}
      initialKind={initialKind}
    />
  );
}
