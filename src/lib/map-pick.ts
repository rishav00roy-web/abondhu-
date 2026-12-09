// The booking map: turns what OpenStreetMap says about the pin into the form's address fields.
// Plain functions, so they run in the browser and in `npm test` alike.
import { areaInLine, matchAreaPin, OTHER_AREA, pinForArea } from "./site-data.ts";

/** Where the map opens when the customer has no saved pin: central Jorhat. */
export const JORHAT = { lat: 26.7509, lng: 94.2037 };

/** The part of an OpenStreetMap (Nominatim) reverse lookup we read. */
export interface OsmPlace {
  display_name?: string;
  address?: Record<string, string | undefined>;
}

// Parts of an address that the dealer needs, smallest first. City, state and country are left out:
// every booking is in Jorhat, and the pincode has its own box.
const LINE_PARTS = ["house_number", "building", "road", "neighbourhood", "quarter", "suburb", "hamlet", "village"];

/** Address line, area and pincode read from a reverse lookup, or null when it found nothing. */
export function readPlace(place: OsmPlace | null | undefined): { line: string; area: string | undefined; pin: string } | null {
  const a = place?.address;
  if (!a) return null;
  const parts: string[] = [];
  for (const kind of LINE_PARTS) {
    const name = a[kind]?.trim();
    if (name && !parts.includes(name)) parts.push(name); // skip repeats like "Gar-Ali, Gar-Ali"
  }
  const pin = (a.postcode ?? "").replace(/\s/g, "");
  return { line: parts.join(", ").slice(0, 200), area: areaInLine(place?.display_name ?? parts.join(", ")), pin: /^\d{6}$/.test(pin) ? pin : "" };
}

/** OpenStreetMap's free address lookup for a point. Their rules: at most one call a second, only on a person's action. */
export const reverseUrl = (p: { lat: number; lng: number }) =>
  `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${p.lat}&lon=${p.lng}&zoom=18&addressdetails=1&accept-language=en`;

/** Area and pincode for the form after the pin moves: a known area when its list has the pincode, else "Elsewhere". */
export function areaFromPin(found: { area: string | undefined; pin: string }, current: { area: string; pin: string }) {
  if (!found.pin) return found.area ? { area: found.area, pin: pinForArea(found.area, current.pin) } : current;
  return matchAreaPin(found.area ?? OTHER_AREA, found.pin);
}

/** The address part of the booking form that the map can fill. */
export interface PlaceFields {
  line1: string;
  area: string;
  pin: string;
  point: { lat: number; lng: number } | null;
  fromPin: boolean; // the line was filled from the pin and not typed over since
  typed: boolean; // the customer typed the address, area or pincode by hand
}

/**
 * The form after the pin moves. The spot is always kept. The address, area and pincode fill from the map
 * until the customer types any of them by hand (or empties the address box): a lookup that lands late
 * never wipes what they typed. The dealer still sees the typed address next to the pin.
 */
export function applyPick<T extends PlaceFields>(form: T, point: { lat: number; lng: number }, found: ReturnType<typeof readPlace>): T {
  if (!found || (form.typed && form.line1.trim())) return { ...form, point };
  return { ...form, point, ...areaFromPin(found, form), ...(found.line ? { line1: found.line, fromPin: true } : {}), typed: false };
}

/** A point rounded the way the database keeps it (6 decimals, about 10 cm). */
export const roundPoint = (p: { lat: number; lng: number }) => ({ lat: Math.round(p.lat * 1e6) / 1e6, lng: Math.round(p.lng * 1e6) / 1e6 });

/** True for a usable point (both numbers, on Earth). */
export const isPoint = (lat: unknown, lng: unknown): boolean =>
  typeof lat === "number" && typeof lng === "number" && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0);
