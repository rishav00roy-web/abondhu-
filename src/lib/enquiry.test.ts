// Run with `npm test`.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { BUSINESS_TYPES, checkEnquiry, enquiryEmail, FREQUENCIES, PHOTO_MAX_BYTES, photoExt, scheduleLabel, VEHICLE_TYPES, WEEKDAYS } from "./enquiry.ts";

const society = { kind: "society", name: "  Rina   Das ", phone: "98640 12345", org_name: "Green Park Society", homes: "120", pincode: "785001", frequency: "monthly", preferred_day: "Saturday", note: "" };

test("checkEnquiry tidies a good society request", () => {
  const r = checkEnquiry(society);
  assert.ok(r.ok);
  assert.deepEqual(r.value, {
    kind: "society", name: "Rina Das", phone: "+919864012345", org_name: "Green Park Society", org_type: null, homes: 120,
    pincode: "785001", address: null, frequency: "monthly", preferred_day: "Saturday", note: null,
  });
});

test("checkEnquiry names the first field to fix", () => {
  assert.deepEqual(checkEnquiry({ ...society, kind: "shop" }), { ok: false, field: "kind" });
  assert.deepEqual(checkEnquiry({ ...society, name: "   " }), { ok: false, field: "name" });
  assert.deepEqual(checkEnquiry({ ...society, phone: "12345" }), { ok: false, field: "phone" });
  assert.deepEqual(checkEnquiry({ ...society, org_name: "" }), { ok: false, field: "org_name" });
  assert.deepEqual(checkEnquiry({ ...society, pincode: "012345" }), { ok: false, field: "pincode" });
  assert.deepEqual(checkEnquiry({ ...society, frequency: "daily" }), { ok: false, field: "frequency" });
  assert.deepEqual(checkEnquiry({ ...society, homes: "-4" }), { ok: false, field: "homes" });
});

test("checkEnquiry takes any Indian pincode and a +91 or 0 in the phone", () => {
  const r = checkEnquiry({ ...society, pincode: "560001", phone: "+91 98640 12345" });
  assert.ok(r.ok && r.value.pincode === "560001" && r.value.phone === "+919864012345");
  const z = checkEnquiry({ ...society, phone: "098640 12345" });
  assert.ok(z.ok && z.value.phone === "+919864012345");
});

test("business keeps only a known type; one-time pickups drop the day", () => {
  const r = checkEnquiry({ ...society, kind: "business", org_type: "Tea estate", frequency: "once", homes: "50" });
  assert.ok(r.ok);
  assert.equal(r.value.org_type, "Tea estate");
  assert.equal(r.value.homes, null);
  assert.equal(r.value.preferred_day, null);
  const odd = checkEnquiry({ ...society, kind: "business", org_type: "<script>" });
  assert.ok(odd.ok && odd.value.org_type === null);
});

test("long text is cut to the database limits", () => {
  const r = checkEnquiry({ ...society, note: "x".repeat(900), name: "y".repeat(300) });
  assert.ok(r.ok && r.value.note!.length === 500 && r.value.name.length === 100);
});

test("schedule and email read well", () => {
  const r = checkEnquiry(society);
  assert.ok(r.ok);
  assert.equal(scheduleLabel(r.value), "Every month, on Saturday");
  const mail = enquiryEmail(r.value, "https://abondhu.com");
  assert.equal(mail.subject, "New society pickup request: Green Park Society");
  assert.match(mail.text, /about 120 homes/);
  assert.match(mail.text, /Contact: Rina Das, \+919864012345/);
  assert.doesNotMatch(mail.text, /Note:/);
});

test("the lists match the database checks", () => {
  const sql = readFileSync(new URL("../../supabase/migrations/20261209120000_enquiries.sql", import.meta.url), "utf8");
  for (const [f] of FREQUENCIES) assert.ok(sql.includes(`'${f}'`), f);
  for (const d of WEEKDAYS) assert.ok(sql.includes(`'${d}'`), d);
  assert.ok(BUSINESS_TYPES.every((t) => t.length <= 60));
});

test("contact messages need name, phone and a message only", () => {
  assert.deepEqual(checkEnquiry({ kind: "contact", name: "Rina", phone: "9864012345", note: " " }), { ok: false, field: "note" });
  const r = checkEnquiry({ kind: "contact", name: "Rina", phone: "9864012345", note: "When do you come to Tarajan?", org_name: "x", pincode: "785001" });
  assert.ok(r.ok);
  assert.equal(r.value.org_name, null);
  assert.equal(r.value.pincode, null);
  assert.equal(r.value.frequency, null);
  const mail = enquiryEmail(r.value, "https://abondhu.com");
  assert.equal(mail.subject, "New message from Rina");
  assert.match(mail.text, /When do you come to Tarajan\?/);
  assert.equal(scheduleLabel(r.value), "");
});

test("vehicle requests need a type, registration and pincode, no schedule", () => {
  const car = { kind: "vehicle", name: "Rina", phone: "9864012345", org_name: " as03 ab 1234 ", org_type: "Car", pincode: "785001", frequency: "monthly" };
  const r = checkEnquiry(car);
  assert.ok(r.ok);
  assert.equal(r.value.org_name, "AS03 AB 1234");
  assert.equal(r.value.frequency, null);
  assert.deepEqual(checkEnquiry({ ...car, org_type: "Plane" }), { ok: false, field: "org_type" });
  assert.deepEqual(checkEnquiry({ ...car, org_name: "" }), { ok: false, field: "org_name" });
  assert.match(enquiryEmail(r.value, "https://abondhu.com").subject, /vehicle scrapping request: Car, AS03 AB 1234/);
  const sql = readFileSync(new URL("../../supabase/migrations/20261210090000_vehicle_requests.sql", import.meta.url), "utf8");
  assert.ok(sql.includes("'vehicle'"));
  assert.ok(VEHICLE_TYPES.every((t) => t.length <= 60));
});

test("vehicle photo: jpeg/png/webp up to 5 MB only", () => {
  assert.equal(photoExt({ type: "image/jpeg", size: 1000 }), "jpg");
  assert.equal(photoExt({ type: "image/webp", size: PHOTO_MAX_BYTES }), "webp");
  assert.equal(photoExt({ type: "image/png", size: PHOTO_MAX_BYTES + 1 }), null);
  assert.equal(photoExt({ type: "image/gif", size: 10 }), null);
  assert.equal(photoExt({ type: "image/jpeg", size: 0 }), null);
  assert.equal(photoExt(null), null);
});
