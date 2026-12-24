"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, MapPin, Search, X } from "lucide-react";
import {
  PH_PLACES,
  REGION_ORDER,
  findPlace,
  searchPlaces,
  type PhPlace,
  type PhRegion,
} from "@/lib/locations";
import { cn } from "@/lib/utils";

/** Familiar starting points, including Basilan's Isabela City and Lamitan. */
const QUICK_PICKS: PhPlace[] = [
  ["Manila", "Metro Manila"],
  ["Quezon City", "Metro Manila"],
  ["Cebu City", "Cebu"],
  ["Davao City", "Davao del Sur"],
  ["Baguio City", "Benguet"],
  ["Iloilo City", "Iloilo"],
  ["Zamboanga City", "Zamboanga del Sur"],
  ["Isabela City", "Basilan"],
  ["Lamitan", "Basilan"],
  ["Cagayan de Oro", "Misamis Oriental"],
]
  .map(([city, province]) => findPlace(city, province))
  .filter((place): place is PhPlace => place !== null);

const PLACE_COUNT = PH_PLACES.length.toLocaleString("en-US");

interface PlacePickerProps {
  value: PhPlace | null;
  onChange: (place: PhPlace | null) => void;
}

/**
 * Searchable picker for every city and municipality in the Philippines.
 * Instead of scrolling a tiny hard-coded list, storytellers can type a place,
 * jump to a region, or tap a quick pick.
 */
