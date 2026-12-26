
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type {
  ExpressionSpecification,
  GeoJSONSource,
  LngLat,
  Map as MapLibreMap,
  StyleSpecification,
} from "maplibre-gl";

import {
  ArrowUpRight,
  BookOpen,
  Crosshair,
  MessageCircle,
  Minus,
  Plus,
  X,
} from "lucide-react";

import Link from "next/link";

import { EmotionBadge } from "@/components/story/emotion-badge";
import { TimeAgo } from "@/components/story/time-ago";
import { PH_BOUNDS, PH_CENTER, placeLabel } from "@/lib/locations";
import { CARTO_STYLE_URL } from "@/lib/map-style";
import phOutline from "@/lib/data/ph-outline.json";
import { truncate } from "@/lib/format";
import type { Story } from "@/lib/types";
import { cn } from "@/lib/utils";

/* -----------------------------------------
   PHILIPPINES-ONLY MASK
----------------------------------------- */

type LngLatTuple = [number, number];

interface PhOutlineGeometry {
  type: "MultiPolygon";
  coordinates: LngLatTuple[][][];
}

// Simplified from Natural Earth 1:10m Admin 0 countries (public domain).
// 97 islands; used to mask out every neighbouring country and sea label so the
// map reads as the Philippines floating on a dark sea.
const PH_OUTLINE = phOutline as unknown as PhOutlineGeometry;

function ringSignedArea(ring: LngLatTuple[]) {
  let area = 0;

  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    area += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
  }

  return area / 2;
}

/** RFC 7946 winding: outer rings counter-clockwise, holes clockwise. */
function orientRing(ring: LngLatTuple[], counterClockwise: boolean): LngLatTuple[] {
  const isCounterClockwise = ringSignedArea(ring) > 0;
  return isCounterClockwise === counterClockwise ? ring : [...ring].reverse();
}

const PH_ISLAND_RINGS = PH_OUTLINE.coordinates.map((polygon) => polygon[0]);
const WORLD_OUTER_RING = orientRing(
  [
    [-179.9, -85],
    [179.9, -85],
    [179.9, 85],
    [-179.9, 85],
  ],
  true
);
const PH_GEO_SOURCE = "kw-philippines";

const PH_MAP_DATA = {
  type: "FeatureCollection" as const,
  features: [
    {
      type: "Feature" as const,
      properties: { kind: "outside" },
      geometry: {
        type: "Polygon" as const,
        coordinates: [
          WORLD_OUTER_RING,
          ...PH_ISLAND_RINGS.map((ring) => orientRing(ring, false)),
        ],
      },
    },
    {
      type: "Feature" as const,
      properties: { kind: "outline" },
      geometry: PH_OUTLINE,
    },
  ],
};

/* Keep the framed area (the map left visible beside overlays) over PH. */
const PH_FOCUS_BOUNDS: [[number, number], [number, number]] = [
  [116.6, 4.4],
  [127.2, 21.6],
];

/* -----------------------------------------
   MAP STYLE
----------------------------------------- */

const RASTER_FALLBACK: StyleSpecification = {
  version: 8,
  glyphs:
    "https://tiles.basemaps.cartocdn.com/v/20261118-01/fonts/{fontstack}/{range}.pbf",
  sources: {
    "carto-dark": {
      type: "raster",
      tiles: [
        "https://a.basemaps.cartocdn.com/dark_nolabels/{z}/{x}/{y}@2x.png",
        "https://b.basemaps.cartocdn.com/dark_nolabels/{z}/{x}/{y}@2x.png",
        "https://c.basemaps.cartocdn.com/dark_nolabels/{z}/{x}/{y}@2x.png",
      ],
      tileSize: 256,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
    },
  },
  layers: [
    {
      id: "background",
      type: "background",
      paint: {
        "background-color": "#15141b",
      },
    },
    {
      id: "carto-dark",
      type: "raster",
      source: "carto-dark",
      paint: {
        "raster-saturation": 0.35,
        "raster-contrast": 0.18,
        "raster-brightness-min": 0.06,
        "raster-brightness-max": 0.95,
      },
    },
  ],
};

/* -----------------------------------------
   MAP STYLE CUSTOMIZATION
----------------------------------------- */

