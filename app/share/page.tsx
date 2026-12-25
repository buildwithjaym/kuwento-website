import type { Metadata } from "next";
import { ShareAuthGate } from "@/components/share/share-auth-gate";
import { ShareForm } from "@/components/share/share-form";
import { getSessionProfile } from "@/lib/auth";
import { findPlaceBySlug } from "@/lib/locations";

export const instant = false;

export const metadata: Metadata = {
  title: "Share Your Kwento",
  description:
    "Share your kwento in four quick steps — feeling, story, place, and preview. Show your username or post anonymously.",
};

interface SharePageProps {
  searchParams: Promise<{ place?: string | string[] }>;
}

export default async function SharePage({ searchParams }: SharePageProps) {
  const [session, params] = await Promise.all([getSessionProfile(), searchParams]);

  if (!session?.profile) {
    return <ShareAuthGate />;
  }

  const rawPlace = Array.isArray(params.place) ? params.place[0] : params.place;
  const initialPlace = rawPlace ? findPlaceBySlug(rawPlace) : null;

  return (
    <ShareForm
      username={session.profile.username}
      initialPlace={initialPlace}
    />
  );
}
