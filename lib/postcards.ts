export const POSTCARD_WIDTH = 1200;
export const POSTCARD_HEIGHT = 630;

/** Public story postcard image route used for OG tags and sharing. */
export function storyPostcardPath(storyId: string) {
  return `/story/${storyId}/postcard`;
}

/** Public place postcard image route used for OG tags and sharing. */
export function placePostcardPath(slug: string) {
  return `/place/${slug}/postcard`;
}