// LetItOut palette: a luminous midnight landmass, deep abyssal navy sea, warm
// slate roads, and a refined champagne-gold rim along the Philippine coastline.
const MAP_PALETTE = {
  land: "#1d1c27",
  water: "#07101f",
  waterShadow: "#050912",
  coastGlow: "#F5B841",
  coastLine: "#FFE29A",
  gold: "#FFC629",
  label: "#E2DACB",
  labelGold: "#F7DC94",
  labelWater: "#7C8BA6",
  halo: "#090a0f",
} as const;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function tuneStyle(style: any): StyleSpecification {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const layers: any[] = Array.isArray(style?.layers) ? style.layers : [];

  for (const layer of layers) {
    const id: string = layer.id ?? "";

    if (!layer.paint) layer.paint = {};

    if (id === "background") {
      layer.paint["background-color"] = MAP_PALETTE.land;
    } else if (id === "landcover") {
      layer.paint["fill-color"] = "#24222d";
      layer.paint["fill-opacity"] = 0.6;
    } else if (id.startsWith("park_")) {
      layer.paint["fill-color"] = "#202b25";
      layer.paint["fill-opacity"] = 0.65;
    } else if (id.startsWith("landuse")) {
      layer.paint["fill-color"] = "#22202b";
      layer.paint["fill-opacity"] = 0.85;
    } else if (id === "water") {
      layer.paint["fill-color"] = MAP_PALETTE.water;
    } else if (id === "water_shadow") {
      layer.paint["fill-color"] = MAP_PALETTE.waterShadow;
    } else if (id === "waterway") {
      layer.paint["line-color"] = "#1d3554";
      layer.paint["line-opacity"] = 0.75;
    } else if (id === "boundary_country_outline") {
      layer.paint["line-color"] = "#2c2937";
      layer.paint["line-opacity"] = 0.4;
      layer.paint["line-width"] = 1.2;
      layer.paint["line-blur"] = 0;
    } else if (id === "boundary_country_inner") {
      layer.paint["line-color"] = "#49425a";
      layer.paint["line-opacity"] = 0.6;
      layer.paint["line-width"] = 0.9;
    } else if (id.startsWith("boundary_")) {
      layer.paint["line-color"] = "#3b3749";
      layer.paint["line-opacity"] = 0.55;
      layer.paint["line-width"] = 0.8;
    } else if (
      id.startsWith("road_") ||
      id.startsWith("tunnel_") ||
      id.startsWith("bridge_") ||
      id.startsWith("rail") ||
      id.startsWith("aeroway")
    ) {
      if (id.includes("fill") || id.includes("_pri_") || id.includes("_trunk_") || id.includes("_mot_")) {
        layer.paint["line-color"] = "#4b4359";
      } else if (
        id.includes("case") ||
        id.includes("ramp") ||
        id.includes("path") ||
        id.startsWith("rail") ||
        id.startsWith("aeroway")
      ) {
        layer.paint["line-color"] = "#2b2835";
      } else {
        layer.paint["line-color"] = "#3a3547";
      }
    } else if (id === "building") {
      layer.paint["fill-color"] = "#2a2734";
      layer.paint["fill-outline-color"] = "#322e3d";
      layer.paint["fill-opacity"] = 0.75;
    } else if (id === "building-top") {
      layer.paint["fill-color"] = "#36313f";
      layer.paint["fill-outline-color"] = "#403a4c";
      layer.paint["fill-opacity"] = 0.88;
    }
  }

  for (const layer of layers) {
    if (layer.type !== "symbol") continue;

    const id: string = layer.id ?? "";

    // Keep the map strictly about the Philippines: drop ocean / sea / river
    // names and hide country labels except our own.
    if (
      id.startsWith("watername") ||
      id === "waterway_label" ||
      id === "place_continent"
    ) {
      layer.layout = { ...(layer.layout ?? {}), visibility: "none" };
      continue;
    }

    if (id.startsWith("place_country")) {
      layer.filter = [
        "all",
        ["==", ["get", "kind"], "country"],
        [
          "==",
          ["coalesce", ["get", "name:en"], ["get", "name"]],
          "Philippines",
        ],
      ];
    }

    if (!layer.paint) layer.paint = {};

    const isCountry = id.startsWith("place_country");
    const isWaterLabel = id.startsWith("watername");
    const isRoadLabel = id.startsWith("roadname");
    const isPlace = id.startsWith("place_");

    layer.paint["text-color"] = isCountry
      ? MAP_PALETTE.labelGold
      : isWaterLabel
        ? MAP_PALETTE.labelWater
        : isRoadLabel
          ? "#918BA4"
          : id === "place_state" || id === "place_continent"
            ? "#D9C79F"
            : MAP_PALETTE.label;
    layer.paint["text-halo-color"] = MAP_PALETTE.halo;
    layer.paint["text-halo-width"] = isCountry ? 1.5 : 1.25;

    if (isPlace) {
      layer.paint["icon-color"] = isCountry ? MAP_PALETTE.coastLine : "#E8B93A";
      layer.paint["icon-halo-color"] = MAP_PALETTE.halo;
      layer.paint["icon-halo-width"] = 1;
    }

    if (id === "housenumber") {
      layer.paint["text-color"] = "transparent";
      layer.paint["text-halo-color"] = "transparent";
    }
  }

  // Mask everything outside the Philippines: neighbouring countries, foreign
  // seas, and their labels disappear. Only the archipelago remains, edged in
  // a restrained champagne rim against the deep navy sea.
  if (style.sources && typeof style.sources === "object") {
    style.sources[PH_GEO_SOURCE] = {
      type: "geojson",
      data: PH_MAP_DATA,
    };

    layers.push(
      {
        id: "kw-outside-philippines",
        type: "fill",
        source: PH_GEO_SOURCE,
        filter: ["==", ["get", "kind"], "outside"],
        paint: {
          "fill-color": MAP_PALETTE.waterShadow,
          "fill-opacity": 1,
        },
      },
      {
        id: "kw-philippines-glow",
        type: "line",
        source: PH_GEO_SOURCE,
        filter: ["==", ["get", "kind"], "outline"],
        layout: {
          "line-cap": "round",
          "line-join": "round",
        },
        paint: {
          "line-color": MAP_PALETTE.coastGlow,
          "line-width": [
            "interpolate",
            ["linear"],
            ["zoom"],
            3.5,
            1.8,
            7,
            2.6,
            11,
            4,
            15,
            6,
          ],
          "line-blur": [
            "interpolate",
            ["linear"],
            ["zoom"],
            3.5,
            2,
            11,
            3,
          ],
          "line-opacity": 0.3,
        },
      },
      {
        id: "kw-philippines-edge",
        type: "line",
        source: PH_GEO_SOURCE,
        filter: ["==", ["get", "kind"], "outline"],
        layout: {
          "line-cap": "round",
          "line-join": "round",
        },
        paint: {
          "line-color": MAP_PALETTE.coastLine,
          "line-width": [
            "interpolate",
            ["linear"],
            ["zoom"],
            3.5,
            0.65,
            7,
            0.95,
            11,
            1.5,
            15,
            2.2,
          ],
          "line-opacity": 0.8,
        },
      }
    );
  }

  style.layers = layers;

  return style as StyleSpecification;
}

