"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, MapPin, Search, X } from "lucide-react";
import {
  BARANGAY_TOTAL,
  listBarangays,
  loadBarangayData,
  searchBarangays,
} from "@/lib/barangays";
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
const BARANGAY_COUNT = BARANGAY_TOTAL.toLocaleString("en-US");

/** A chosen city/municipality plus an optional barangay inside it. */
export interface PickedPlace extends PhPlace {
  barangay?: string | null;
}

interface PlacePickerProps {
  value: PickedPlace | null;
  onChange: (place: PickedPlace | null) => void;
}

interface PickerOption {
  key: string;
  place: PhPlace;
  barangay?: string;
}

function fold(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['\u2019`.]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function barangayLabel(name: string) {
  return /^(barangay|brgy\.?)\b/i.test(name) ? name : `Brgy. ${name}`;
}

const BARANGAY_PREVIEW = 60;

/**
 * Searchable picker for all 1,644 cities and municipalities and all 42,046
 * barangays. Barangay data is fetched on demand (never on the home map) and
 * each pin still lands on the city/municipality center so home addresses stay
 * private.
 */
export function PlacePicker({ value, onChange }: PlacePickerProps) {
  const [editing, setEditing] = useState(false);
  const [query, setQuery] = useState("");
  const [region, setRegion] = useState<PhRegion | null>(null);
  const [province, setProvince] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [rawBarangays, setRawBarangays] = useState<string[] | null>(null);
  const [barangayOpen, setBarangayOpen] = useState(false);
  const [barangayQuery, setBarangayQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const trimmedQuery = query.trim();

  const showPicker = !value || editing;

  /* Load the barangay list only when the place picker is actually shown. */
  useEffect(() => {
    let alive = true;

    loadBarangayData()
      .then((data) => {
        if (alive) setRawBarangays(data);
      })
      .catch(() => {
        if (alive) setRawBarangays([]);
      });

    return () => {
      alive = false;
    };
  }, []);

  const cityMatches = useMemo(
    () => (region || !trimmedQuery ? [] : searchPlaces(trimmedQuery, 40)),
    [region, trimmedQuery]
  );

  const barangayMatches = useMemo(
    () =>
      region || !trimmedQuery || !rawBarangays
        ? []
        : searchBarangays(rawBarangays, trimmedQuery, 24),
    [region, trimmedQuery, rawBarangays]
  );

  const provincesInRegion = useMemo(() => {
    if (!region) return [];
    const seen = new Set<string>();
    for (const place of PH_PLACES) {
      if (place.region === region) seen.add(place.province);
    }
    return [...seen].sort((a, b) => a.localeCompare(b));
  }, [region]);

  const browsePlaces = useMemo(() => {
    if (!region || trimmedQuery) return [];
    return PH_PLACES.filter(
      (place) =>
        place.region === region && (!province || place.province === province)
    );
  }, [region, province, trimmedQuery]);

  const options = useMemo<PickerOption[]>(() => {
    if (region) {
      return browsePlaces.map((place) => ({
        key: `place|${place.province}|${place.city}|${place.lat}`,
        place,
      }));
    }
    if (!trimmedQuery) return [];

    const placeOptions = cityMatches.map<PickerOption>((place) => ({
      key: `place|${place.province}|${place.city}|${place.lat}`,
      place,
    }));
    const barangayOptions = barangayMatches.map<PickerOption>((match) => ({
      key: `brgy|${match.place.province}|${match.place.city}|${match.barangay}`,
      place: match.place,
      barangay: match.barangay,
    }));

    return [...placeOptions, ...barangayOptions];
  }, [region, browsePlaces, trimmedQuery, cityMatches, barangayMatches]);

  const showingList = Boolean(region) || trimmedQuery.length > 0;

  /* Barangays inside the currently selected city (for the optional step). */
  const cityBarangays = useMemo(() => {
    if (!rawBarangays || !value) return [];
    return listBarangays(rawBarangays, value);
  }, [rawBarangays, value]);

  const filteredBarangays = useMemo(() => {
    const q = barangayQuery.trim();
    if (!q) return cityBarangays.slice(0, BARANGAY_PREVIEW);
    const tokens = fold(q).split(" ").filter(Boolean);
    if (tokens.length === 0) return cityBarangays.slice(0, BARANGAY_PREVIEW);

    return cityBarangays
      .filter((name) => {
        const key = fold(
          name
            .replace(/\(pob\.?\)/gi, " poblacion ")
            .replace(/\bsto\.?\b/gi, "santo")
            .replace(/\bsta\.?\b/gi, "santa")
        );
        return tokens.every((token) => key.includes(token));
      })
      .slice(0, BARANGAY_PREVIEW);
  }, [barangayQuery, cityBarangays]);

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

  function resetSearch() {
    setQuery("");
    setRegion(null);
    setProvince(null);
    setActiveIndex(-1);
  }

  function selectCity(place: PhPlace) {
    onChange({ ...place, barangay: null });
    setEditing(false);
    setBarangayOpen(false);
    setBarangayQuery("");
    resetSearch();
  }

  function selectBarangay(place: PhPlace, barangay: string) {
    onChange({ ...place, barangay });
    setEditing(false);
    setBarangayOpen(false);
    setBarangayQuery("");
    resetSearch();
  }

  function handleQueryChange(next: string) {
    setRegion(null);
    setProvince(null);
    setQuery(next);
    setActiveIndex(next.trim() ? 0 : -1);
  }

  function browseRegion(next: PhRegion) {
    setQuery("");
    setRegion(next);
    setProvince(null);
    setActiveIndex(0);
    inputRef.current?.focus({ preventScroll: true });
  }

  function browseProvince(next: string | null) {
    setProvince(next);
    setActiveIndex(0);
  }

  function clearFilters() {
    resetSearch();
    inputRef.current?.focus({ preventScroll: true });
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (options.length === 0) return;
      setActiveIndex((current) => (current + 1) % options.length);
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (options.length === 0) return;
      setActiveIndex((current) =>
        current <= 0 ? options.length - 1 : current - 1
      );
      return;
    }
    if (event.key === "Enter") {
      // Never let Enter inside the search box submit the whole kwento form.
      event.preventDefault();
      const picked = options[activeIndex >= 0 ? activeIndex : 0];
      if (!picked) return;
      if (picked.barangay) selectBarangay(picked.place, picked.barangay);
      else selectCity(picked.place);
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      if (query || region) clearFilters();
      else if (value) setEditing(false);
    }
  }

  function handleBarangayKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      if (!value) return;
      const first = filteredBarangays[0];
      if (first) selectBarangay(value, first);
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      setBarangayOpen(false);
      setBarangayQuery("");
    }
  }

  if (!showPicker && value) {
    return (
      <div className="animate-rise mt-3 space-y-2">
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-gold/35 bg-gold/[0.07] p-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-gold/30 bg-gold/10 text-gold">
              <MapPin aria-hidden className="size-[18px]" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-cream">
                {value.barangay ? barangayLabel(value.barangay) : value.city}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-ash">
                {value.barangay
                  ? `${value.city} · ${value.province}`
                  : `${value.province} · ${value.region}`}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {value.barangay ? (
              <button
                type="button"
                onClick={() => {
                  onChange({ ...value, barangay: null });
                  setBarangayOpen(false);
                  setBarangayQuery("");
                }}
                aria-label="Remove barangay"
                title="Remove barangay"
                className="grid size-8 place-items-center rounded-full border border-white/12 bg-white/[0.04] text-ash transition-colors outline-none hover:border-gold/45 hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70"
              >
                <X aria-hidden className="size-3.5" />
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => {
                setEditing(true);
                setBarangayOpen(false);
                setBarangayQuery("");
              }}
              className="shrink-0 rounded-full border border-white/15 bg-white/[0.04] px-3.5 py-1.5 text-[11px] font-semibold text-cream transition-colors outline-none hover:border-gold/45 hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70"
            >
              Change
            </button>
          </div>
        </div>

        {barangayOpen ? (
          <div className="animate-rise rounded-2xl border border-white/[0.08] bg-[#141416] p-2.5">
            <div className="flex items-center justify-between gap-2 px-1">
              <p className="text-[11px] font-semibold text-cream/85">
                {value.barangay
                  ? `Change barangay in ${value.city}`
                  : `Add a barangay in ${value.city}`}{" "}
                <span className="font-normal text-ash">(optional)</span>
              </p>
              <button
                type="button"
                onClick={() => {
                  setBarangayOpen(false);
                  setBarangayQuery("");
                }}
                className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold text-gold/90 transition-colors outline-none hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70"
              >
                Close
              </button>
            </div>

            <div className="relative mt-2">
              <Search
                aria-hidden
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-gold/80"
              />
              <label htmlFor={`${listId}-barangay`} className="sr-only">
                Search barangays in {value.city}
              </label>
              <input
                id={`${listId}-barangay`}
                type="text"
                value={barangayQuery}
                onChange={(event) => setBarangayQuery(event.target.value)}
                onKeyDown={handleBarangayKeyDown}
                autoComplete="off"
                spellCheck={false}
                placeholder={
                  rawBarangays
                    ? `Search ${cityBarangays.length} barangays in ${value.city}…`
                    : "Loading barangays…"
                }
                className="h-11 w-full rounded-xl border border-white/10 bg-[#161619] pr-3 pl-10 text-sm text-cream placeholder:text-ash/55 outline-none transition-colors focus:border-gold/60 focus:ring-2 focus:ring-gold/25"
              />
            </div>

            {rawBarangays === null ? (
              <p className="mt-2 px-1 text-[11px] text-ash">
                Loading barangays…
              </p>
            ) : filteredBarangays.length > 0 ? (
              <ul className="no-scrollbar mt-2 max-h-[190px] overflow-y-auto rounded-xl border border-white/[0.06] bg-[#101012] p-1">
                {filteredBarangays.map((name) => (
                  <li key={name}>
                    <button
                      type="button"
                      onClick={() => selectBarangay(value, name)}
                      className={cn(
                        "flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-gold/70",
                        value.barangay === name
                          ? "bg-gold/[0.12] font-semibold text-gold"
                          : "text-cream/85 hover:bg-white/[0.05] hover:text-cream"
                      )}
                    >
                      <MapPin
                        aria-hidden
                        className="size-3.5 shrink-0 opacity-70"
                      />
                      <span className="truncate">{barangayLabel(name)}</span>
                      {value.barangay === name ? (
                        <Check
                          aria-hidden
                          className="ml-auto size-4 shrink-0"
                          strokeWidth={2.6}
                        />
                      ) : null}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 px-1 text-[11px] leading-relaxed text-ash">
                No barangay matches “{barangayQuery.trim()}”. Try a shorter
                name, or keep the pin at the {value.city} center.
              </p>
            )}

            {rawBarangays &&
            !barangayQuery.trim() &&
            cityBarangays.length > filteredBarangays.length ? (
              <p className="mt-1 px-1 text-[10px] text-ash/70">
                Showing the first {filteredBarangays.length} of{" "}
                {cityBarangays.length} — type to search them all.
              </p>
            ) : null}

            <button
              type="button"
              onClick={() => {
                onChange({ ...value, barangay: null });
                setBarangayOpen(false);
                setBarangayQuery("");
              }}
              className="mt-2 w-full rounded-xl border border-dashed border-white/12 px-3 py-2 text-[11px] font-semibold text-ash transition-colors outline-none hover:border-gold/40 hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70"
            >
              Skip — use the {value.city} center
            </button>
          </div>
        ) : value.barangay ? (
          <button
            type="button"
            onClick={() => setBarangayOpen(true)}
            className="flex w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed border-white/12 px-3 py-2 text-[11px] font-semibold text-ash transition-colors outline-none hover:border-gold/40 hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70"
          >
            <MapPin aria-hidden className="size-3.5" />
            Change barangay in {value.city}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setBarangayOpen(true)}
            className="flex w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed border-white/12 px-3 py-2 text-[11px] font-semibold text-ash transition-colors outline-none hover:border-gold/40 hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70"
          >
            <MapPin aria-hidden className="size-3.5" />
            Add a barangay in {value.city} (optional)
          </button>
        )}

        <p className="px-1 text-[10px] leading-relaxed text-ash/70">
          The pin lands on the {value.city} center so exact home addresses are
          never shown.
        </p>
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
          Search city, municipality, or barangay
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
            activeIndex >= 0 && options[activeIndex]
              ? `${listId}-opt-${activeIndex}`
              : undefined
          }
          value={query}
          onChange={(event) => handleQueryChange(event.target.value)}
          onKeyDown={handleKeyDown}
          autoComplete="off"
          spellCheck={false}
          placeholder="Search city, barangay, or province…"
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
        <>
          <p className="mt-2.5 flex items-center justify-between gap-2 px-1 text-[11px] text-ash">
            <span>
              {region
                ? `${options.length} ${options.length === 1 ? "place" : "places"} in ${province ?? region}`
                : `${options.length} ${options.length === 1 ? "match" : "matches"} for “${trimmedQuery}”${rawBarangays === null ? " · loading barangays…" : ""}`}
            </span>
            {region ? (
              <button
                type="button"
                onClick={clearFilters}
                className="shrink-0 rounded-full px-2 py-0.5 font-semibold text-gold/90 transition-colors outline-none hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70"
              >
                Clear region
              </button>
            ) : (
              <span className="hidden shrink-0 sm:inline">
                Use ↑ ↓ and Enter
              </span>
            )}
          </p>

          {region ? (
            <div
              className="mt-2 flex flex-wrap gap-1.5"
              role="group"
              aria-label={`Provinces in ${region}`}
            >
              <button
                type="button"
                onClick={() => browseProvince(null)}
                aria-pressed={province === null}
                className={cn(
                  "rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-gold/70",
                  province === null
                    ? "border-gold/60 bg-gold/[0.12] text-gold"
                    : "border-white/[0.08] bg-[#161619] text-ash hover:border-gold/35 hover:text-cream"
                )}
              >
                All provinces
              </button>
              {provincesInRegion.map((name) => {
                const active = province === name;
                return (
                  <button
                    key={name}
                    type="button"
                    onClick={() => browseProvince(active ? null : name)}
                    aria-pressed={active}
                    className={cn(
                      "rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-gold/70",
                      active
                        ? "border-gold/60 bg-gold/[0.12] text-gold"
                        : "border-white/[0.08] bg-[#161619] text-ash hover:border-gold/35 hover:text-cream"
                    )}
                  >
                    {name}
                  </button>
                );
              })}
            </div>
          ) : null}

          {options.length === 0 && trimmedQuery && rawBarangays === null ? (
            <div className="mt-2 rounded-2xl border border-white/[0.08] bg-[#141416] px-4 py-4 text-center text-xs text-ash">
              Searching barangays too…
            </div>
          ) : options.length > 0 ? (
            <ul
              id={`${listId}-list`}
              role="listbox"
              aria-label="Matching places and barangays"
              className="no-scrollbar mt-1.5 max-h-[280px] overflow-y-auto rounded-2xl border border-white/[0.08] bg-[#141416] p-1.5"
            >
              {options.map((option, index) => {
                const active = index === activeIndex;
                return (
                  <li key={option.key} role="none">
                    <button
                      id={`${listId}-opt-${index}`}
                      type="button"
                      role="option"
                      aria-selected={active}
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() =>
                        option.barangay
                          ? selectBarangay(option.place, option.barangay)
                          : selectCity(option.place)
                      }
                      className={cn(
                        "flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left transition-colors outline-none",
                        active
                          ? "bg-gold/[0.12] text-cream"
                          : "text-cream/85 hover:bg-white/[0.04]"
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <MapPin
                          aria-hidden
                          className={cn(
                            "size-4 shrink-0",
                            active ? "text-gold" : "text-ash/60"
                          )}
                        />
                        <span className="min-w-0">
                          <span
                            className={cn(
                              "block truncate text-sm font-semibold",
                              active && "text-gold"
                            )}
                          >
                            {option.barangay
                              ? barangayLabel(option.barangay)
                              : option.place.city}
                          </span>
                          <span className="mt-0.5 block truncate text-[11px] text-ash">
                            {option.barangay
                              ? `${option.place.city} · ${option.place.province}`
                              : `${option.place.province} · ${option.place.region}`}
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
          ) : (
            <div className="mt-2 rounded-2xl border border-white/[0.08] bg-[#141414] px-4 py-4 text-center">
              <p className="text-sm font-semibold text-cream">
                No place matches “{trimmedQuery}”.
              </p>
              <p className="mt-1 text-xs leading-relaxed text-ash">
                Try a nearby town, barangay, a province, or a region like
                “Basilan” or “BARMM”.
              </p>
            </div>
          )}
        </>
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
                  onClick={() => selectCity(place)}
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
              {REGION_ORDER.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => browseRegion(item)}
                  className="rounded-full border border-white/[0.07] bg-[#161619] px-3 py-1.5 text-[11px] font-medium text-ash transition-all outline-none hover:border-gold/35 hover:text-cream focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-95"
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <p className="mt-3 px-1 text-[11px] leading-relaxed text-ash/75">
            Every city and municipality is here — all {PLACE_COUNT} — plus all{" "}
            {BARANGAY_COUNT} barangays. Search by town, barangay, province, or
            region, or browse a region&apos;s provinces.
          </p>
        </>
      )}
    </div>
  );
}
