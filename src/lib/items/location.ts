/** The map position saved for an item, if it has one. */
export function itemCoordinates(metadata: Record<string, unknown>): { lat: number; lng: number } | null {
  const lat = Number(metadata.latitude);
  const lng = Number(metadata.longitude);
  return metadata.latitude && metadata.longitude && Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
}

export function mapsLink(item: { title: string; metadata: Record<string, unknown> }): string | null {
  const c = itemCoordinates(item.metadata);
  return c ? `https://maps.apple.com/?ll=${c.lat},${c.lng}&q=${encodeURIComponent(item.title)}` : null;
}
