import { existsSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";
import test from "node:test";
import { BUY, KIND_PHOTO, kindsIn, namesIn, photoFor, RATE_LIST, SCRAP_ITEMS, scrapPhoto, TILE_PHOTO, toItemNames, VEHICLE_PHOTO } from "./site-data.ts";

test("rate list: unique sections and items, whole positive rupees", () => {
  assert.equal(new Set(RATE_LIST.map((s) => s.id)).size, RATE_LIST.length);
  const names = RATE_LIST.flatMap((s) => s.items.map((i) => i.name.toLowerCase()));
  assert.equal(new Set(names).size, names.length);
  for (const s of RATE_LIST) {
    assert.ok(s.items.length > 0, s.id);
    for (const i of s.items) assert.ok(Number.isInteger(i.price) && i.price > 0, i.name);
  }
});

test("home rate cards match the full list for the kinds estimates use", () => {
  const price = (name: string) => RATE_LIST.flatMap((s) => s.items).find((i) => i.name === name)?.price;
  const buy = (id: string) => BUY.find((b) => b.id === id)?.price;
  assert.equal(buy("paper"), price("Newspaper"));
  assert.equal(buy("cardboard"), price("Cardboard boxes and cartons"));
  assert.equal(buy("metal"), price("Iron"));
  assert.equal(buy("plastic"), price("PET bottles"));
});

test("every rate item adds a real booking kind, and has its own photo name", async () => {
  const { SCRAP_TYPES } = await import("./booking.ts");
  const { rateSlug } = await import("./site-data.ts");
  const kinds = new Set<string>(SCRAP_TYPES);
  const slugs = new Set<string>();
  for (const s of RATE_LIST) {
    assert.ok(kinds.has(s.kind), s.kind);
    for (const i of s.items) {
      if (i.kind) assert.ok(kinds.has(i.kind), i.kind);
      const slug = rateSlug(i.name);
      assert.match(slug, /^[a-z0-9]+(-[a-z0-9]+)*$/);
      assert.ok(!slugs.has(slug), slug);
      slugs.add(slug);
    }
  }
  assert.equal(rateSlug("AC, 1.5 ton"), "ac-1-5-ton");
});

test("each home tile has its own photo name", () => {
  const names = Object.values(TILE_PHOTO);
  assert.equal(new Set(names).size, names.length);
  for (const n of names) assert.match(n, /^tile-[a-z-]+$/);
});

test("every home rate card photo is in public/scrap", () => {
  for (const b of BUY) assert.ok(existsSync(join(process.cwd(), "public", b.photo)), b.photo);
});

test("every scrap kind photo and vehicle photo is in public/scrap; notes name their kinds", () => {
  for (const k of Object.keys(KIND_PHOTO)) assert.ok(existsSync(join(process.cwd(), "public", scrapPhoto(k)!)), k);
  for (const f of Object.values(VEHICLE_PHOTO)) assert.ok(existsSync(join(process.cwd(), "public", f)), f);
  assert.equal(scrapPhoto("Mixed scrap"), null);
  assert.deepEqual(kindsIn("Preferred: Thu, 3 PM. Plastic, about 4 kg; Newspaper and books, about 10 kg"), ["Newspaper and books", "Plastic"]);
  assert.deepEqual(kindsIn(null), []);
});

test("rate items: unique names with photos; drafts and notes map back to items", () => {
  const names = SCRAP_ITEMS.map((i) => i.name);
  assert.equal(new Set(names).size, names.length);
  for (const i of SCRAP_ITEMS) assert.ok(existsSync(join(process.cwd(), "public", i.photo)), i.photo);
  assert.deepEqual(toItemNames(["Newspaper and books", "Copper", "Nope", "Copper"]), ["Newspaper", "Copper"]);
  assert.deepEqual(namesIn("Preferred: Thu 10 Dec, 3 PM. Aluminium cans, about 2 kg; Copper, about 1 kg; AC, 1.5 ton, about 40 kg"), ["Aluminium cans", "Copper", "AC, 1.5 ton"]);
  assert.deepEqual(namesIn("Scrap: Newspaper; Magazines. About 200 kg"), ["Newspaper", "Magazines"]);
  assert.deepEqual(namesIn("Preferred: Thu, 3 PM. Plastic, about 4 kg"), ["Plastic"]);
  assert.equal(photoFor("Copper"), "/scrap/copper.webp");
});