let stylePromise: Promise<StyleSpecification> | null = null;

/**
 * Fetches and recolours the basemap once per browser session. The page can
 * also preload the same URL (see `CARTO_STYLE_URL` in the home page head) so
 * the style download starts before React hydrates.
 */
export function loadMapStyle(): Promise<StyleSpecification> {
  if (!stylePromise) {
    stylePromise = (async () => {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 8000);

      try {
        const response = await fetch(CARTO_STYLE_URL, {
          signal: controller.signal,
        });

        if (!response.ok) {
          return RASTER_FALLBACK;
        }

        return tuneStyle(await response.json());
      } catch {
        return RASTER_FALLBACK;
      } finally {
        window.clearTimeout(timer);
      }
    })();
  }

  return stylePromise;
}

/* -----------------------------------------
   EMOTION COLORS
----------------------------------------- */

const EMOTION_COLORS: ExpressionSpecification = [
  "match",
  ["get", "emotion"],
  "happy", "#FFC629",
  "grateful", "#F472B6",
  "hopeful", "#A78BFA",
  "lonely", "#60A5FA",
  "peaceful", "#5EEAD4",
  "reflective", "#A3A3A3",
  "missing_someone", "#818CF8",
  "inspired", "#FB923C",
  "other", "#F5F1E8",
  "#FFC629",
];

function normalizeEmotion(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[\s-]+/g, "_");
}

/** Short, single-line label rendered beside each map pin. */
function storyMapLabel(story: Story) {
  const raw =
    story.title?.trim() ||
    story.message.trim().replace(/\s+/g, " ");
  const max = 30;

  return raw.length > max ? `${raw.slice(0, max - 1).trimEnd()}…` : raw;
}

interface MapPadding {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

/**
 * Keeps the whole archipelago clear of the filter chips and the story panel
 * that sits over the bottom of the map. From md up that panel only occupies
 * the bottom-left corner, so the islands are placed either to the right of it
 * or above it — whichever framing makes them larger.
 */
function getMapPadding(
  map: MapLibreMap,
  container: HTMLElement | null
): MapPadding {
  const width = container?.clientWidth ?? 1024;
  const height = container?.clientHeight ?? 800;

  if (width < 768) {
    // Keep the archipelago prominent above the compact bottom panel.
    const desiredBottom = Math.min(255, Math.max(210, height * 0.3));
    const bottom = Math.min(
      desiredBottom,
      Math.max(150, height - 104 - 160)
    );

    return { top: 104, bottom, left: 12, right: 12 };
  }

  const candidates: MapPadding[] = [];

  const rightOfPanel: MapPadding = {
    top: 102,
    bottom: 32,
    left: 368,
    right: 48,
  };
  // Only use the side-by-side layout when the map column is still wide
  // enough to read; otherwise stack the map above the panel instead.
  if (width - rightOfPanel.left - rightOfPanel.right >= 380) {
    candidates.push(rightOfPanel);
  }

  const stackedBottom = Math.min(
    260,
    Math.max(215, height * 0.3)
  );
  const stacked: MapPadding = {
    top: 106,
    bottom: Math.min(stackedBottom, Math.max(140, height - 106 - 180)),
    left: 24,
    right: 48,
  };
  if (height - stacked.top - stacked.bottom >= 160) {
    candidates.push(stacked);
  }

  if (candidates.length === 0) {
    return { top: 96, bottom: 96, left: 24, right: 24 };
  }

  let best = candidates[0];
  let bestZoom = Number.NEGATIVE_INFINITY;

  for (const padding of candidates) {
    const camera = map.cameraForBounds(PH_BOUNDS, { padding });
    const zoom =
      typeof camera?.zoom === "number"
        ? camera.zoom
        : Number.NEGATIVE_INFINITY;

    if (zoom > bestZoom) {
      bestZoom = zoom;
      best = padding;
    }
  }

  return best;
}

function fitPhilippines(
  map: MapLibreMap,
  container: HTMLElement | null,
  duration = 700
) {
  map.fitBounds(PH_BOUNDS, {
    padding: getMapPadding(map, container),
    duration,
  });
}

type StoryCamera = { center: LngLat; zoom: number };

const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true
  );
}

