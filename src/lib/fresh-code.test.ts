import { test } from "node:test";
import assert from "node:assert/strict";
import { codeIsFresh } from "./fresh-code.ts";

const token = (claims: object) => `x.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.sig`;
const now = 1_800_000_000_000;

test("codeIsFresh: only a code typed in the last 10 minutes counts", () => {
  assert.equal(codeIsFresh(token({ amr: [{ method: "otp", timestamp: now / 1000 - 60 }] }), now), true);
  assert.equal(codeIsFresh(token({ amr: [{ method: "otp", timestamp: now / 1000 - 11 * 60 }] }), now), false); // too old
  assert.equal(codeIsFresh(token({ amr: [{ method: "oauth", timestamp: now / 1000 }] }), now), false); // Google login, no code
  assert.equal(codeIsFresh(token({}), now), false);
  assert.equal(codeIsFresh("not-a-token", now), false);
});
