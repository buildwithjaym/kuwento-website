import rawPlaces from "@/lib/data/ph-places.json";

export interface PhPlace {
  city: string;
  province: string;
  lat: number;
  lng: number;
  region: string;
}

/**
 * Every city and municipality in the Philippines (1,644 entries across all
 * 17 regions, including Isabela City and Lamitan in Basilan), with approximate
 * coordinates. Derived from Wikipedia's list of cities and municipalities,
 * with newer provinces (Davao de Oro, Davao Occidental, Dinagat Islands,
 * Maguindanao del Norte / del Sur) reflected.
 *
 * Stored as compact tuples in `lib/data/ph-places.json`:
 * `[city, province, lat, lng]`.
 */
const RAW_PLACES = rawPlaces as unknown as readonly (readonly [
  string,
  string,
  number,
  number,
])[];

export const REGION_ORDER = [
  "NCR",
  "CAR",
  "Ilocos",
  "Cagayan Valley",
  "Central Luzon",
  "CALABARZON",
  "MIMAROPA",
  "Bicol",
  "Western Visayas",
  "Central Visayas",
  "Eastern Visayas",
  "Zamboanga Peninsula",
  "Northern Mindanao",
  "Caraga",
  "Davao Region",
  "SOCCSKSARGEN",
  "BARMM",
] as const;

export type PhRegion = (typeof REGION_ORDER)[number];

const PROVINCE_REGION: Record<string, PhRegion> = {
  // National Capital Region
  "Metro Manila": "NCR",
  // Cordillera Administrative Region
  Abra: "CAR",
  Apayao: "CAR",
  Benguet: "CAR",
  Ifugao: "CAR",
  Kalinga: "CAR",
  "Mountain Province": "CAR",
  // Ilocos Region
  "Ilocos Norte": "Ilocos",
  "Ilocos Sur": "Ilocos",
  "La Union": "Ilocos",
  Pangasinan: "Ilocos",
  // Cagayan Valley
  Batanes: "Cagayan Valley",
  Cagayan: "Cagayan Valley",
  Isabela: "Cagayan Valley",
  "Nueva Vizcaya": "Cagayan Valley",
  Quirino: "Cagayan Valley",
  // Central Luzon
  Aurora: "Central Luzon",
  Bataan: "Central Luzon",
  Bulacan: "Central Luzon",
  "Nueva Ecija": "Central Luzon",
  Pampanga: "Central Luzon",
  Tarlac: "Central Luzon",
  Zambales: "Central Luzon",
  // CALABARZON
  Batangas: "CALABARZON",
  Cavite: "CALABARZON",
  Laguna: "CALABARZON",
  Quezon: "CALABARZON",
  Rizal: "CALABARZON",
  // MIMAROPA
  "Occidental Mindoro": "MIMAROPA",
  "Oriental Mindoro": "MIMAROPA",
  Marinduque: "MIMAROPA",
  Palawan: "MIMAROPA",
  Romblon: "MIMAROPA",
  // Bicol Region
  Albay: "Bicol",
  "Camarines Norte": "Bicol",
  "Camarines Sur": "Bicol",
  Catanduanes: "Bicol",
  Masbate: "Bicol",
  Sorsogon: "Bicol",
  // Western Visayas
  Aklan: "Western Visayas",
  Antique: "Western Visayas",
  Capiz: "Western Visayas",
  Guimaras: "Western Visayas",
  Iloilo: "Western Visayas",
  "Negros Occidental": "Western Visayas",
  // Central Visayas
  Bohol: "Central Visayas",
  Cebu: "Central Visayas",
  "Negros Oriental": "Central Visayas",
  Siquijor: "Central Visayas",
  // Eastern Visayas
  Biliran: "Eastern Visayas",
  "Eastern Samar": "Eastern Visayas",
  Leyte: "Eastern Visayas",
  "Northern Samar": "Eastern Visayas",
  Samar: "Eastern Visayas",
  "Southern Leyte": "Eastern Visayas",
  // Zamboanga Peninsula
  "Zamboanga del Norte": "Zamboanga Peninsula",
  "Zamboanga del Sur": "Zamboanga Peninsula",
  "Zamboanga Sibugay": "Zamboanga Peninsula",
  // Northern Mindanao
  Bukidnon: "Northern Mindanao",
  Camiguin: "Northern Mindanao",
  "Lanao del Norte": "Northern Mindanao",
  "Misamis Occidental": "Northern Mindanao",
  "Misamis Oriental": "Northern Mindanao",
  // Davao Region
  "Davao de Oro": "Davao Region",
  "Davao del Norte": "Davao Region",
  "Davao del Sur": "Davao Region",
  "Davao Occidental": "Davao Region",
  "Davao Oriental": "Davao Region",
  // SOCCSKSARGEN
  Cotabato: "SOCCSKSARGEN",
  Sarangani: "SOCCSKSARGEN",
  "South Cotabato": "SOCCSKSARGEN",
  "Sultan Kudarat": "SOCCSKSARGEN",
  // Caraga
  "Agusan del Norte": "Caraga",
  "Agusan del Sur": "Caraga",
  "Dinagat Islands": "Caraga",
  "Surigao del Norte": "Caraga",
  "Surigao del Sur": "Caraga",
  // Bangsamoro Autonomous Region in Muslim Mindanao
  Basilan: "BARMM",
  "Lanao del Sur": "BARMM",
  "Maguindanao del Norte": "BARMM",
  "Maguindanao del Sur": "BARMM",
  Sulu: "BARMM",
  "Tawi-Tawi": "BARMM",
  "Cotabato City": "BARMM",
};

