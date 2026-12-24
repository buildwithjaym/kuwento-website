"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type {
  GeoJSONSource,
  Map as MapLibreMap,
  Marker as MapLibreMarker,
  StyleSpecification,
} from "maplibre-gl";
import { ArrowUpRight, BookOpen, Crosshair, Minus, Plus, X } from "lucide-react";
import Link from "next/link";
import { EmotionBadge } from "@/components/story/emotion-badge";
import { TimeAgo } from "@/components/story/time-ago";
import { PH_BOUNDS, PH_CENTER, placeLabel } from "@/lib/locations";
import { truncate } from "@/lib/format";
import type { Story } from "@/lib/types";
import { cn } from "@/lib/utils";

const CARTO_STYLE_URL =
  "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json";

const RASTER_FALLBACK: StyleSpecification = {
  version: 8,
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
      paint: { "background-color": "#0b0b0d" },
    },
    {
      id: "carto-dark",
      type: "raster",
      source: "carto-dark",
      paint: { "raster-saturation": 0.25, "raster-brightness-max": 0.92 },
    },
  ],
};

/** Recolors the Carto dark style into KWENTO's midnight + gold palette. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function tuneStyle(style: any) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const layers: any[] = Array.isArray(style?.layers) ? style.layers : [];
  for (const layer of layers) {
    const id: string = layer.id ?? "";
    if (!layer.paint) layer.paint = {};

    if (id === "background") layer.paint["background-color"] = "#0b0b0d";
    else if (id === "water") layer.paint["fill-color"] = "#08080b";
    else if (id === "water_shadow") layer.paint["fill-color"] = "#050507";
    else if (id.startsWith("landcover") || id.startsWith("park_"))
      layer.paint["fill-opacity"] = 0.25;
    else if (id === "landuse_residential")
      layer.paint["fill-color"] = "#121214";
    else if (id.startsWith("landuse")) layer.paint["fill-color"] = "#121214";
    else if (id === "boundary_country_outline") {
      layer.paint["line-color"] = "#c9971c";
      layer.paint["line-opacity"] = 0.7;
      layer.paint["line-width"] = 1.4;
    } else if (id === "boundary_country_inner") {
      layer.paint["line-color"] = "#ffc629";
      layer.paint["line-opacity"] = 0.28;
    } else if (id.startsWith("boundary_")) {
      layer.paint["line-color"] = "#2b2b31";
      layer.paint["line-opacity"] = 0.5;
    } else if (
      id.startsWith("road_") ||
      id.startsWith("tunnel_") ||
      id.startsWith("bridge_") ||
      id.startsWith("rail")
    ) {
      if ("line-color" in layer.paint) layer.paint["line-color"] = "#2a2a30";
    } else if (id.startsWith("building")) {
      layer.paint["fill-color"] = "#151518";
      layer.paint["fill-opacity"] = 0.6;
    } else if (layer.type === "symbol") {
      layer.paint["text-color"] =
        id.startsWith("place_country") ? "#b9b9c2" : "#8a8a94";
      layer.paint["text-halo-color"] = "#0b0b0d";
      layer.paint["text-halo-width"] = 1.2;
    }
  }
  return style as StyleSpecification;
}

async function loadMapStyle(): Promise<StyleSpecification> {
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 9000);
    const res = await fetch(CARTO_STYLE_URL, { signal: controller.signal });
    window.clearTimeout(timer);
    if (!res.ok) return RASTER_FALLBACK;
    return tuneStyle(await res.json());
  } catch {
    return RASTER_FALLBACK;
  }
}

interface PhilippinesMapProps {
  stories: Story[];
  emotion: string;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onRecenterReady?: (fn: () => void) => void;
}

export function PhilippinesMap({
  stories,
  emotion,
  selectedId,
  onSelect,
  onRecenterReady,
}: PhilippinesMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markersRef = useRef<globalThis.Map<string, MapLibreMarker>>(new globalThis.Map());
  const refreshRef = useRef<(() => void) | null>(null);
  const [maplibre, setMaplibre] = useState<typeof import("maplibre-gl") | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  const onSelectRef = useRef(onSelect);
  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  const selectedIdRef = useRef(selectedId);
  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);

  const storyIndex = useMemo(() => {
    const map = new globalThis.Map<string, Story>();
    for (const s of stories) if (s.latitude != null && s.longitude != null) map.set(s.id, s);
    return map;
  }, [stories]);
  const storyIndexRef = useRef(storyIndex);
  useEffect(() => {
    storyIndexRef.current = storyIndex;
  }, [storyIndex]);

  const featureCollection = useMemo(() => {
    const features = stories
      .filter(
        (s) =>
          s.latitude != null &&
          s.longitude != null &&
          (emotion === "all" || s.emotion === emotion),
      )
      .map((s) => ({
        type: "Feature" as const,
        properties: { storyId: s.id },
        geometry: {
          type: "Point" as const,
          coordinates: [s.longitude as number, s.latitude as number],
        },
      }));
    return { type: "FeatureCollection" as const, features };
  }, [stories, emotion]);

  // 1) Initialize MapLibre once.
  useEffect(() => {
    let cancelled = false;
    let map: MapLibreMap | null = null;
    const markers = markersRef.current;

    async function init() {
      if (!containerRef.current) return;
      try {
        const mod = await import("maplibre-gl");
        const maplibregl = ((mod as unknown as { default?: typeof mod }).default ??
          mod) as typeof mod;
        if (cancelled || !containerRef.current) return;
        // Serve the worker from our own static copy. Bundlers rewrite
        // `import.meta.url`, which otherwise breaks MapLibre's default worker
        // URL ("Worker failed to load. Check that the worker URL is correct.").
        if (typeof maplibregl.setWorkerUrl === "function") {
          maplibregl.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
        }
        setMaplibre(maplibregl);

        const style = await loadMapStyle();
        if (cancelled || !containerRef.current) return;

        map = new maplibregl.Map({
          container: containerRef.current,
          style,
          center: PH_CENTER,
          zoom: 4.55,
          minZoom: 3.7,
          maxZoom: 14,
          maxBounds: [
            [114.5, 2.5],
            [129.5, 23],
          ],
          attributionControl: { compact: true },
        });
        mapRef.current = map;

        const refreshMarkers = () => {
          if (!map || !map.getSource("stories")) return;
          const features = map.querySourceFeatures("stories");
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const wanted = new globalThis.Map<string, any>();

          for (const f of features) {
            if (f.geometry.type !== "Point") continue;
            const [lng, lat] = f.geometry.coordinates as [number, number];
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const props = (f.properties ?? {}) as any;
            if (props.cluster) {
              const key = `cluster-${props.cluster_id}`;
              if (!wanted.has(key)) {
                wanted.set(key, {
                  lng,
                  lat,
                  type: "cluster",
                  count: Number(props.point_count ?? 0),
                  clusterId: props.cluster_id,
                });
              }
            } else if (props.storyId) {
              const key = `story-${props.storyId}`;
              if (!wanted.has(key)) {
                wanted.set(key, {
                  lng,
                  lat,
                  type: "story",
                  storyId: String(props.storyId),
                });
              }
            }
          }

          for (const [key, marker] of markersRef.current) {
            if (!wanted.has(key)) {
              marker.remove();
              markersRef.current.delete(key);
            }
          }

          for (const [key, item] of wanted) {
            const existing = markersRef.current.get(key);
            if (existing) {
              existing.setLngLat([item.lng, item.lat]);
              continue;
            }

            const el = document.createElement("button");
            el.type = "button";

            if (item.type === "cluster") {
              el.className = "kw-cluster";
              el.textContent = String(item.count);
              el.setAttribute(
                "aria-label",
                `${item.count} stories here — zoom in`,
              );
              el.addEventListener("click", (event) => {
                event.stopPropagation();
                const source = map?.getSource("stories") as GeoJSONSource | undefined;
                if (!source) return;
                Promise.resolve(source.getClusterExpansionZoom(item.clusterId))
                  .then((zoom) => {
                    map?.easeTo({
                      center: [item.lng, item.lat],
                      zoom: Math.max(Number(zoom) + 0.25, 6),
                      duration: 650,
                    });
                  })
                  .catch(() => {
                    map?.easeTo({ center: [item.lng, item.lat], zoom: 8, duration: 650 });
                  });
              });
            } else {
              const story = storyIndexRef.current.get(item.storyId);
              if (!story) continue;
              el.className = "kw-marker";
              el.dataset.selected = selectedIdRef.current === item.storyId ? "true" : "false";
              el.setAttribute(
                "aria-label",
                `Open story: ${story.title ?? truncate(story.message, 40)}`,
              );
              el.addEventListener("click", (event) => {
                event.stopPropagation();
                onSelectRef.current(item.storyId);
              });
            }

            const marker = new maplibregl.Marker({ element: el })
              .setLngLat([item.lng, item.lat])
              .addTo(map as MapLibreMap);
            markersRef.current.set(key, marker);
          }
        };

        refreshRef.current = refreshMarkers;

        map.on("load", () => {
          if (!map) return;
          map.addSource("stories", {
            type: "geojson",
            data: { type: "FeatureCollection", features: [] },
            cluster: true,
            clusterMaxZoom: 11,
            clusterRadius: 46,
          });
          setReady(true);
        });

        map.on("click", () => onSelectRef.current(null));
        map.on("moveend", refreshMarkers);
        map.on("idle", refreshMarkers);
        map.on("sourcedata", (e) => {
          if (e.sourceId === "stories" && map?.isSourceLoaded("stories")) {
            refreshMarkers();
          }
        });
        map.on("error", () => {
          // Tile errors are non-fatal; keep the map background & markers.
        });
      } catch {
        if (!cancelled) setFailed(true);
      }
    }

    init();

    return () => {
      cancelled = true;
      refreshRef.current = null;
      for (const marker of markers.values()) marker.remove();
      markers.clear();
      mapRef.current = null;
      map?.remove();
      map = null;
    };
  }, []);

  // 2) Push filtered stories into the clustered source.
  useEffect(() => {
    if (!ready) return;
    const map = mapRef.current;
    const source = map?.getSource("stories") as GeoJSONSource | undefined;
    if (!source) return;

    // Clear stale markers before swapping the dataset.
    for (const marker of markersRef.current.values()) marker.remove();
    markersRef.current.clear();

    source.setData(featureCollection);
    const timer = window.setTimeout(() => refreshRef.current?.(), 120);
    return () => window.clearTimeout(timer);
  }, [ready, featureCollection]);

  // 3) Reflect selection on markers.
  useEffect(() => {
    for (const [key, marker] of markersRef.current) {
      if (!key.startsWith("story-")) continue;
      const el = marker.getElement();
      el.dataset.selected = key === `story-${selectedId}` ? "true" : "false";
    }
  }, [selectedId]);

  const recenter = () => {
    mapRef.current?.fitBounds(PH_BOUNDS, {
      padding: { top: 90, bottom: 150, left: 40, right: 40 },
      duration: 900,
    });
  };

  useEffect(() => {
    onRecenterReady?.(recenter);
  }, [ready, onRecenterReady]);

  const zoomIn = () => mapRef.current?.zoomIn({ duration: 250 });
  const zoomOut = () => mapRef.current?.zoomOut({ duration: 250 });

  if (failed) {
    return (
      <div className="absolute inset-0 grid place-items-center bg-[radial-gradient(120%_90%_at_50%_100%,rgba(255,198,41,0.18),transparent_60%),linear-gradient(180deg,#0b0b0d,#0e0d0c)] px-6 text-center">
        <div className="max-w-sm">
          <p className="font-display text-2xl text-cream">
            The map couldn&apos;t load on this device.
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

  return (
    <>
      <div
        ref={containerRef}
        className="absolute inset-0 h-full w-full"
        role="application"
        aria-label="Interactive map of the Philippines showing published KWENTO stories"
      />

      {/* Right-side map controls */}
      {maplibre ? (
        <div className="absolute top-1/2 right-3 z-20 flex -translate-y-1/2 flex-col items-center gap-2 sm:right-5">
          <button
            type="button"
            onClick={recenter}
            aria-label="Recenter map on the Philippines"
            title="Recenter on the Philippines"
            className="glass-dark grid size-11 place-items-center rounded-full text-gold transition-all outline-none hover:bg-gold hover:text-ink focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-95"
          >
            <Crosshair aria-hidden className="size-5" />
          </button>
          <div className="glass-dark hidden flex-col overflow-hidden rounded-full sm:flex">
            <button
              type="button"
              onClick={zoomIn}
              aria-label="Zoom in"
              className="grid size-11 place-items-center text-cream/85 transition-colors outline-none hover:bg-white/[0.06] hover:text-gold focus-visible:bg-white/10"
            >
              <Plus aria-hidden className="size-5" />
            </button>
            <span className="mx-auto h-px w-6 bg-white/10" />
            <button
              type="button"
              onClick={zoomOut}
              aria-label="Zoom out"
              className="grid size-11 place-items-center text-cream/85 transition-colors outline-none hover:bg-white/[0.06] hover:text-gold focus-visible:bg-white/10"
            >
              <Minus aria-hidden className="size-5" />
            </button>
          </div>
        </div>
      ) : null}

      {/* Loading shimmer */}
      {!ready && !failed ? (
        <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center">
          <div className="glass-dark flex items-center gap-2 rounded-full px-4 py-2 text-xs text-cream/80">
            <span className="size-2 animate-pulse rounded-full bg-gold" />
            Finding stories across the Philippines…
          </div>
        </div>
      ) : null}
    </>
  );
}

