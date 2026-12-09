// Run with `npm test`.
import assert from "node:assert/strict";
import { test } from "node:test";
import { areaFromPin, isPoint, readPlace, reverseUrl, roundPoint } from "./map-pick.ts";
import { OTHER_AREA } from "./site-data.ts";

test("readPlace keeps house, road and locality; drops city, state and country", () => {
  const got = readPlace({
    display_name: "12, KB Road, Gar-Ali, Jorhat, Assam, 785001, India",
    address: { house_number: "12", road: "KB Road", suburb: "Gar-Ali", city: "Jorhat", state: "Assam", postcode: "785001", country: "India" },
  });
  assert.deepEqual(got, { line: "12, KB Road, Gar-Ali", area: "Gar-Ali", pin: "785001" });
});

test("readPlace handles nothing found, repeats and odd pincodes", () => {
  assert.equal(readPlace(null), null);
  assert.equal(readPlace({}), null);
  assert.deepEqual(readPlace({ address: { neighbourhood: "Na-Ali", suburb: "Na-Ali", postcode: "7850" } }), { line: "Na-Ali", area: "Na-Ali", pin: "" });
  assert.deepEqual(readPlace({ display_name: "Somewhere", address: { road: "NH 715", postcode: "785 006" } }), { line: "NH 715", area: undefined, pin: "785006" });
});

test("reverseUrl asks for English and the address parts", () => {
  assert.equal(reverseUrl({ lat: 26.75, lng: 94.2 }), "https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=26.75&lon=94.2&zoom=18&addressdetails=1&accept-language=en");
});

test("areaFromPin picks a known area when its pincode fits, else Elsewhere", () => {
  const cur = { area: "Pulibor", pin: "785006" };
  assert.deepEqual(areaFromPin({ area: "Gar-Ali", pin: "785001" }, cur), { area: "Gar-Ali", pin: "785001" });
  assert.deepEqual(areaFromPin({ area: "Gar-Ali", pin: "785006" }, cur), { area: OTHER_AREA, pin: "785006" });
  assert.deepEqual(areaFromPin({ area: undefined, pin: "785008" }, cur), { area: OTHER_AREA, pin: "785008" });
  assert.deepEqual(areaFromPin({ area: undefined, pin: "" }, cur), cur);
  assert.deepEqual(areaFromPin({ area: "Cinnamara", pin: "" }, cur), { area: "Cinnamara", pin: "785008" });
});

test("roundPoint and isPoint", () => {
  assert.deepEqual(roundPoint({ lat: 26.75091234, lng: 94.20374567 }), { lat: 26.750912, lng: 94.203746 });
  assert.equal(isPoint(26.7, 94.2), true);
  assert.equal(isPoint(0, 0), false);
  assert.equal(isPoint("26.7", 94.2), false);
  assert.equal(isPoint(91, 94.2), false);
});
