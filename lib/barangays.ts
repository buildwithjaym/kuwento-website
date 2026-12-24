import { PH_PLACES, type PhPlace } from "@/lib/locations";

/**
 * Barangay lookup backed by `lib/data/ph-barangays.json`, generated from the
 * official PSA PSGC list (42,046 barangays across 1,633 cities and
 * municipalities). The JSON is only loaded on demand — the home map never
 * downloads it — and stays a compact 183 kB over the wire.
 *
 * Each entry is indexed like `PH_PLACES` and holds the city's barangay names
 * joined by `\u0001` to keep the payload small.
 */
export const BARANGAY_TOTAL = 42_046;

const SEPARATOR = "\u0001";

type BarangayData = string[];

let dataPromise: Promise<BarangayData> | null = null;

export function loadBarangayData(): Promise<BarangayData> {
  if (!dataPromise) {
    dataPromise = import("@/lib/data/ph-barangays.json").then(
      (mod) => ((mod as { default?: BarangayData }).default ?? mod) as unknown as BarangayData
    );
  }
  return dataPromise;
}

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['\u2019`.]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const ABBREVIATIONS: Record<string, string> = {
  sto: "santo",
  sta: "santa",
  gen: "general",
  pres: "president",
  sen: "senator",
};

/** Normalized barangay name used for matching (expands "(Pob.)" and "Sto."). */
function barangayKey(name: string) {
  const expanded = name
    .replace(/\(pob\.?\)/gi, " poblacion ")
    .replace(/\bsto\.?\b/gi, "santo")
    .replace(/\bsta\.?\b/gi, "santa")
    .replace(/\bgen\.?\b/gi, "general")
    .replace(/\bpres\.?\b/gi, "president")
    .replace(/\bsen\.?\b/gi, "senator");

  return normalize(expanded);
}

function queryTokens(query: string) {
  return normalize(query)
    .split(" ")
    .filter(Boolean)
    .map((token) => ABBREVIATIONS[token] ?? token)
    .filter((token) => token !== "brgy" && token !== "barangay");
}

function placeIndex(place: PhPlace) {
  return PH_PLACES.indexOf(place);
}

/** Barangay names for one city/municipality, in PSGC order. */
export function listBarangays(data: BarangayData, place: PhPlace): string[] {
  const index = placeIndex(place);
  const joined = index >= 0 ? data[index] : "";
  return joined ? joined.split(SEPARATOR) : [];
}

/** True when `barangay` is one of `place`'s official barangays. */
export function isBarangayInPlace(
  data: BarangayData,
  barangay: string,
  place: PhPlace
): boolean {
  const target = normalize(barangay);
  if (!target) return false;

  return listBarangays(data, place).some((name) => normalize(name) === target);
}

export interface BarangayMatch {
  barangay: string;
  place: PhPlace;
}

interface BarangayEntry {
  name: string;
  placeIndex: number;
  key: string;
}

const entriesCache = new WeakMap<BarangayData, BarangayEntry[]>();
const placeKeyCache = new WeakMap<BarangayData, string[]>();

function entriesFor(data: BarangayData): BarangayEntry[] {
  let entries = entriesCache.get(data);
  if (entries) return entries;

  entries = [];
  for (let index = 0; index < data.length; index += 1) {
    const joined = data[index];
    if (!joined) continue;

    for (const name of joined.split(SEPARATOR)) {
      entries.push({ name, placeIndex: index, key: barangayKey(name) });
    }
  }

  entriesCache.set(data, entries);
  return entries;
}

function placeKeysFor(data: BarangayData): string[] {
  let keys = placeKeyCache.get(data);
  if (keys) return keys;

  keys = PH_PLACES.map((place) =>
    normalize(`${place.city} ${place.province} ${place.region}`)
  );
  placeKeyCache.set(data, keys);
  return keys;
}

/**
 * Search every barangay by its name, and also by its city, municipality, or
 * province (so "sampaloc manila" or "poblacion bangued" work).
 */
export function searchBarangays(
  data: BarangayData,
  rawQuery: string,
  limit = 24
): BarangayMatch[] {
  const tokens = queryTokens(rawQuery);
  if (tokens.length === 0) return [];

  const entries = entriesFor(data);
  const placeKeys = placeKeysFor(data);
  const first = tokens[0];
  const matches: { entry: BarangayEntry; score: number }[] = [];

  for (const entry of entries) {
    const parentKey = placeKeys[entry.placeIndex] ?? "";

    let matchesAll = true;
    for (const token of tokens) {
      if (!entry.key.includes(token) && !parentKey.includes(token)) {
        matchesAll = false;
        break;
      }
    }
    if (!matchesAll) continue;

    let score = 3;
    if (entry.key === tokens.join(" ")) score = 0;
    else if (entry.key.startsWith(first)) score = 1;
    else if (parentKey.startsWith(first)) score = 2;

    matches.push({ entry, score });
  }

  matches.sort(
    (a, b) =>
      a.score - b.score ||
      a.entry.key.localeCompare(b.entry.key) ||
      a.entry.placeIndex - b.entry.placeIndex
  );

  return matches
    .slice(0, limit)
    .map(({ entry }) => ({
      barangay: entry.name,
      place: PH_PLACES[entry.placeIndex],
    }));
}
