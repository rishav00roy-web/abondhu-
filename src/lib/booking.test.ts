// Run with `npm test` (Node's built-in test runner reads TypeScript directly).
import assert from "node:assert/strict";
import { test } from "node:test";
import { AREA_PINS, areaInLine, matchAreaPin, OTHER_AREA, pinForArea, withArea } from "./site-data.ts";
import { cleanKinds, dayLabel, estimatePrice, isJorhatPin, isMobile, parseKg, pickupDays, pickupNote, photoName, photoWhich, readItems, SCRAP_TYPES, scrapChoices, sortPhotos, slotsFor, totalKg, itemsLine, lastDealerFits } from "./booking.ts";

const now = new Date(2026, 10, 10, 21, 0); // Tue 10 Nov 2026, 9 pm

test("pickupDays skips Sundays, and today once its last slot has started", () => {
  assert.deepEqual(pickupDays(now), ["2026-11-11", "2026-11-12", "2026-11-13", "2026-11-14", "2026-11-16"]);
  assert.deepEqual(pickupDays(new Date(2026, 10, 10, 8)).slice(0, 1), ["2026-11-10"]);
  assert.deepEqual(pickupDays(new Date(2026, 11, 30)).slice(-2), ["2027-01-02", "2027-01-04"]);
});

test("slotsFor hides today's slots that have started", () => {
  const morning = new Date(2026, 10, 10, 10, 30);
  assert.deepEqual(slotsFor("2026-11-10", morning), ["12 PM to 3 PM", "3 PM to 6 PM"]);
  assert.equal(slotsFor("2026-11-11", morning).length, 3);
  assert.deepEqual(slotsFor("2026-11-10", now), []);
});

test("dayLabel names today and tomorrow", () => {
  assert.match(dayLabel("2026-11-10", now), /^Today, Tue 10 Nov/);
  assert.match(dayLabel("2026-11-11", now), /^Tomorrow, /);
  assert.doesNotMatch(dayLabel("2026-11-12", now), /Today|Tomorrow/);
});

test("pickupNote puts the day and time first and keeps the scrap text tidy", () => {
  assert.equal(pickupNote("2026-11-12", "9 AM to 12 PM", "  old   newspapers\n2 coolers ", now), "Preferred: Thu 12 Nov, 9 AM to 12 PM. old newspapers 2 coolers");
  assert.equal(pickupNote("2026-11-11", "3 PM to 6 PM", "", now), "Preferred: Wed 11 Nov, 3 PM to 6 PM.");
  const head = "Preferred: Thu 12 Nov, 9 AM to 12 PM. ";
  assert.equal(pickupNote("2026-11-12", "9 AM to 12 PM", "x".repeat(500), now).length, head.length + 440);
});

test("pincode and mobile checks", () => {
  assert.ok(isJorhatPin("785001"));
  assert.ok(!isJorhatPin("781001"));
  assert.ok(isMobile("98640 12345"));
  assert.ok(!isMobile("12345 67890"));
});

test("dealer alert has no address and links to the dealer home; WhatsApp link is ready to send", async () => {
  const { alertText, placeLabel, whatsappLink } = await import("./dealer-alert.ts");
  const text = alertText({ place: placeLabel("785001", "Gar-Ali"), note: "Preferred: Tue 24 Nov, 9 AM to 12 PM. Plastic", code: "AB-1", siteUrl: "https://abondhu.com" });
  assert.match(text, /^New pickup near you: Gar-Ali, 785001\.\nPreferred: Tue 24 Nov/);
  assert.match(text, /https:\/\/abondhu\.com\/partner/);
  assert.doesNotMatch(alertText({ place: "785001", note: null, code: "AB-1", siteUrl: "x" }), /\n\n\n/);
  assert.equal(whatsappLink("+91 98640 12345", "Hi there"), "https://wa.me/919864012345?text=Hi%20there");
});

test("same dealer: the asked-for dealer's alert names their turn, and it matches the database's 30 minutes", async () => {
  const { alertText, FIRST_PICK_MINUTES } = await import("./dealer-alert.ts");
  const { readFileSync } = await import("node:fs");
  const sql = readFileSync(new URL("../../supabase/migrations/20261209090000_same_dealer.sql", import.meta.url), "utf8");
  assert.match(sql, new RegExp(`interval '${FIRST_PICK_MINUTES} minutes'`));
  const mine = alertText({ place: "785001", note: null, code: "AB-1", siteUrl: "x", forYou: true });
  assert.match(mine, new RegExp(`asked for you again.*within ${FIRST_PICK_MINUTES} minutes`));
  assert.doesNotMatch(alertText({ place: "785001", note: null, code: "AB-1", siteUrl: "x" }), /asked for you/);
});

test("same dealer: offered only when the last dealer covers the pincode", () => {
  const d = { vendor_id: "v", name: "Ramesh Scrap", pincodes: ["785001", "785006"] };
  assert.equal(lastDealerFits(d, "785006"), true);
  assert.equal(lastDealerFits(d, "785010"), false);
  assert.equal(lastDealerFits(null, "785001"), false);
});

test("estimated weight: only sensible kilos count, and the estimate is weight times rate", () => {
  assert.equal(parseKg("20"), 20);
  assert.equal(parseKg(" 2.5 "), 2.5);
  assert.equal(parseKg("2,5"), 2.5);
  for (const bad of ["", "0", "-3", "abc", "1e3", "2001", "12.345"]) assert.equal(parseKg(bad), null, bad);
  assert.equal(estimatePrice(20, 12), 240);
  assert.equal(estimatePrice(2.5, 28), 70);
  assert.equal(estimatePrice(0.3, 10), 3);
});

