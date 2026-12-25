import { getApprovedStories } from "@/lib/data/stories";
import { findPlaceBySlug, storyMatchesPlace } from "@/lib/locations";
import { placePostcardResponse } from "@/lib/og/postcards";

interface PostcardRouteProps {
  params: Promise<{ slug: string }>;
}

/** Public 1200x630 shareable postcard image for a place page. */
export async function GET(_request: Request, { params }: PostcardRouteProps) {
  const { slug } = await params;
  const place = findPlaceBySlug(slug);
  if (!place) {
    return new Response("Postcard not found", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  const { stories, reachable } = await getApprovedStories();
  const storyCount = reachable
    ? stories.filter((story) => storyMatchesPlace(story, place)).length
    : null;

  return placePostcardResponse({
    city: place.city,
    province: place.province,
    region: place.region,
    storyCount,
  });
}