function storyCoords(story: Story): [number, number] | null {
  if (story.latitude == null || story.longitude == null) return null;

  const lat = Number(story.latitude);
  const lng = Number(story.longitude);

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < 4 ||
    lat > 22 ||
    lng < 116 ||
    lng > 128
  ) {
    return null;
  }

  return [lng, lat];
}

/**
 * Opens on a slightly wider view of the archipelago, then eases into the
 * framed Philippines camera. The minimum zoom stays at the opening view so
 * visitors can breathe a little but never zoom out to the rest of Asia.
 */
function revealPhilippines(map: MapLibreMap, container: HTMLElement | null) {
  const camera = map.cameraForBounds(PH_BOUNDS, {
    padding: getMapPadding(map, container),
  });

  if (!camera?.center || typeof camera.zoom !== "number") {
    fitPhilippines(map, container, 0);
    return;
  }

  const targetZoom = camera.zoom;
  const startZoom = Math.max(4.1, targetZoom - 0.28);

  map.jumpTo({ center: camera.center, zoom: startZoom });
  map.setMinZoom(Math.max(4.0, targetZoom - 0.4));

  if (prefersReducedMotion()) {
    map.jumpTo({ center: camera.center, zoom: targetZoom });
    return;
  }

  map.easeTo({
    center: camera.center,
    zoom: targetZoom,
    duration: 1350,
    easing: easeOutCubic,
    essential: true,
  });
}

/**
 * Keeps the part of the map not covered by the filters / story panel centred
 * over the Philippines after a drag, so the camera never wanders off to empty
 * sea.
 */
function clampFocusToPhilippines(
  map: MapLibreMap,
  container: HTMLElement | null
) {
  if (!container) return;

  const width = container.clientWidth;
  const height = container.clientHeight;
  if (width === 0 || height === 0) return;

  const padding = getMapPadding(map, container);
  const visualX = (padding.left + width - padding.right) / 2;
  const visualY = (padding.top + height - padding.bottom) / 2;
  const visual = map.unproject([visualX, visualY]);

  const lng = Math.min(
    Math.max(visual.lng, PH_FOCUS_BOUNDS[0][0]),
    PH_FOCUS_BOUNDS[1][0]
  );
  const lat = Math.min(
    Math.max(visual.lat, PH_FOCUS_BOUNDS[0][1]),
    PH_FOCUS_BOUNDS[1][1]
  );

  if (
    Math.abs(lng - visual.lng) < 0.03 &&
    Math.abs(lat - visual.lat) < 0.03
  ) {
    return;
  }

  const projected = map.project([lng, lat]);
  const nextCenter = map.unproject([
    width / 2 + (projected.x - visualX),
    height / 2 + (projected.y - visualY),
  ]);

  map.easeTo({
    center: nextCenter,
    duration: prefersReducedMotion() ? 0 : 320,
    easing: easeOutCubic,
  });
}

/* -----------------------------------------
   PHILIPPINES MAP
----------------------------------------- */

interface PhilippinesMapProps {
  stories: Story[];
  emotion: string;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  /** Right-click (context menu) on a pin asks to message that story's author. */
  onStoryMessage?: (storyId: string) => void;
  onRecenterReady?: (fn: () => void) => void;
  /** Optional camera target from deep links (?place= or ?lat=&lng=). */
  focus?: {
    latitude: number;
    longitude: number;
    zoom?: number;
    key: string;
  } | null;
}

