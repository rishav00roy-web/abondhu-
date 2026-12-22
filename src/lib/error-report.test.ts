import { test } from "node:test";
import assert from "node:assert/strict";
import { buildEnvelope, cleanUrl, parseDsn, toFrames } from "./error-report.ts";

test("parseDsn: builds the envelope address, rejects junk", () => {
  const d = parseDsn("https://abc123@o1.ingest.de.sentry.io/456");
  assert.equal(d?.url, "https://o1.ingest.de.sentry.io/api/456/envelope/?sentry_key=abc123&sentry_version=7");
  assert.equal(parseDsn(""), null);
  assert.equal(parseDsn(undefined), null);
  assert.equal(parseDsn("https://o1.ingest.sentry.io/456"), null); // no key
});

test("toFrames: Chrome and Firefox stacks, oldest call first", () => {
  const chrome = "Error: x\n    at inner (https://a.com/app.js:10:5)\n    at https://a.com/main.js:2:1";
  assert.deepEqual(toFrames(chrome), [
    { function: "?", filename: "https://a.com/main.js", lineno: 2, colno: 1 },
    { function: "inner", filename: "https://a.com/app.js", lineno: 10, colno: 5 },
  ]);
  assert.deepEqual(toFrames("inner@https://a.com/app.js:10:5"), [{ function: "inner", filename: "https://a.com/app.js", lineno: 10, colno: 5 }]);
  assert.deepEqual(toFrames(undefined), []);
});

test("cleanUrl: drops login tokens in query and hash", () => {
  assert.equal(cleanUrl("https://abondhu.com/account?code=secret#access_token=t"), "https://abondhu.com/account");
});

test("buildEnvelope: three JSON lines Sentry accepts", () => {
  const [head, type, event] = buildEnvelope("https://k@h/1", new TypeError("boom"), { side: "server" }, 1_800_000_000_000).split("\n").map((l) => JSON.parse(l));
  assert.equal(head.dsn, "https://k@h/1");
  assert.equal(type.type, "event");
  assert.equal(event.event_id, head.event_id);
  assert.equal(event.exception.values[0].type, "TypeError");
  assert.equal(event.exception.values[0].value, "boom");
  assert.equal(event.tags.side, "server");
  assert.equal(event.user, undefined); // never send who it was
});