export const PH_PLACES: PhPlace[] = RAW_PLACES.map(
  ([city, province, lat, lng]) => ({
    city,
    province,
    lat,
    lng,
    region: PROVINCE_REGION[province] ?? "Other",
  }),
);

export const PH_BOUNDS: [[number, number], [number, number]] = [
  [116.6, 4.4],
  [127.2, 21.6],
];

export const PH_CENTER: [number, number] = [121.9, 12.6];

export function isWithinPhilippines(lat: number, lng: number) {
  return lat >= 4 && lat <= 22 && lng >= 116 && lng <= 128;
}

/** Rounds a coordinate pair to ~1.1 km precision so exact GPS is never stored. */
export function approximateCoords(lat: number, lng: number) {
  return {
    latitude: Math.round(lat * 100) / 100,
    longitude: Math.round(lng * 100) / 100,
  };
}

/** Diacritic- and punctuation-insensitive key for matching place names. */
function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['\u2019`.]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** "Zamboanga City", "City of Zamboanga" → "zamboanga". */
function cityKey(value: string): string {
  return normalizeText(value)
    .replace(/\bcity of\b/g, " ")
    .replace(/\bcity\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function provinceKey(value: string): string {
  return normalizeText(value).replace(/\bprovince\b/g, "").replace(/\s+/g, " ").trim();
}

const BY_CITY_PROVINCE = new Map<string, PhPlace>();
const BY_CITY = new Map<string, PhPlace[]>();
const BY_CITY_KEY_PROVINCE = new Map<string, PhPlace>();
let PLACE_KEYS: string[] | null = null;

for (const place of PH_PLACES) {
  BY_CITY_PROVINCE.set(
    `${normalizeText(place.city)}|${normalizeText(place.province)}`,
    place,
  );
  BY_CITY_KEY_PROVINCE.set(`${cityKey(place.city)}|${provinceKey(place.province)}`, place);
  const key = cityKey(place.city);
  const list = BY_CITY.get(key) ?? [];
  list.push(place);
  BY_CITY.set(key, list);
}

/** Normalized "city province region" keys, indexed like PH_PLACES. */
function searchKeys(): string[] {
  if (!PLACE_KEYS) {
    PLACE_KEYS = PH_PLACES.map((place) =>
      normalizeText(`${place.city} ${place.province} ${place.region}`),
    );
  }
  return PLACE_KEYS;
}

const QUERY_ABBREVIATIONS: Record<string, string> = {
  sto: "santo",
  sta: "santa",
  gen: "general",
  pres: "president",
  sen: "senator",
};

const QUERY_STOP_WORDS = new Set([
  "city",
  "of",
  "municipality",
  "brgy",
  "barangay",
]);

/**
 * Query-side normalization so "Sto. Tomas", "Gen. Mariano Alvarez", and
 * "City of Manila" find the same places people see on the map.
 */
function queryTokens(rawQuery: string): string[] {
  const normalized = normalizeText(rawQuery);
  if (!normalized) return [];

  const expanded = normalized
    .split(" ")
    .filter(Boolean)
    .flatMap((token) => {
      const abbreviation = QUERY_ABBREVIATIONS[token];
      return abbreviation ? [abbreviation] : [token];
    });

  const meaningful = expanded.filter((token) => !QUERY_STOP_WORDS.has(token));
  return meaningful.length > 0 ? meaningful : expanded;
}

/**
 * Search all 1,644 cities and municipalities. Matches city, province, and
 * region names, ignoring case, accents, and punctuation.
 */
export function searchPlaces(rawQuery: string, limit = 80): PhPlace[] {
  const tokens = queryTokens(rawQuery);
  if (tokens.length === 0) return PH_PLACES.slice(0, limit);

  const keys = searchKeys();
  const matches: { place: PhPlace; score: number; index: number }[] = [];

  for (let index = 0; index < PH_PLACES.length; index += 1) {
    const place = PH_PLACES[index];
    const haystack = keys[index];
    if (!tokens.every((token) => haystack.includes(token))) continue;

    const city = normalizeText(place.city);
    const province = normalizeText(place.province);
    const first = tokens[0];
    let score = 3;
    if (city.startsWith(first)) score = 0;
    else if (city.includes(first)) score = 1;
    else if (province.startsWith(first)) score = 2;
    matches.push({ place, score, index });
  }

  matches.sort(
    (a, b) =>
      a.score - b.score ||
      a.place.city.localeCompare(b.place.city) ||
      a.place.province.localeCompare(b.place.province),
  );
  return matches.slice(0, limit).map((match) => match.place);
}

export function findNearestPlace(lat: number, lng: number): PhPlace | null {
  let best: PhPlace | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const place of PH_PLACES) {
    const dLat = place.lat - lat;
    const dLng = place.lng - lng;
    const distance = dLat * dLat + dLng * dLng;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = place;
    }
  }
  return best;
}

/**
 * Exact place lookup for the share form (city + province chosen from the
 * picker). Falls back to tolerant matching so legacy or hand-typed names such
 * as "Zamboanga City" still resolve without their province.
 */
export function findPlace(city: string, province = ""): PhPlace | null {
  const rawCity = city.trim();
  const rawProvince = province.trim();
  if (!rawCity) return null;

  if (rawProvince) {
    const exact = BY_CITY_PROVINCE.get(
      `${normalizeText(rawCity)}|${normalizeText(rawProvince)}`,
    );
    if (exact) return exact;

    const tolerant = BY_CITY_KEY_PROVINCE.get(
      `${cityKey(rawCity)}|${provinceKey(rawProvince)}`,
    );
    if (tolerant) return tolerant;
  }

  const candidates = BY_CITY.get(cityKey(rawCity)) ?? [];
  if (candidates.length === 1) return candidates[0];

  if (rawProvince && candidates.length > 1) {
    const pKey = provinceKey(rawProvince);
    return (
      candidates.find((candidate) => provinceKey(candidate.province) === pKey) ?? null
    );
  }

  // Labels that carry a barangay in front ("Brgy. Poblacion, Bangued" or
  // "Poblacion, Bangued") can still resolve through the city after the comma.
  const comma = rawCity.lastIndexOf(",");
  if (comma > 0) {
    const tail = rawCity.slice(comma + 1).trim();
    if (tail && tail !== rawCity) {
      return findPlace(tail, rawProvince);
    }
  }

  return null;
}

export interface ResolvedStoryLocation {
  city: string | null;
  province: string | null;
  latitude: number;
  longitude: number;
}

/**
 * Resolve map coordinates for a story that only has a place name (for
 * example rows added by hand in the Supabase Table Editor without lat/lng).
 * Returns null rather than guessing when the name is ambiguous or unknown.
 */
export function resolveStoryLocation(
  city?: string | null,
  province?: string | null,
): ResolvedStoryLocation | null {
  const place = city ? findPlace(city, province ?? "") : null;
  if (place) {
    return {
      city: place.city,
      province: place.province,
      latitude: place.lat,
      longitude: place.lng,
    };
  }

  // Only a province is known: pin to the average of its cities/municipalities.
  if (province) {
    const pKey = provinceKey(province);
    const members = PH_PLACES.filter(
      (candidate) => provinceKey(candidate.province) === pKey,
    );
    if (members.length > 0) {
      const latitude =
        members.reduce((sum, member) => sum + member.lat, 0) / members.length;
      const longitude =
        members.reduce((sum, member) => sum + member.lng, 0) / members.length;
      return {
        city: city?.trim() || province,
        province,
        latitude: Math.round(latitude * 100) / 100,
        longitude: Math.round(longitude * 100) / 100,
      };
    }
  }

  return null;
}

/** Prefixes a barangay name with "Brgy." without doubling an existing prefix. */
export function barangayLabel(name: string) {
  const clean = name.trim();
  if (!clean) return "";
  return /^(barangay|brgy\.?)\b/i.test(clean) ? clean : `Brgy. ${clean}`;
}

/**
 * City label stored for manual picks: "Brgy. Name, City" when it fits the
 * 80-character city column, otherwise the raw name capped to the column size.
 */
export function manualPlaceCity(placeCity: string, barangay?: string | null) {
  if (!barangay) return placeCity;

  const withPrefix = `${barangayLabel(barangay)}, ${placeCity}`;
  if (withPrefix.length <= 80) return withPrefix;

  return `${barangay.trim()}, ${placeCity}`.slice(0, 80).trimEnd();
}

export function placeLabel(city?: string | null, province?: string | null) {
  if (city && province && city !== province) return `${city}, ${province}`;
  return city || province || "";
}

/* --------------------------------------------------------------------------
   Place pages, slugs, and region matching
   -------------------------------------------------------------------------- */

/** URL-safe slug for a city, municipality, or province name. */
export function slugifyPlace(value: string): string {
  return normalizeText(value).replace(/\s+/g, "-");
}

function placeIdentity(place: PhPlace) {
  return `${place.city}|${place.province}|${place.lat}|${place.lng}`;
}

interface PlaceIndex {
  bySlug: Map<string, PhPlace>;
  byAlias: Map<string, PhPlace>;
  slugByIdentity: Map<string, string>;
}

let PLACE_INDEX: PlaceIndex | null = null;

function getPlaceIndex(): PlaceIndex {
  if (PLACE_INDEX) return PLACE_INDEX;

  const baseCounts = new Map<string, number>();
  for (const place of PH_PLACES) {
    const base = slugifyPlace(place.city);
    baseCounts.set(base, (baseCounts.get(base) ?? 0) + 1);
  }

  const bySlug = new Map<string, PhPlace>();
  const byAlias = new Map<string, PhPlace>();
  const slugByIdentity = new Map<string, string>();

  for (const place of PH_PLACES) {
    const base = slugifyPlace(place.city);
    const provinceSlug = slugifyPlace(place.province);
    let slug =
      (baseCounts.get(base) ?? 0) > 1 ? `${base}-${provinceSlug}` : base;

    // Extremely rare extra collision: fall back to province + numeric suffix.
    if (bySlug.has(slug)) {
      slug = `${base}-${provinceSlug}`;
      let suffix = 2;
      while (bySlug.has(slug)) {
        slug = `${base}-${provinceSlug}-${suffix}`;
        suffix += 1;
      }
    }

    bySlug.set(slug, place);
    slugByIdentity.set(placeIdentity(place), slug);
  }

  // Friendly aliases: "baguio" for Baguio City, "cebu" for Cebu City,
  // plus explicit "city-province" variants. Only unambiguous aliases are kept.
  const looseCounts = new Map<string, number>();
  for (const place of PH_PLACES) {
    const loose = slugifyPlace(cityKey(place.city));
    if (loose) looseCounts.set(loose, (looseCounts.get(loose) ?? 0) + 1);
  }

  for (const place of PH_PLACES) {
    const loose = slugifyPlace(cityKey(place.city));
    const aliases = new Set<string>();
    if (loose && (looseCounts.get(loose) ?? 0) === 1) aliases.add(loose);
    aliases.add(
      `${slugifyPlace(place.city)}-${slugifyPlace(place.province)}`,
    );

    for (const alias of aliases) {
      if (!bySlug.has(alias) && !byAlias.has(alias)) {
        byAlias.set(alias, place);
      }
    }
  }

  PLACE_INDEX = { bySlug, byAlias, slugByIdentity };
  return PLACE_INDEX;
}

/** Canonical URL slug for a place, e.g. "cebu-city" or "cebu-city-cebu". */
export function placeSlug(place: PhPlace): string {
  const index = getPlaceIndex();
  return (
    index.slugByIdentity.get(placeIdentity(place)) ??
    slugifyPlace(place.city)
  );
}

/** Resolve a place page slug (canonical or friendly alias) to its place. */
export function findPlaceBySlug(rawSlug: string): PhPlace | null {
  const slug = rawSlug.trim().toLowerCase();
  if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return null;
  const index = getPlaceIndex();
  return index.bySlug.get(slug) ?? index.byAlias.get(slug) ?? null;
}

/**
 * Resolve the city/municipality a story belongs to. Handles barangay-prefixed
 * manual labels ("Brgy. Poblacion, Baguio City") and legacy labels whose
 * province is missing or slightly different.
 */
export function resolveStoryPlace(
  city?: string | null,
  province?: string | null,
): PhPlace | null {
  const rawCity = city?.trim() ?? "";
  if (!rawCity) return null;
  const rawProvince = province?.trim() ?? "";

  if (rawProvince) {
    const direct = findPlace(rawCity, rawProvince);
    if (direct) return direct;
  }
  return findPlace(rawCity, "");
}

/** Link to a story's place page, or null when it cannot be resolved. */
export function storyPlaceHref(
  city?: string | null,
  province?: string | null,
): string | null {
  const place = resolveStoryPlace(city, province);
  return place ? `/place/${placeSlug(place)}` : null;
}

/** Whether a story was shared from the given city/municipality. */
export function storyMatchesPlace(
  story: { city?: string | null; province?: string | null },
  place: PhPlace,
): boolean {
  const resolved = resolveStoryPlace(story.city, story.province);
  if (resolved) {
    return resolved.city === place.city && resolved.province === place.province;
  }

  const rawCity = normalizeText(story.city ?? "");
  if (!rawCity) return false;
  if (!rawCity.includes(normalizeText(place.city))) return false;
  if (!story.province) return true;
  return normalizeText(story.province) === normalizeText(place.province);
}

const REGION_BY_PROVINCE_KEY = new Map(
  Object.entries(PROVINCE_REGION).map(([province, region]) => [
    provinceKey(province),
    region as PhRegion,
  ]),
);

/** Region for a province name (accent/case/"Province" suffix tolerant). */
export function regionForProvince(
  province?: string | null,
): PhRegion | null {
  if (!province?.trim()) return null;
  return REGION_BY_PROVINCE_KEY.get(provinceKey(province)) ?? null;
}

/** Region for a story, resolved from its place or province label. */
export function regionForStory(story: {
  city?: string | null;
  province?: string | null;
}): PhRegion | null {
  const place = resolveStoryPlace(story.city, story.province);
  if (place) {
    const region = regionForProvince(place.province) ?? regionForProvince(place.region);
    if (region) return region;
    if ((REGION_ORDER as readonly string[]).includes(place.region)) {
      return place.region as PhRegion;
    }
  }
  return regionForProvince(story.province);
}
