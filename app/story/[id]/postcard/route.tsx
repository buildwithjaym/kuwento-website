import { getStoryById } from "@/lib/data/stories";
import { storyPostcardResponse } from "@/lib/og/postcards";

interface PostcardRouteProps {
  params: Promise<{ id: string }>;
}

/** Public 1200x630 shareable postcard image for an approved LetItOut. */
export async function GET(_request: Request, { params }: PostcardRouteProps) {
  const { id } = await params;
  const story = await getStoryById(id);
  if (!story) {
    return new Response("Postcard not found", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
  return storyPostcardResponse(story);
}