test("each item row needs a kind, a name for Other, and a weight", () => {
  const ok = readItems([
    { scrap: "Newspaper and books", other: "", kg: "1" },
    { scrap: "Other", other: "  old   cooler ", kg: "2,5" },
  ]);
  assert.ok("items" in ok);
  assert.deepEqual(ok.items, [
    { scrap: "Newspaper and books", name: "Newspaper and books", kg: 1 },
    { scrap: "Other", name: "old cooler", kg: 2.5 },
  ]);
  assert.equal(itemsLine(ok.items), "Newspaper and books, about 1 kg; old cooler, about 2.5 kg");
  assert.equal(totalKg(ok.items), 3.5);
  assert.equal(totalKg([{ scrap: "x", name: "x", kg: 0.1 }, { scrap: "x", name: "x", kg: 0.2 }]), 0.3);
  assert.deepEqual(readItems([{ scrap: "", other: "", kg: "1" }]), { error: "Please choose what scrap it is." });
  assert.deepEqual(readItems([{ scrap: "Plastic", other: "", kg: "1" }, { scrap: "Plastic", other: "", kg: "" }]), { error: "Item 2: write the estimated weight in kg, like 15." });
  assert.deepEqual(readItems([{ scrap: "Other", other: " a ", kg: "1" }]), { error: "Please write what the scrap is." });
  assert.ok("error" in readItems([]));
});

test("the note fits six long items under the 500-character limit", () => {
  // each kind once, so the six longest names (a kind can't repeat; "Other" is capped at 50 letters)
  const longest = [...SCRAP_TYPES].sort((a, b) => b.length - a.length).slice(0, 6);
  const r = readItems(longest.map((scrap) => ({ scrap, other: "x".repeat(50), kg: "1999.99" })));
  assert.ok("items" in r);
  assert.ok(pickupNote("2026-11-12", "12 PM to 3 PM", itemsLine(r.items), now).length <= 500);
});

test("scrap photos are named per item and listed item by item, the photo of everything last", () => {
  assert.equal(photoName(2, 1700000000000, "jpg"), "scrap-2-1700000000000.jpg");
  assert.equal(photoWhich("p1/scrap-2-1700000000000.jpg"), 2);
  assert.equal(photoWhich("p1/scrap-all-1700000000000.webp"), "all");
  assert.equal(photoWhich("p1/scrap-1700000000000.jpg"), null); // older single photo
  assert.deepEqual(sortPhotos(["p/scrap-all-1.jpg", "p/scrap-3-1.jpg", "p/scrap-1-1.jpg"]), ["p/scrap-1-1.jpg", "p/scrap-3-1.jpg", "p/scrap-all-1.jpg"]);
});

test("area pincodes: the pincode follows the area, and saved addresses reopen on their area", () => {
  // Every listed pincode is a Jorhat one that supabase/seed.sql makes active.
  const seeded = ["785001", "785004", "785005", "785006", "785007", "785008", "785010", "785014"];
  for (const pins of Object.values(AREA_PINS)) for (const p of pins) assert.ok(seeded.includes(p), p);

  assert.equal(pinForArea("Tarajan", "785001"), "785001"); // Tarajan uses it too: kept
  assert.equal(pinForArea("Rowriah", "785001"), "785005"); // not used there: the area's first
  assert.equal(pinForArea(OTHER_AREA, "785014"), "785014"); // typed: kept

  assert.equal(areaInLine("House 4, near AT Road, Malow Ali"), "Malow Ali");
  assert.equal(areaInLine("House 4, Bamun Gaon"), undefined);

  assert.deepEqual(matchAreaPin("Gar-Ali", ""), { area: "Gar-Ali", pin: "785001" });
  assert.deepEqual(matchAreaPin("Kenduguri", "785010"), { area: "Kenduguri", pin: "785010" });
  assert.deepEqual(matchAreaPin("Gar-Ali", "785014"), { area: OTHER_AREA, pin: "785014" });

  assert.equal(withArea("House 4", "Malow Ali"), "House 4, Malow Ali");
  assert.equal(withArea("House 4, malow ali", "Malow Ali"), "House 4, malow ali"); // already named
  assert.equal(withArea("House 4, Bamun Gaon", OTHER_AREA), "House 4, Bamun Gaon");
  assert.equal(areaInLine(withArea("House 4", "Tarajan")), "Tarajan"); // a saved line reads back to its area
});

test("scrapChoices hides kinds other rows picked, but Other stays", () => {
  const rows = [
    { scrap: "Plastic", other: "", kg: "5" },
    { scrap: "Other", other: "cooler", kg: "20" },
    { scrap: "", other: "", kg: "" },
  ];
  assert.ok(!scrapChoices(rows, 2).includes("Plastic"));
  assert.ok(scrapChoices(rows, 2).includes("Other"));
  assert.ok(scrapChoices(rows, 0).includes("Plastic")); // a row still sees its own pick
});

test("readItems refuses the same kind twice", () => {
  const r = readItems([
    { scrap: "Plastic", other: "", kg: "5" },
    { scrap: "Plastic", other: "", kg: "3" },
  ]);
  assert.ok("error" in r && r.error.startsWith("Item 2:"));
  assert.ok("items" in readItems([{ scrap: "Other", other: "cooler", kg: "5" }, { scrap: "Other", other: "fan", kg: "3" }]));
});

test("cleanKinds keeps known tile kinds once, drops Other and junk", () => {
  assert.deepEqual(cleanKinds(["Plastic", "Plastic", "Other", "<b>x</b>", 5, "Iron and steel"]), ["Plastic", "Iron and steel"]);
  assert.deepEqual(cleanKinds("Plastic"), []);
  assert.equal(cleanKinds([...SCRAP_TYPES, ...SCRAP_TYPES]).length, 6);
});
