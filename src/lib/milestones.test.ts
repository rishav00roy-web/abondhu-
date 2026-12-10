import assert from "node:assert/strict";
import test from "node:test";
import { MILESTONES, shareUrl, standing } from "./milestones.ts";

test("standing counts toward the next gift", () => {
  assert.deepEqual({ ...standing(0), reached: standing(0).reached.length }, { reached: 0, next: MILESTONES[0], toGo: 10, share: 0 });
  const s = standing(14);
  assert.equal(s.reached.length, 1);
  assert.equal(s.next?.at, 20);
  assert.equal(s.toGo, 6);
  assert.equal(s.share, 0.4);
  assert.equal(standing(10).toGo, 10);
});

test("standing after the last gift, and bad input", () => {
  assert.equal(standing(35).next, null);
  assert.equal(standing(35).share, 1);
  assert.equal(standing(-3).toGo, 10);
});

test("share link carries the message, encoded", () => {
  assert.ok(shareUrl().startsWith("https://wa.me/?text="));
  assert.ok(!shareUrl().slice(20).includes(" "));
});