export function PhilippinesMap({
  stories,
  emotion,
  selectedId,
  onSelect,
  onStoryMessage,
  onRecenterReady,
  focus,
}: PhilippinesMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const savedCameraRef = useRef<StoryCamera | null>(null);

  const onSelectRef = useRef(onSelect);
  const onStoryMessageRef = useRef(onStoryMessage);

  const [maplibre, setMaplibre] =
    useState<typeof import("maplibre-gl") | null>(null);

  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    onStoryMessageRef.current = onStoryMessage;
  }, [onStoryMessage]);

  /* Prepare valid story locations */

  const featureCollection = useMemo(() => {
    const selectedEmotion = normalizeEmotion(emotion);

    const features = stories.flatMap((story) => {
      if (
        story.latitude == null ||
        story.longitude == null
      ) {
        return [];
      }

      const lat = Number(story.latitude);
      const lng = Number(story.longitude);

      if (
        !Number.isFinite(lat) ||
        !Number.isFinite(lng) ||
        lat < 4 ||
        lat > 22 ||
        lng < 116 ||
        lng > 128
      ) {
        return [];
      }

      const storyEmotion = normalizeEmotion(story.emotion);

      if (
        selectedEmotion !== "all" &&
        storyEmotion !== selectedEmotion
      ) {
        return [];
      }

      return [
        {
          type: "Feature" as const,
          id: story.id,
          properties: {
            storyId: story.id,
            emotion: storyEmotion,
            label: storyMapLabel(story),
          },
          geometry: {
            type: "Point" as const,
            coordinates: [lng, lat] as [number, number],
          },
        },
      ];
    });

    return {
      type: "FeatureCollection" as const,
      features,
    };
  }, [stories, emotion]);

  const featureCollectionRef = useRef(featureCollection);

  useEffect(() => {
    featureCollectionRef.current = featureCollection;

    const source = mapRef.current?.getSource(
      "stories"
    ) as GeoJSONSource | undefined;

    source?.setData(featureCollection);
  }, [featureCollection]);

  /* Initialize MapLibre */

  useEffect(() => {
    let cancelled = false;
    let map: MapLibreMap | null = null;

    async function initialize() {
      if (!containerRef.current) return;

      try {
        // Load the basemap style and the MapLibre chunk in parallel so the
        // map appears as soon as the first of either is ready.
        const stylePromise = loadMapStyle();
        const mod = await import("maplibre-gl");

        const maplibregl = (
          (mod as unknown as {
            default?: typeof mod;
          }).default ?? mod
        ) as typeof mod;

        if (cancelled || !containerRef.current) return;

        // Use local worker when supported by the installed version.
        const workerConfig = maplibregl as typeof mod & {
          setWorkerUrl?: (url: string) => void;
        };

        workerConfig.setWorkerUrl?.(
          "/maplibre/maplibre-gl-worker.mjs"
        );

        const style = await stylePromise;

        if (cancelled || !containerRef.current) return;

        setMaplibre(maplibregl);

        // No tight maxBounds here: MapLibre's symmetric maxBounds constraint
        // fights the asymmetric padding that clears the story panel. Panning is
        // kept on the Philippines by our own padded focus clamp instead.
        map = new maplibregl.Map({
          container: containerRef.current,
          style,
          center: PH_CENTER,
          zoom: 5.1,
          minZoom: 4.0,
          maxZoom: 14,
          maxBounds: [
            [111.5, 1.5],
            [132.5, 24.5],
          ],
          renderWorldCopies: false,
          dragRotate: false,
          touchPitch: false,
          attributionControl: {
            compact: true,
          },
        });

        mapRef.current = map;
        (window as unknown as { __kwMap?: MapLibreMap }).__kwMap = map;

        map.on("error", (event) => {
          console.error(
            "LetItOut MapLibre error:",
            event.error
          );
        });

        // `style.load` fires before every tile, glyph, and sprite has finished
        // downloading, so markers become interactive much sooner than `load`.
        map.once("style.load", () => {
          if (!map || cancelled) return;

          /* STORY SOURCE */

          map.addSource("stories", {
            type: "geojson",
            data: featureCollectionRef.current,
            cluster: true,
            clusterMaxZoom: 11,
            clusterRadius: 48,
          });

          /* CLUSTER GLOW */

          map.addLayer({
            id: "story-cluster-glow",
            type: "circle",
            source: "stories",
            filter: ["has", "point_count"],
            paint: {
              "circle-radius": [
                "step",
                ["get", "point_count"],
                24,
                5, 32,
                25, 42,
                100, 54,
                500, 68,
              ],
              "circle-color": "#FFC629",
              "circle-opacity": 0.24,
              "circle-blur": 1.2,
            },
          });

          /* CLUSTER CIRCLES — grow gently as more stories share a place */

          map.addLayer({
            id: "story-clusters",
            type: "circle",
            source: "stories",
            filter: ["has", "point_count"],
            paint: {
              "circle-radius": [
                "step",
                ["get", "point_count"],
                14,
                5, 18,
                25, 23,
                100, 28.5,
                500, 35,
              ],
              "circle-color": "#FFC629",
              "circle-opacity": 1,
              "circle-stroke-width": 2,
              "circle-stroke-color": "#FFF6D8",
            },
          });

          /* CLUSTER COUNT */

          map.addLayer({
            id: "story-cluster-count",
            type: "symbol",
            source: "stories",
            filter: ["has", "point_count"],
            layout: {
              "text-field": [
                "get",
                "point_count_abbreviated",
              ],
              "text-font": ["Open Sans Bold"],
              "text-size": [
                "step",
                ["get", "point_count"],
                11,
                100, 12.5,
                500, 14,
              ],
              "text-allow-overlap": true,
            },
            paint: {
              "text-color": "#17130B",
            },
          });

          const individualStories: ["!", ["has", string]] = [
            "!",
            ["has", "point_count"],
          ];

          /* STORY GLOW */

          map.addLayer({
            id: "story-points-glow",
            type: "circle",
            source: "stories",
            filter: individualStories,
            paint: {
              "circle-radius": 30,
              "circle-color": EMOTION_COLORS,
              "circle-opacity": 0.3,
              "circle-blur": 1.1,
            },
          });

          /* STORY HALO */

          map.addLayer({
            id: "story-points-halo",
            type: "circle",
            source: "stories",
            filter: individualStories,
            paint: {
              "circle-radius": 13,
              "circle-color": EMOTION_COLORS,
              "circle-opacity": 0.42,
              "circle-blur": 0.7,
            },
          });

          /* GOLD RING AROUND EVERY PIN */

          map.addLayer({
            id: "story-points-ring",
            type: "circle",
            source: "stories",
            filter: individualStories,
            paint: {
              "circle-radius": 8.5,
              "circle-color": "#FFC629",
              "circle-opacity": 0,
              "circle-stroke-width": 1.2,
              "circle-stroke-color": "#FFD75E",
              "circle-stroke-opacity": 0.85,
            },
          });

          /* SELECTED STORY RING */

          map.addLayer({
            id: "story-selected-ring",
            type: "circle",
            source: "stories",
            filter: ["==", ["get", "storyId"], ""],
            paint: {
              "circle-radius": 12.5,
              "circle-color": "transparent",
              "circle-stroke-width": 1.8,
              "circle-stroke-color": "#FFF3C4",
              "circle-stroke-opacity": 0.95,
            },
          });

          /* STORY CENTER */

          map.addLayer({
            id: "story-points",
            type: "circle",
            source: "stories",
            filter: individualStories,
            paint: {
              "circle-radius": 5.2,
              "circle-color": EMOTION_COLORS,
              "circle-opacity": 1,
              "circle-stroke-width": 1.9,
              "circle-stroke-color": "#FFF8E7",
            },
          });

          /* STORY SHINE */

          map.addLayer({
            id: "story-points-shine",
            type: "circle",
            source: "stories",
            filter: individualStories,
            paint: {
              "circle-radius": 1.4,
              "circle-color": "#FFFBF0",
              "circle-opacity": 0.95,
            },
          });

          /* STORY TITLE LABELS */

          if (map.getStyle().glyphs) {
            map.addLayer({
              id: "story-points-labels",
              type: "symbol",
              source: "stories",
              filter: individualStories,
              layout: {
                "text-field": ["get", "label"],
                "text-font": ["Open Sans Bold"],
                "text-size": 11.5,
                "text-anchor": "top",
                "text-offset": [0, 1.55],
                "text-max-width": 9,
                "text-line-height": 1.12,
                "text-padding": 4,
              },
              paint: {
                "text-color": "#FFF1CE",
                "text-halo-color": "#0B0B0D",
                "text-halo-width": 2,
              },
            });
          }

          /* INVISIBLE HIT AREA (easier to tap on phones) */

          map.addLayer({
            id: "story-hit",
            type: "circle",
            source: "stories",
            filter: individualStories,
            paint: {
              "circle-radius": 20,
              "circle-color": "#000000",
              "circle-opacity": 0,
            },
          });

          /* CLICK INDIVIDUAL STORY */

          map.on("click", "story-hit", (event) => {
            const feature = event.features?.[0];
            const id = feature?.properties?.storyId;

            if (id != null) {
              onSelectRef.current(String(id));
            }
          });

          /* RIGHT-CLICK A STORY PIN: PRIVATE MESSAGE ITS AUTHOR */

          map.on("contextmenu", "story-hit", (event) => {
            event.preventDefault();
            const feature = event.features?.[0];
            const id = feature?.properties?.storyId;

            if (id != null) {
              onSelectRef.current(String(id));
              onStoryMessageRef.current?.(String(id));
            }
          });

          /* CLICK CLUSTER */

          map.on("click", "story-clusters", (event) => {
            const feature = event.features?.[0];

            if (
              !feature ||
              feature.geometry.type !== "Point"
            ) {
              return;
            }

            const clusterId = Number(
              feature.properties?.cluster_id
            );

            const [lng, lat] = feature.geometry.coordinates;

            const source = map?.getSource(
              "stories"
            ) as GeoJSONSource | undefined;

            if (!source) return;

            source
              .getClusterExpansionZoom(clusterId)
              .then((zoom) => {
                map?.easeTo({
                  center: [lng, lat],
                  zoom: Number(zoom) + 0.3,
                  duration: 700,
                });
              })
              .catch(() => {
                map?.easeTo({
                  center: [lng, lat],
                  zoom: 8,
                  duration: 700,
                });
              });
          });

          /* CLOSE PREVIEW ON EMPTY MAP CLICK */

          map.on("click", (event) => {
            const hits = map?.queryRenderedFeatures(
              event.point,
              {
                layers: [
                  "story-hit",
                  "story-clusters",
                ],
              }
            );

            if (!hits?.length) {
              onSelectRef.current(null);
            }
          });

          /* POINTER STATES */

          map.on("mouseenter", "story-hit", () => {
            if (map) {
              map.getCanvas().style.cursor = "pointer";
            }
          });

          map.on("mouseleave", "story-hit", () => {
            if (map) {
              map.getCanvas().style.cursor = "";
            }
          });

          map.on("mouseenter", "story-clusters", () => {
            if (map) {
              map.getCanvas().style.cursor = "pointer";
            }
          });

          map.on("mouseleave", "story-clusters", () => {
            if (map) {
              map.getCanvas().style.cursor = "";
            }
          });

          /* STAY FOCUSED ON THE PHILIPPINES */

          map.on("moveend", () => {
            if (!cancelled) {
              clampFocusToPhilippines(map!, containerRef.current);
            }
          });

          /* INITIAL PHILIPPINES VIEW */

          revealPhilippines(map, containerRef.current);

          setReady(true);
        });
      } catch (error) {
        console.error(
          "LetItOut map initialization failed:",
          error
        );

        if (!cancelled) {
          setFailed(true);
        }
      }
    }

    initialize();

    return () => {
      cancelled = true;
      mapRef.current = null;
      map?.remove();
      map = null;
    };
  }, []);

  /* SUBTLE LANTERN PULSE ON STORY PINS */

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || prefersReducedMotion()) return;

    let rafId = 0;
    let lastTick = 0;

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      if (now - lastTick < 50) return; // ~20fps for ultra-lightweight breathing
      lastTick = now;

      const wave = (Math.sin(now * 0.0022) + 1) / 2; // 0..1
      if (map.getLayer("story-points-glow")) {
        map.setPaintProperty("story-points-glow", "circle-opacity", 0.2 + wave * 0.16);
      }
      if (map.getLayer("story-cluster-glow")) {
        map.setPaintProperty("story-cluster-glow", "circle-opacity", 0.18 + wave * 0.14);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [ready]);

  /* UPDATE SELECTED STORY */

  useEffect(() => {
    const map = mapRef.current;

    if (
      !map ||
      !ready ||
      !map.getLayer("story-points")
    ) {
      return;
    }

    const radius: ExpressionSpecification = [
      "case",
      [
        "==",
        ["get", "storyId"],
        selectedId ?? "",
      ],
      7.8,
      5.2,
    ];

    map.setPaintProperty(
      "story-points",
      "circle-radius",
      radius
    );

    if (map.getLayer("story-selected-ring")) {
      map.setFilter("story-selected-ring", [
        "==",
        ["get", "storyId"],
        selectedId ?? "",
      ]);
    }
  }, [selectedId, ready]);

  /* FOCUS SELECTED STORY, THEN RETURN TO THE PREVIOUS CAMERA */

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;

    const reduceMotion = prefersReducedMotion();
    const story = selectedId
      ? (stories.find((item) => item.id === selectedId) ?? null)
      : null;
    const coords = story ? storyCoords(story) : null;

    if (!coords) {
      const saved = savedCameraRef.current;
      if (!saved) return;

      savedCameraRef.current = null;
      map.easeTo({
        center: saved.center,
        zoom: saved.zoom,
        duration: reduceMotion ? 0 : 950,
        easing: easeInOutCubic,
        essential: true,
      });
      return;
    }

    if (!savedCameraRef.current) {
      savedCameraRef.current = {
        center: map.getCenter(),
        zoom: map.getZoom(),
      };
    }

    map.easeTo({
      center: coords,
      zoom: Math.max(map.getZoom(), 7.2),
      duration: reduceMotion ? 0 : 1150,
      easing: easeInOutCubic,
      essential: true,
    });
  }, [selectedId, stories, ready]);

  /* DEEP-LINK CAMERA FOCUS (?place= from place pages, ?lat=&lng= after publishing) */

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !focus) return;

    const lat = Number(focus.latitude);
    const lng = Number(focus.longitude);
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < 4 ||
      lat > 22 ||
      lng < 116 ||
      lng > 128
    ) {
      return;
    }

    map.easeTo({
      center: [lng, lat],
      zoom: focus.zoom ?? 9.5,
      duration: prefersReducedMotion() ? 0 : 1050,
      easing: easeInOutCubic,
      essential: true,
    });
  }, [focus, ready]);

  /* MAP CONTROLS */

  const recenter = () => {
    if (!mapRef.current) return;

    fitPhilippines(mapRef.current, containerRef.current, 850);
  };

  useEffect(() => {
    onRecenterReady?.(recenter);
  }, [ready, onRecenterReady]);

  const zoomIn = () => {
    mapRef.current?.zoomIn({ duration: 250 });
  };

  const zoomOut = () => {
    mapRef.current?.zoomOut({ duration: 250 });
  };

  /* MAP ERROR */

  if (failed) {
    return (
      <div className="absolute inset-0 grid place-items-center bg-[radial-gradient(120%_90%_at_50%_100%,rgba(255,198,41,0.18),transparent_60%),linear-gradient(180deg,#0b0b0d,#0e0d0c)] px-6 text-center">
        <div className="max-w-sm">
          <p className="font-display text-2xl text-cream">
            The map could not load on this device.
          </p>

          <p className="mt-2 text-sm text-ash">
            You can still discover stories from across the Philippines in Explore.
          </p>

          <Link
            href="/explore"
            className="mt-5 inline-flex rounded-full bg-gold px-5 py-2.5 text-sm font-bold text-ink"
          >
            Open Explore
          </Link>
        </div>
      </div>
    );
  }

  /* MAP UI */

  return (
    <>
      <div
        ref={containerRef}
        className="absolute inset-0 h-full w-full"
        role="application"
        aria-label="Interactive map of the Philippines showing published LetItOut stories"
      />

      {maplibre && (
        <div className="animate-rise absolute top-1/2 right-3 z-20 flex -translate-y-1/2 flex-col items-center gap-2 sm:right-5">
          <button
            type="button"
            onClick={recenter}
            aria-label="Recenter map"
            title="Recenter on the Philippines"
            className="glass-dark grid size-11 place-items-center rounded-full text-gold transition-all duration-200 hover:scale-105 hover:bg-gold hover:text-ink active:scale-95"
          >
            <Crosshair aria-hidden className="size-5" />
          </button>

          <div className="glass-dark hidden flex-col overflow-hidden rounded-full sm:flex">
            <button
              type="button"
              onClick={zoomIn}
              aria-label="Zoom in"
              className="grid size-11 place-items-center text-cream/85 transition-colors hover:bg-white/[0.06] hover:text-gold active:scale-95"
            >
              <Plus aria-hidden className="size-5" />
            </button>

            <span className="mx-auto h-px w-6 bg-white/10" />

            <button
              type="button"
              onClick={zoomOut}
              aria-label="Zoom out"
              className="grid size-11 place-items-center text-cream/85 transition-colors hover:bg-white/[0.06] hover:text-gold active:scale-95"
            >
              <Minus aria-hidden className="size-5" />
            </button>
          </div>
        </div>
      )}

      {!ready && (
        <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center">
          <div className="glass-dark flex items-center gap-2 rounded-full px-4 py-2 text-xs text-cream/80">
            <span className="size-2 animate-pulse rounded-full bg-gold" />
            Finding stories across the Philippines…
          </div>
        </div>
      )}
    </>
  );
}

