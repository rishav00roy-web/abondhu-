// What the admin should act on first: pickups, applications, workers and requests,
// ranked by urgency. Plain functions with no imports, so they run in the browser and in `npm test`.

export const HOUR = 60 * 60 * 1000;
/** A booked pickup nobody has accepted after this long needs a phone call to a dealer. */
export const UNCLAIMED_AFTER = HOUR;
/** A business, society or contact request not called back after this long is late. */
export const CALL_BACK_WITHIN = 24 * HOUR;

/** Pickup statuses that are still open (not completed or cancelled). */
export const OPEN_PICKUP = ["requested", "assigned", "accepted", "on_the_way", "weighed"] as const;

export const PICKUP_STATUS_TEXT: Record<string, string> = {
  requested: "Waiting for a dealer",
  assigned: "Dealer assigned",
  accepted: "Dealer accepted",
  on_the_way: "Dealer on the way",
  weighed: "Weighed",
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * The day and time the customer chose, read from the start of the pickup note
 * ("Preferred: Sun 27 Dec, 9 AM to 12 PM. Newspaper, about 12 kg").
 * `end` is when that slot is over. The year is taken as the one that puts the day
 * closest to the booking time. Null when the note has no preferred time.
 */
export function preferredOf(note: string | null, requestedAt: string): { label: string; end: Date; rest: string } | null {
  const m = note?.match(/^Preferred: (\w{3} (\d{1,2}) (\w{3})), (\d{1,2}) (AM|PM) to (\d{1,2}) (AM|PM)\.\s*/);
  if (!m) return null;
  const month = MONTHS.indexOf(m[3]);
  if (month < 0) return null;
  const booked = new Date(requestedAt);
  let hour = Number(m[6]) % 12;
  if (m[7] === "PM") hour += 12;
  const candidates = [-1, 0, 1].map((dy) => new Date(booked.getFullYear() + dy, month, Number(m[2]), hour));
  const end = candidates.reduce((a, b) => (Math.abs(b.getTime() - booked.getTime()) < Math.abs(a.getTime() - booked.getTime()) ? b : a));
  return { label: `${m[1]}, ${m[4]} ${m[5]} to ${m[6]} ${m[7]}`, end, rest: note!.slice(m[0].length) };
}

export interface PickupLite {
  status: string;
  pincode: string;
  requested_at: string;
  customer_note: string | null;
}

export type PickupFlag = "no_cover" | "unclaimed" | "late" | "today" | null;

/**
 * The one problem worth showing on a pickup, worst first:
 * - no_cover: no approved dealer serves its pincode, so nobody was even told;
 * - unclaimed: still waiting for a dealer an hour after booking;
 * - late: the customer's chosen time is over and it is not finished;
 * - today: the chosen time is today (nothing wrong yet).
 */
export function pickupFlag(p: PickupLite, covered: Set<string>, now: Date): PickupFlag {
  const waiting = p.status === "requested";
  if (waiting && !covered.has(p.pincode)) return "no_cover";
  if (waiting && now.getTime() - new Date(p.requested_at).getTime() > UNCLAIMED_AFTER) return "unclaimed";
  const pref = preferredOf(p.customer_note, p.requested_at);
  if (pref && pref.end.getTime() < now.getTime()) return "late";
  if (pref && pref.end.toDateString() === now.toDateString()) return "today";
  return null;
}

const FLAG_RANK: Record<string, number> = { no_cover: 0, unclaimed: 1, late: 2, today: 3, none: 4 };

/** Open pickups ordered for the admin: worst problem first, then the one waiting longest. */
export function sortPickups<T extends PickupLite>(rows: T[], covered: Set<string>, now: Date): T[] {
  return rows
    .map((p) => ({ p, rank: FLAG_RANK[pickupFlag(p, covered, now) ?? "none"], t: new Date(p.requested_at).getTime() }))
    .sort((a, b) => a.rank - b.rank || a.t - b.t)
    .map((x) => x.p);
}

/** "25 min", "1 h 35 min", "2 days": how long since a time. */
export function waited(iso: string, now: Date): string {
  const min = Math.max(0, Math.floor((now.getTime() - new Date(iso).getTime()) / 60000));
  if (min < 60) return `${min} min`;
  if (min < 24 * 60) return min % 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${min / 60} h`;
  const days = Math.floor(min / (24 * 60));
  return days === 1 ? "1 day" : `${days} days`;
}

export type View = "today" | "pickups" | "dealers" | "requests";

export interface Todo {
  key: string;
  count: number;
  text: string;
  tone: "urgent" | "soon" | "info";
  view: View;
  /** The filter to open in that view, if any. */
  filter?: string;
}

export interface OpsInput {
  pickups: PickupLite[];
  covered: Set<string>;
  applications: number;
  workers: number;
  requests: { created_at: string }[];
  /** Active pincodes that no approved dealer serves. */
  gaps: number;
}

const n = (k: number, one: string, many: string) => (k === 1 ? one : many.replace("#", String(k)));

/** The "Needs you" list: only things with a count above 0, most urgent first. */
export function todos(o: OpsInput, now: Date): Todo[] {
  const flags = o.pickups.map((p) => pickupFlag(p, o.covered, now));
  const count = (f: PickupFlag) => flags.filter((x) => x === f).length;
  const lateCalls = o.requests.filter((r) => now.getTime() - new Date(r.created_at).getTime() > CALL_BACK_WITHIN).length;
  const list: Todo[] = [
    { key: "no_cover", count: count("no_cover"), tone: "urgent", view: "pickups", filter: "waiting",
      text: n(count("no_cover"), "1 pickup is in an area no dealer covers. Find a dealer by phone.", "# pickups are in areas no dealer covers. Find dealers by phone.") },
    { key: "unclaimed", count: count("unclaimed"), tone: "urgent", view: "pickups", filter: "waiting",
      text: n(count("unclaimed"), "1 pickup has had no dealer for over an hour. Call a dealer.", "# pickups have had no dealer for over an hour. Call dealers.") },
    { key: "late", count: count("late"), tone: "urgent", view: "pickups", filter: "moving",
      text: n(count("late"), "1 pickup is past the customer's chosen time. Check with the dealer.", "# pickups are past the customer's chosen time. Check with the dealers.") },
    { key: "applications", count: o.applications, tone: "soon", view: "dealers", filter: "submitted",
      text: n(o.applications, "1 dealer application is waiting for approval.", "# dealer applications are waiting for approval.") },
    { key: "workers", count: o.workers, tone: "soon", view: "dealers", filter: "submitted",
      text: n(o.workers, "1 dealer's worker needs an ID check.", "# dealers' workers need an ID check.") },
    { key: "late_calls", count: lateCalls, tone: "urgent", view: "requests",
      text: n(lateCalls, "1 request has waited over a day for a call back.", "# requests have waited over a day for a call back.") },
    { key: "calls", count: o.requests.length - lateCalls, tone: "soon", view: "requests",
      text: n(o.requests.length - lateCalls, "1 new request to call back.", "# new requests to call back.") },
    { key: "gaps", count: o.gaps, tone: "info", view: "today",
      text: n(o.gaps, "1 pincode has no dealer yet. Sign one up there.", "# pincodes have no dealer yet. Sign dealers up there.") },
  ];
  const rank = { urgent: 0, soon: 1, info: 2 };
  return list.filter((t) => t.count > 0).sort((a, b) => rank[a.tone] - rank[b.tone]);
}