interface MapStoryPanelProps {
  story: Story | null;
  onClose: () => void;
  onOpen: (story: Story) => void;
}

export function MapStoryPanel({ story, onClose, onOpen }: MapStoryPanelProps) {
  if (!story) return null;
  const place = placeLabel(story.city, story.province);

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
        {story.title ? (
          <h3 className="line-clamp-1 font-display text-lg leading-snug font-medium text-cream">
            {story.title}
          </h3>
        ) : null}
        <p
          className={cn(
            "line-clamp-2 text-cream/90",
            story.title
              ? "mt-1 text-[13px] leading-relaxed text-ash"
              : "font-display text-[17px] leading-snug",
          )}
        >
          {truncate(story.message, 150)}
        </p>
      </div>

      <div className="mt-3.5 flex items-center justify-between gap-3">
        <div className="min-w-0 text-[11px] text-ash">
          {place ? <span className="truncate">{place} · </span> : null}
          <TimeAgo iso={story.approved_at ?? story.created_at} withTime />
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => onOpen(story)}
            className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#FFD75E] via-[#FFC629] to-[#FFC629] px-4 py-2 text-xs font-bold text-ink shadow-[0_8px_22px_-10px_rgba(255,198,41,0.9)] transition-all outline-none hover:brightness-105 focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-95"
          >
            <BookOpen aria-hidden className="size-3.5" strokeWidth={2.4} />
            Read story
          </button>
          <Link
            href={`/story/${story.id}`}
            aria-label="Open story page"
            title="Open full page"
            className="grid size-9 place-items-center rounded-full border border-white/12 bg-white/[0.04] text-cream/85 transition-colors outline-none hover:border-gold/45 hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-95"
          >
            <ArrowUpRight aria-hidden className="size-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}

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
      <p className="text-sm leading-relaxed text-cream/90">{title}</p>
      {description ? (
        <p className="mt-1 text-xs leading-relaxed text-ash">{description}</p>
      ) : null}
      {actionHref && actionLabel ? (
        <Link
          href={actionHref}
          className="mt-2.5 inline-flex items-center justify-center rounded-full border border-gold/40 bg-gold/10 px-4 py-1.5 text-xs font-semibold text-gold transition-colors outline-none hover:bg-gold/15 focus-visible:ring-2 focus-visible:ring-gold/70"
        >
          {actionLabel}
        </Link>
      ) : null}
    </div>
  );
}
