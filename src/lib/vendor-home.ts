// Numbers for the vendor home. Plain functions with no imports,
// so they run in the browser and in `npm test` alike.

export type PickupStatus = "requested" | "assigned" | "accepted" | "on_the_way" | "weighed" | "completed" | "cancelled";

/** One pickup, trimmed to what the vendor home shows. */
export interface PickupLite {
  id: string;
  code: string;
  status: PickupStatus;
  pincode: string;
  requested_at: string;
  completed_at: string | null;
  total_weight_kg: number | string | null; // Postgres numeric can arrive as a string
  slot_date: string | null; // yyyy-mm-dd
  start_time: string | null; // hh:mm:ss
  address: string | null;
  point: { lat: number; lng: number } | null; // the customer's map pin, when they set one
  note: string | null;
  photos: string[]; // storage paths of the customer's scrap photos: one per item, then one of everything
  mine: boolean; // false = an open pickup in the vendor's area, not taken yet
  forYou: boolean; // the customer asked for this dealer again
}

/** Abondhu's help line. Placeholder until the real WhatsApp number is in. */
export const HELP_PHONE = "919181330755";

const ACTIVE: PickupStatus[] = ["assigned", "accepted", "on_the_way", "weighed"];
const num = (v: number | string | null | undefined) => (v == null ? 0 : Number(v) || 0);

/** Open pickups nearby to accept (oldest first), the vendor's own still to do (soonest first) and finished (newest first). */
export function splitPickups(pickups: PickupLite[]) {
  const when = (p: PickupLite) => (p.slot_date ? `${p.slot_date}T${p.start_time ?? "00:00:00"}` : p.requested_at);
  // Ones the customer asked this dealer for come first: the others in the area can't take them yet.
  const nearby = pickups
    .filter((p) => !p.mine && p.status === "requested")
    .sort((a, b) => Number(b.forYou) - Number(a.forYou) || a.requested_at.localeCompare(b.requested_at));
  const mine = pickups.filter((p) => p.mine);
  const upcoming = mine.filter((p) => ACTIVE.includes(p.status)).sort((a, b) => when(a).localeCompare(when(b)));
  const done = mine
    .filter((p) => p.status === "completed")
    .sort((a, b) => (b.completed_at ?? "").localeCompare(a.completed_at ?? ""));
  return { nearby, upcoming, done };
}

/** Pickups finished and kg collected this calendar month (local time). */
export function monthStats(pickups: PickupLite[], now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  let count = 0;
  let kg = 0;
  for (const p of pickups) {
    if (p.status !== "completed" || !p.completed_at || new Date(p.completed_at).getTime() < start) continue;
    count += 1;
    kg += num(p.total_weight_kg);
  }
  return { count, kg: Math.round(kg * 10) / 10 };
}


/** WhatsApp link to Abondhu help with a short message that names the vendor. */
export function helpLink(name: string | null, code: string | null) {
  const msg = `Hi Abondhu, I am ${name?.trim() || "a vendor"}${code ? ` (${code})` : ""}. I need help.`;
  return `https://wa.me/${HELP_PHONE}?text=${encodeURIComponent(msg)}`;
}

/** Google Maps directions to a pickup: to the customer's map pin when there is one, else to the typed address. */
export const mapsLink = (address: string, pincode: string, point?: { lat: number; lng: number } | null) =>
  `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(point ? `${point.lat},${point.lng}` : `${address}, ${pincode}`)}`;

/** A map pin from an address row (Postgres numeric may arrive as a string), or null. */
export function pointOf(a: { latitude?: number | string | null; longitude?: number | string | null } | null | undefined) {
  if (a?.latitude == null || a.longitude == null) return null;
  const lat = Number(a.latitude);
  const lng = Number(a.longitude);
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}