export function PlacePicker({ value, onChange }: PlacePickerProps) {
  const [editing, setEditing] = useState(false);
  const [query, setQuery] = useState("");
  const [region, setRegion] = useState<PhRegion | null>(null);
  const [activeIndex, setActiveIndex] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const trimmedQuery = query.trim();

  const results = useMemo(() => {
    if (region) return PH_PLACES.filter((place) => place.region === region);
    if (trimmedQuery) return searchPlaces(trimmedQuery, 120);
    return [];
  }, [region, trimmedQuery]);

  const showingList = Boolean(region) || trimmedQuery.length > 0;
  const showPicker = !value || editing;

  useEffect(() => {
    if (!showPicker) return;
    if (activeIndex < 0) return;
    document
      .getElementById(`${listId}-opt-${activeIndex}`)
      ?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, listId, showPicker]);

  useEffect(() => {
    if (showPicker) inputRef.current?.focus({ preventScroll: true });
  }, [showPicker]);

  function select(place: PhPlace) {
    onChange(place);
    setEditing(false);
    setQuery("");
    setRegion(null);
    setActiveIndex(-1);
  }

  function handleQueryChange(next: string) {
    setRegion(null);
    setQuery(next);
    setActiveIndex(next.trim() ? 0 : -1);
  }

  function browseRegion(next: PhRegion) {
    setQuery("");
    setRegion(next);
    setActiveIndex(0);
    inputRef.current?.focus({ preventScroll: true });
  }

  function clearFilters() {
    setRegion(null);
    setQuery("");
    setActiveIndex(-1);
    inputRef.current?.focus({ preventScroll: true });
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (results.length === 0) return;
      setActiveIndex((current) => (current + 1) % results.length);
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (results.length === 0) return;
      setActiveIndex((current) => (current <= 0 ? results.length - 1 : current - 1));
      return;
    }
    if (event.key === "Enter") {
      // Never let Enter inside the search box submit the whole kwento form.
      event.preventDefault();
      const picked = results[activeIndex >= 0 ? activeIndex : 0];
      if (picked) select(picked);
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      if (query || region) clearFilters();
      else if (value) setEditing(false);
    }
  }

  if (!showPicker && value) {
    return (
      <div className="animate-rise flex items-center justify-between gap-3 rounded-2xl border border-gold/35 bg-gold/[0.07] p-3.5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-gold/30 bg-gold/10 text-gold">
            <MapPin aria-hidden className="size-[18px]" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-cream">{value.city}</p>
            <p className="mt-0.5 truncate text-[11px] text-ash">
              {value.province} · {value.region}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="shrink-0 rounded-full border border-white/15 bg-white/[0.04] px-3.5 py-1.5 text-[11px] font-semibold text-cream transition-colors outline-none hover:border-gold/45 hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70"
        >
          Change
        </button>
      </div>
    );
  }

  return (
    <div className="animate-rise mt-3">
      <div className="relative">
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-gold/80"
        />
        <label htmlFor={`${listId}-search`} className="sr-only">
          Search city or municipality
        </label>
        <input
          ref={inputRef}
          id={`${listId}-search`}
          type="text"
          role="combobox"
          aria-expanded={showingList}
          aria-controls={`${listId}-list`}
          aria-autocomplete="list"
          aria-activedescendant={
            activeIndex >= 0 && results[activeIndex]
              ? `${listId}-opt-${activeIndex}`
              : undefined
          }
          value={query}
          onChange={(event) => handleQueryChange(event.target.value)}
          onKeyDown={handleKeyDown}
          autoComplete="off"
          spellCheck={false}
          placeholder={`Search ${PLACE_COUNT} cities & municipalities…`}
          className="h-12 w-full rounded-2xl border border-white/10 bg-[#161619] pr-11 pl-11 text-[15px] text-cream placeholder:text-ash/55 outline-none transition-colors focus:border-gold/60 focus:ring-2 focus:ring-gold/25"
        />
        {query || region ? (
          <button
            type="button"
            onClick={clearFilters}
            aria-label="Clear place filter"
            className="absolute top-1/2 right-2.5 grid size-8 -translate-y-1/2 place-items-center rounded-full text-ash transition-colors outline-none hover:bg-white/5 hover:text-cream focus-visible:ring-2 focus-visible:ring-gold/70"
          >
            <X aria-hidden className="size-4" />
          </button>
        ) : null}
      </div>

      {showingList ? (
        results.length > 0 ? (
          <>
            <p className="mt-2.5 flex items-center justify-between gap-2 px-1 text-[11px] text-ash">
              <span>
                {region
                  ? `${results.length} ${results.length === 1 ? "place" : "places"} in ${region}`
                  : results.length >= 120
                    ? `Showing the first 120 matches for “${trimmedQuery}”`
                    : `${results.length} ${results.length === 1 ? "match" : "matches"}`}
              </span>
              {region ? (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="rounded-full px-2 py-0.5 font-semibold text-gold/90 transition-colors outline-none hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70"
                >
                  Clear region
                </button>
              ) : (
                <span className="hidden sm:inline">Use ↑ ↓ and Enter</span>
              )}
            </p>
            <ul
              id={`${listId}-list`}
              role="listbox"
              aria-label="Matching places"
              className="no-scrollbar mt-1.5 max-h-[280px] overflow-y-auto rounded-2xl border border-white/[0.08] bg-[#141416] p-1.5"
            >
              {results.map((place, index) => {
                const active = index === activeIndex;
                const key = `${place.province}|${place.city}|${place.lat}`;
                return (
                  <li key={key} role="none">
                    <button
                      id={`${listId}-opt-${index}`}
                      type="button"
                      role="option"
                      aria-selected={active}
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => select(place)}
                      className={cn(
                        "flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left transition-colors outline-none",
                        active
                          ? "bg-gold/[0.12] text-cream"
                          : "text-cream/85 hover:bg-white/[0.04]",
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <MapPin
                          aria-hidden
                          className={cn(
                            "size-4 shrink-0",
                            active ? "text-gold" : "text-ash/60",
                          )}
                        />
                        <span className="min-w-0">
                          <span
                            className={cn(
                              "block truncate text-sm font-semibold",
                              active && "text-gold",
                            )}
                          >
                            {place.city}
                          </span>
                          <span className="mt-0.5 block truncate text-[11px] text-ash">
                            {place.province} · {place.region}
                          </span>
                        </span>
                      </span>
                      {active ? (
                        <Check
                          aria-hidden
                          className="size-4 shrink-0 text-gold"
                          strokeWidth={2.6}
                        />
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        ) : (
          <div className="mt-2 rounded-2xl border border-white/[0.08] bg-[#141414] px-4 py-4 text-center">
            <p className="text-sm font-semibold text-cream">
              No place matches “{trimmedQuery}”.
            </p>
            <p className="mt-1 text-xs leading-relaxed text-ash">
              Try a nearby town, a province, or a region like “Basilan” or “BARMM”.
            </p>
          </div>
        )
      ) : (
        <>
          <div className="mt-3.5">
            <p className="px-1 text-[10px] font-semibold tracking-[0.16em] text-ash/80 uppercase">
              Quick picks
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {QUICK_PICKS.map((place) => (
                <button
                  key={`${place.province}|${place.city}`}
                  type="button"
                  onClick={() => select(place)}
                  className="rounded-full border border-white/10 bg-white/[0.035] px-3 py-1.5 text-xs font-medium text-cream/85 transition-all outline-none hover:border-gold/45 hover:bg-gold/[0.08] hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-95"
                >
                  {place.city}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-3.5">
            <p className="px-1 text-[10px] font-semibold tracking-[0.16em] text-ash/80 uppercase">
              Browse by region
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {REGION_ORDER.map((region) => (
                <button
                  key={region}
                  type="button"
                  onClick={() => browseRegion(region)}
                  className="rounded-full border border-white/[0.07] bg-[#161619] px-3 py-1.5 text-[11px] font-medium text-ash transition-all outline-none hover:border-gold/35 hover:text-cream focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-95"
                >
                  {region}
                </button>
              ))}
            </div>
          </div>

          <p className="mt-3 px-1 text-[11px] leading-relaxed text-ash/75">
            Every city and municipality is here — all {PLACE_COUNT} of them, from
            Manila to Isabela City and Lamitan in Basilan. Search by town, province,
            or region.
          </p>
        </>
      )}
    </div>
  );
}