/* -----------------------------------------
   STORY PREVIEW PANEL
----------------------------------------- */

interface MapStoryPanelProps {
  story: Story | null;
  onClose: () => void;
  onOpen: (story: Story) => void;
  /** Opens the private message composer for this story's author. */
  onMessage?: (story: Story) => void;
}

export function MapStoryPanel({
  story,
  onClose,
  onOpen,
  onMessage,
}: MapStoryPanelProps) {
  if (!story) return null;

  const place = placeLabel(
    story.city,
    story.province
  );

  return (
    <div className="glass-dark animate-rise pointer-events-auto w-full rounded-2xl p-4 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.9)]">
      <div className="flex items-start justify-between gap-3">
        <EmotionBadge
          emotion={story.emotion}
          customEmotion={story.custom_emotion}
        />

        <button
          type="button"
          onClick={onClose}
          aria-label="Close story preview"
          className="-mt-1 -mr-1 grid size-8 shrink-0 place-items-center rounded-full text-ash transition-colors hover:bg-white/10 hover:text-cream"
        >
          <X aria-hidden className="size-4" />
        </button>
      </div>

      <div className="mt-3 min-w-0">
        {story.title && (
          <h3 className="line-clamp-1 font-display text-lg leading-snug font-medium text-cream">
            {story.title}
          </h3>
        )}

        <p
          className={cn(
            "line-clamp-2 text-cream/90",
            story.title
              ? "mt-1 text-[13px] leading-relaxed text-ash"
              : "font-display text-[17px] leading-snug"
          )}
        >
          {truncate(story.message, 150)}
        </p>
      </div>

      <div className="mt-3.5 text-[11px] text-ash">
        {place ? (
          <span className="truncate">{place} · </span>
        ) : null}

        <TimeAgo
          iso={story.approved_at ?? story.created_at}
          withTime
        />
      </div>

      <div className="mt-3 flex items-center gap-2">
        {story.author_username && onMessage ? (
          <button
            type="button"
            onClick={() => onMessage(story)}
            aria-label={`Message @${story.author_username} privately`}
            title={`Message @${story.author_username} privately`}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-gold/30 bg-gold/[0.08] px-3.5 py-2 text-xs font-semibold text-gold transition-all outline-none hover:border-gold/60 hover:bg-gold/[0.14] focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-95"
          >
            <MessageCircle
              aria-hidden
              className="size-3.5 shrink-0"
              strokeWidth={2.3}
            />
            Message
          </button>
        ) : null}

        <button
          type="button"
          onClick={() => onOpen(story)}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-[#FFD75E] via-[#FFC629] to-[#FFC629] px-4 py-2 text-xs font-bold text-ink shadow-[0_8px_22px_-10px_rgba(255,198,41,0.9)] transition-all outline-none hover:brightness-105 focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-95"
        >
          <BookOpen
            aria-hidden
            className="size-3.5 shrink-0"
            strokeWidth={2.4}
          />
          Read story
        </button>

        <Link
          href={`/story/${story.id}`}
          aria-label="Open story page"
          title="Open full page"
          className="grid size-9 shrink-0 place-items-center rounded-full border border-white/12 bg-white/[0.04] text-cream/85 transition-colors hover:border-gold/45 hover:text-gold"
        >
          <ArrowUpRight aria-hidden className="size-4" />
        </Link>
      </div>
    </div>
  );
}

/* -----------------------------------------
   EMPTY MAP MESSAGE
----------------------------------------- */

interface MapEmptyHintProps {
  show: boolean;
  title?: string;
  description?: string;
  actionHref?: string;
  actionLabel?: string;
}

export function MapEmptyHint({
  show,
  title = "No stories here yet. Maybe yours will be the first.",
  description,
  actionHref,
  actionLabel,
}: MapEmptyHintProps) {
  if (!show) return null;

  return (
    <div className="glass-dark animate-rise absolute top-[38%] left-1/2 z-20 w-[min(86vw,330px)] -translate-x-1/2 -translate-y-1/2 rounded-2xl px-4 py-3.5 text-center md:top-1/2">
      <p className="text-sm leading-relaxed text-cream/90">
        {title}
      </p>

      {description && (
        <p className="mt-1 text-xs leading-relaxed text-ash">
          {description}
        </p>
      )}

      {actionHref && actionLabel && (
        <Link
          href={actionHref}
          className="mt-2.5 inline-flex items-center justify-center rounded-full border border-gold/40 bg-gold/10 px-4 py-1.5 text-xs font-semibold text-gold transition-colors hover:bg-gold/15"
        >
          {actionLabel}
        </Link>
      )}
    </div>
  );
}
