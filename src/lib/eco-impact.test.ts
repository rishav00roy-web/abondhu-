// Run with `npm test` (Node's built-in test runner reads TypeScript directly).
import assert from "node:assert/strict";
import { test } from "node:test";
import { CO2_PER_KG, impactOf, monthStartIST, roundEstimate, scrapKind, TREES_PER_KG_PAPER, WATER_L_PER_KG_PAPER, weightParts } from "./eco-impact.ts";

const close = (a: number, b: number, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

test("factors match the EPA figures per short ton", () => {
  close(TREES_PER_KG_PAPER * 907.18474, 17);
  close(WATER_L_PER_KG_PAPER * 907.18474, 7000 * 3.785411784);
  close(CO2_PER_KG.paper * 907.18474, 3550);
  close(CO2_PER_KG.metal * 907.18474, 4390);
  assert.equal(CO2_PER_KG.other, 0);
});

test("scrapKind uses the material category first, then words in the name", () => {
  assert.equal(scrapKind("anything", "metal"), "metal");
  assert.equal(scrapKind("Newspaper and books"), "paper");
  assert.equal(scrapKind("Cardboard and cartons"), "paper");
  assert.equal(scrapKind("Iron and steel"), "metal");
  assert.equal(scrapKind("Aluminium, copper and brass"), "metal");
  assert.equal(scrapKind("PET bottles"), "plastic");
  assert.equal(scrapKind("glass bottles"), "glass");
  assert.equal(scrapKind("old laptop"), "ewaste");
  assert.equal(scrapKind("Mixed scrap"), "other");
  assert.equal(scrapKind("কাগজ"), "other"); // names we can't read count as weight only
  assert.equal(scrapKind("tiny"), "other"); // "tin" must be a whole word
});

test("impactOf adds only real weights, and only paper saves trees and water", () => {
  const rows = [
    { kg: "10", name: "Newspaper", completedAt: "2026-12-02T10:00:00Z" },
    { kg: 5, name: "Iron", completedAt: "2026-11-20T10:00:00Z" },
    { kg: 3, name: "Mixed scrap", completedAt: "2026-12-03T10:00:00Z" },
    { kg: 0, name: "Paper", completedAt: "2026-12-03T10:00:00Z" },
    { kg: "oops", name: "Paper", completedAt: "2026-12-03T10:00:00Z" },
  ];
  const all = impactOf(rows);
  close(all.kg, 18);
  close(all.trees, 10 * TREES_PER_KG_PAPER);
  close(all.litres, 10 * WATER_L_PER_KG_PAPER);
  close(all.co2Kg, 10 * CO2_PER_KG.paper + 5 * CO2_PER_KG.metal);

  const dec = impactOf(rows, new Date("2026-12-01T00:00:00Z"));
  close(dec.kg, 13);
  close(dec.co2Kg, 10 * CO2_PER_KG.paper);
});

test("impactOf of nothing is all zero", () => {
  assert.deepEqual(impactOf([]), { kg: 0, trees: 0, litres: 0, co2Kg: 0 });
});

test("monthStartIST is midnight on the 1st in India", () => {
  // 1 Dec 00:30 IST is still 30 Nov in UTC, but already December in India
  assert.equal(monthStartIST(new Date("2026-11-30T19:00:00Z")).toISOString(), "2026-11-30T18:30:00.000Z");
  assert.equal(monthStartIST(new Date("2026-12-09T12:00:00Z")).toISOString(), "2026-11-30T18:30:00.000Z");
  assert.equal(monthStartIST(new Date("2026-11-30T18:00:00Z")).toISOString(), "2026-10-31T18:30:00.000Z");
});

test("weightParts switches to tonnes at 1,000 kg", () => {
  assert.deepEqual(weightParts(240), { value: 240, unit: "kg", decimals: 0 });
  assert.deepEqual(weightParts(2.5), { value: 2.5, unit: "kg", decimals: 1 });
  assert.deepEqual(weightParts(2500), { value: 2.5, unit: "tonnes", decimals: 1 });
  assert.deepEqual(weightParts(1000), { value: 1, unit: "tonne", decimals: 1 });
  assert.deepEqual(weightParts(90000), { value: 90, unit: "tonnes", decimals: 0 });
});

test("roundEstimate keeps two significant figures from 100 up", () => {
  assert.equal(roundEstimate(40892), 41000);
  assert.equal(roundEstimate(126.4), 130);
  assert.equal(roundEstimate(26.4), 26.4);
  assert.equal(roundEstimate(0), 0);
});
