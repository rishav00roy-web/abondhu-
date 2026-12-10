import assert from "node:assert/strict";
import test from "node:test";
import { activeTab, barHidden } from "./app-tabs.ts";

test("activeTab lights the page tab, or its section tab when the hash matches", () => {
  assert.equal(activeTab("/", ""), "Home");
  assert.equal(activeTab("/rates", ""), "Rates");
  assert.equal(activeTab("/", "#faq"), "Home");
  assert.equal(activeTab("/account/profile", ""), "Account");
  assert.equal(activeTab("/account", ""), null); // the booking page
  assert.equal(activeTab("/account", "#pickups"), "My pickups");
  assert.equal(activeTab("/business", ""), null);
});

test("barHidden keeps the bar off dealer and admin screens only", () => {
  for (const p of ["/admin", "/partner", "/vendor", "/admin/x", "/mcp"]) assert.ok(barHidden(p), p);
  for (const p of ["/", "/account", "/business", "/vendors-near-me"]) assert.ok(!barHidden(p), p);
});
