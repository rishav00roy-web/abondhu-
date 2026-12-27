// Run with `npm test`.
import assert from "node:assert/strict";
import { test } from "node:test";
import { byArea, type VendorLite } from "./admin-stats.ts";
import { pickupFlag, preferredOf, sortPickups, todos, waited, type PickupLite } from "./admin-ops.ts";

const now = new Date(2026, 11, 27, 14, 0); // Sun 27 Dec 2026, 2 pm local
const minsAgo = (m: number) => new Date(now.getTime() - m * 60000).toISOString();
const covered = new Set(["785001", "785004"]);
const p = (status: string, pincode: string, ago: number, note: string | null = null): PickupLite => ({ status, pincode, requested_at: minsAgo(ago), customer_note: note });

test("preferredOf reads the chosen day and slot from the note", () => {
  const r = preferredOf("Preferred: Mon 28 Dec, 9 AM to 12 PM. Iron, about 20 kg", minsAgo(10));
  assert.ok(r);
  assert.equal(r.label, "Mon 28 Dec, 9 AM to 12 PM");
  assert.equal(r.rest, "Iron, about 20 kg");
  assert.deepEqual(r.end, new Date(2026, 11, 28, 12));
  assert.deepEqual(preferredOf("Preferred: Sat 2 Jan, 3 PM to 6 PM.", minsAgo(10))?.end, new Date(2027, 0, 2, 18)); // across New Year
  assert.equal(preferredOf("Iron, about 20 kg", minsAgo(10)), null);
  assert.equal(preferredOf(null, minsAgo(10)), null);
});

test("pickupFlag puts the worst problem first", () => {
  assert.equal(pickupFlag(p("requested", "785999", 5), covered, now), "no_cover");
  assert.equal(pickupFlag(p("requested", "785001", 61), covered, now), "unclaimed");
  assert.equal(pickupFlag(p("requested", "785001", 30), covered, now), null);
  assert.equal(pickupFlag(p("accepted", "785999", 300, "Preferred: Sun 27 Dec, 9 AM to 12 PM. Iron"), covered, now), "late");
  assert.equal(pickupFlag(p("accepted", "785001", 300, "Preferred: Sun 27 Dec, 3 PM to 6 PM. Iron"), covered, now), "today");
  assert.equal(pickupFlag(p("accepted", "785001", 300, "Preferred: Mon 28 Dec, 3 PM to 6 PM. Iron"), covered, now), null);
});

test("sortPickups: worst first, then longest waiting", () => {
  const rows = [p("accepted", "785001", 10), p("requested", "785001", 90), p("requested", "785999", 5), p("accepted", "785001", 400)];
  const sorted = sortPickups(rows, covered, now);
  assert.deepEqual(sorted.map((r) => rows.indexOf(r)), [2, 1, 3, 0]);
});

test("waited reads like a person would say it", () => {
  assert.equal(waited(minsAgo(25), now), "25 min");
  assert.equal(waited(minsAgo(95), now), "1 h 35 min");
  assert.equal(waited(minsAgo(120), now), "2 h");
  assert.equal(waited(minsAgo(60 * 24 * 3), now), "3 days");
});

test("todos lists only what needs doing, urgent first", () => {
  const list = todos({
    pickups: [p("requested", "785999", 5), p("requested", "785001", 90), p("requested", "785001", 90)],
    covered, applications: 1, workers: 0, gaps: 2,
    requests: [{ created_at: minsAgo(60 * 30) }, { created_at: minsAgo(30) }],
  }, now);
  assert.deepEqual(list.map((t) => [t.key, t.count]), [["no_cover", 1], ["unclaimed", 2], ["late_calls", 1], ["applications", 1], ["calls", 1], ["gaps", 2]]);
  assert.equal(list[1].text, "2 pickups have had no dealer for over an hour. Call dealers.");
  assert.deepEqual(todos({ pickups: [], covered, applications: 0, workers: 0, gaps: 0, requests: [] }, now), []);
});

test("byArea counts the pincodes a dealer serves, else their address", () => {
  const v = (id: string, status: VendorLite["status"], pincode: string, serves?: string[]): VendorLite => ({ id, status, created_at: now.toISOString(), name: id, pincode, serves });
  const rows = byArea([v("a", "approved", "785001", ["785001", "785004"]), v("b", "submitted", "785006")], [{ pincode: "785004", area_name: "Cinnamara" }]);
  assert.deepEqual(rows.map((r) => [r.pincode, r.approved, r.waiting]), [["785001", 1, 0], ["785004", 1, 0], ["785006", 0, 1]]);
});
