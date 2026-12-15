export type Area = { state: string; district: string };
export type DistrictCentre = Area & { lat: number; lng: number };

const MAX_KM = 150;

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLng = (lng2 - lng1) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(a));
}

/** The district centre closest to a point, or null when none is within 150 km (e.g. outside Malaysia). */
export function nearestDistrict(lat: number, lng: number, centres: DistrictCentre[]): DistrictCentre | null {
  let best: DistrictCentre | null = null;
  let bestKm = Infinity;
  for (const c of centres) {
    const km = haversineKm(lat, lng, c.lat, c.lng);
    if (km < bestKm) {
      best = c;
      bestKm = km;
    }
  }
  return bestKm <= MAX_KM ? best : null;
}

const norm = (s: string) => s.toLowerCase().replace(/^w\.?\s*p\.?\s+/, "").replace(/[^a-z0-9]/g, "");

/** Finds the database's spelling of a district, so a located centre maps onto real data. */
export function matchDistrict(target: Area, districts: Area[]): Area | null {
  const d = norm(target.district);
  const candidates = districts.filter((x) => norm(x.district) === d);
  if (candidates.length === 0) return null;
  const s = norm(target.state);
  return candidates.find((x) => norm(x.state) === s) ?? candidates.find((x) => norm(x.state).includes(s) || s.includes(norm(x.state))) ?? candidates[0];
}

export function parseArea(raw: string | undefined | null): Area | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw);
    if (v && typeof v.state === "string" && typeof v.district === "string" && v.state && v.district) {
      return { state: v.state, district: v.district };
    }
  } catch {
    // fall through
  }
  return null;
}
