/** A Google Maps search link for a shop. PriceCatcher has no coordinates, so this searches by name and address. */
export function mapsUrl(name: string, address: string | null): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(name + (address ? `, ${address}` : ""))}`;
}
