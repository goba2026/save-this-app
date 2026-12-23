// Turns an address into map coordinates using OpenStreetMap's free Nominatim service.
// Their usage policy allows at most one request per second, so calls are queued.

const NOMINATIM_URL = "https://nominatim.openstreetmap.org/search";
const MIN_GAP_MS = 1100;
let queue: Promise<unknown> = Promise.resolve();
let lastCall = 0;

export interface Coordinates {
  latitude: number;
  longitude: number;
}

async function lookup(address: string): Promise<Coordinates | null> {
  const wait = lastCall + MIN_GAP_MS - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastCall = Date.now();
  try {
    const url = `${NOMINATIM_URL}?format=jsonv2&limit=1&q=${encodeURIComponent(address)}`;
    const res = await fetch(url, {
      signal: AbortSignal.timeout(5000),
      headers: { "User-Agent": "SaveThis/1.0 (personal bookmarking app)", "Accept-Language": "en" },
    });
    if (!res.ok) return null;
    const [hit] = (await res.json()) as { lat?: string; lon?: string }[];
    const latitude = Number(hit?.lat);
    const longitude = Number(hit?.lon);
    return Number.isFinite(latitude) && Number.isFinite(longitude) ? { latitude, longitude } : null;
  } catch {
    return null;
  }
}

export function geocode(address: string): Promise<Coordinates | null> {
  const result = queue.then(() => lookup(address));
  queue = result.catch(() => null);
  return result;
}

/** Adds latitude/longitude to item details that have an address or location but no coordinates yet. */
export async function addCoordinates(metadata: Record<string, unknown>): Promise<Record<string, unknown>> {
  if (metadata.latitude && metadata.longitude) return metadata;
  const place = [metadata.address, metadata.location].find((v): v is string => typeof v === "string" && v.trim().length > 3);
  if (!place) return metadata;
  const coords = await geocode(place);
  return coords
    ? { ...metadata, latitude: String(coords.latitude), longitude: String(coords.longitude) }
    : metadata;
}
