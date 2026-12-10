import assert from "node:assert/strict";
import test from "node:test";
import { BUY, RATE_LIST } from "./site-data.ts";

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
