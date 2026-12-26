import { ImageResponse } from "next/og";
import { getEmotionMeta } from "@/lib/emotions";
import { formatStoryDate, truncate } from "@/lib/format";
import { placeLabel } from "@/lib/locations";
import {
  POSTCARD_HEIGHT,
  POSTCARD_WIDTH,
} from "@/lib/postcards";
import type { Story } from "@/lib/types";

const POSTCARD_HEADERS = {
  "Cache-Control":
    "public, max-age=0, s-maxage=86400, stale-while-revalidate=604800",
};

function SplitLine({
  left,
  right,
}: {
  left: string;
  right: string;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        width: "100%",
        borderTop: "1px solid rgba(255,255,255,0.14)",
        paddingTop: 22,
        fontSize: 22,
        color: "rgba(245,241,232,0.72)",
      }}
    >
      <div style={{ display: "flex", alignItems: "center" }}>{left}</div>
      <div style={{ display: "flex", alignItems: "center" }}>{right}</div>
    </div>
  );
}

/** 1200x630 public postcard for a story, used for OG previews and sharing. */
export function storyPostcardResponse(story: Story) {
  const meta = getEmotionMeta(story.emotion, story.custom_emotion);
  const place = placeLabel(story.city, story.province) || "Somewhere in the Philippines";
  const title = story.title?.trim() ?? "";
  const hasTitle = title.length > 0;
  const message = truncate(story.message.trim(), hasTitle ? 165 : 235);
  const messageFontSize =
    message.length > 195 ? 33 : message.length > 130 ? 39 : 45;
  const titleFontSize = title.length > 46 ? 36 : 44;
  const author = story.author_username
    ? `@${story.author_username}`
    : "Anonymous";
  const date = formatStoryDate(story.approved_at ?? story.created_at);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          padding: "54px 64px 48px",
          backgroundColor: "#0b0b0d",
          backgroundImage: `radial-gradient(circle at 16% 10%, rgba(${meta.glow}, 0.34), rgba(11,11,13,0) 46%), radial-gradient(circle at 90% 96%, rgba(255,198,41,0.22), rgba(11,11,13,0) 42%), linear-gradient(150deg, #1a150b 0%, #0f0e12 52%, #09090b 100%)`,
          color: "#F5F1E8",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              fontSize: 30,
              fontWeight: 700,
              letterSpacing: 8,
              color: "#FFC629",
            }}
          >
            LetItOut
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              borderRadius: 999,
              border: `1px solid rgba(${meta.glow}, 0.6)`,
              backgroundColor: `rgba(${meta.glow}, 0.16)`,
              padding: "10px 24px",
              fontSize: 24,
              fontWeight: 600,
              color: "#FFE6A6",
            }}
          >
            {meta.label}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            flex: 1,
            width: "100%",
            paddingTop: 18,
            paddingBottom: 18,
          }}
        >
          {hasTitle ? (
            <div
              style={{
                display: "flex",
                fontSize: titleFontSize,
                fontWeight: 700,
                color: "#FFD75E",
                marginBottom: 16,
                lineHeight: "1.18",
              }}
            >
              {truncate(title, 68)}
            </div>
          ) : null}
          <div
            style={{
              display: "flex",
              fontSize: messageFontSize,
              lineHeight: "1.38",
              fontWeight: hasTitle ? 400 : 600,
              color: "#F5F1E8",
            }}
          >
            {`"${message}"`}
          </div>
        </div>

        <SplitLine
          left={date ? `${place}  |  ${date}` : place}
          right={`${author}  |  Every place has a story.`}
        />
      </div>
    ),
    {
      width: POSTCARD_WIDTH,
      height: POSTCARD_HEIGHT,
      headers: POSTCARD_HEADERS,
    },
  );
}

export interface PlacePostcardData {
  city: string;
  province: string;
  region: string;
  storyCount: number | null;
}

/** 1200x630 place card for /place/[slug] social previews. */
export function placePostcardResponse(place: PlacePostcardData) {
  const title = place.city;
  const titleFontSize = title.length > 18 ? 58 : title.length > 12 ? 68 : 82;
  const subtitle =
    place.city === place.province
      ? place.region
      : `${place.province}  |  ${place.region}`;
  const countLabel =
    place.storyCount == null
      ? "Stories from this place"
      : `${place.storyCount} ${place.storyCount === 1 ? "story" : "stories"} from this place`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          padding: "54px 64px 48px",
          backgroundColor: "#0b0b0d",
          backgroundImage:
            "radial-gradient(circle at 18% 12%, rgba(255,198,41,0.34), rgba(11,11,13,0) 48%), radial-gradient(circle at 88% 92%, rgba(229,168,23,0.24), rgba(11,11,13,0) 44%), linear-gradient(150deg, #1a150b 0%, #0f0e12 52%, #09090b 100%)",
          color: "#F5F1E8",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              fontSize: 30,
              fontWeight: 700,
              letterSpacing: 8,
              color: "#FFC629",
            }}
          >
            LetItOut
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              borderRadius: 999,
              border: "1px solid rgba(255,198,41,0.5)",
              backgroundColor: "rgba(255,198,41,0.12)",
              padding: "10px 24px",
              fontSize: 22,
              fontWeight: 600,
              color: "#FFE6A6",
            }}
          >
            Stories from a place
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            flex: 1,
            width: "100%",
          }}
        >
          <div
            style={{
              display: "flex",
              fontSize: titleFontSize,
              fontWeight: 700,
              lineHeight: "1.08",
              color: "#F5F1E8",
            }}
          >
            {title}
          </div>
          <div
            style={{
              display: "flex",
              marginTop: 18,
              fontSize: 30,
              fontWeight: 500,
              color: "#FFC629",
            }}
          >
            {subtitle}
          </div>
          <div
            style={{
              display: "flex",
              marginTop: 30,
              alignSelf: "flex-start",
              borderRadius: 999,
              border: "1px solid rgba(255,255,255,0.16)",
              backgroundColor: "rgba(255,255,255,0.05)",
              padding: "12px 24px",
              fontSize: 24,
              color: "rgba(245,241,232,0.86)",
            }}
          >
            {countLabel}
          </div>
        </div>

        <SplitLine
          left="Every place has a story."
          right="Share yours on LetItOut"
        />
      </div>
    ),
    {
      width: POSTCARD_WIDTH,
      height: POSTCARD_HEIGHT,
      headers: POSTCARD_HEADERS,
    },
  );
}
