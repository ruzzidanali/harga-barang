import { test } from "node:test";
import assert from "node:assert/strict";
import { nearestDistrict, matchDistrict, type DistrictCentre } from "./area.ts";

const centres: DistrictCentre[] = [
  { state: "Selangor", district: "Petaling", lat: 3.1073, lng: 101.6067 },
  { state: "Selangor", district: "Klang", lat: 3.0449, lng: 101.4456 },
  { state: "Johor", district: "Johor Bahru", lat: 1.4927, lng: 103.7414 },
];

test("nearestDistrict picks the closest centre", () => {
  assert.equal(nearestDistrict(3.07, 101.52, centres)?.district, "Klang");
  assert.equal(nearestDistrict(3.1, 101.6, centres)?.district, "Petaling");
});

test("nearestDistrict returns null when far from every centre", () => {
  // Bangkok is well over 150 km from all of these
  assert.equal(nearestDistrict(13.75, 100.5, centres), null);
});

test("nearestDistrict with no centres is null", () => {
  assert.equal(nearestDistrict(3.1, 101.6, []), null);
});

test("matchDistrict matches spelling differences in case, spaces and punctuation", () => {
  const db = [
    { state: "W.P. Kuala Lumpur", district: "Kuala Lumpur" },
    { state: "Selangor", district: "Petaling" },
    { state: "Pulau Pinang", district: "Seberang Perai Tengah" },
  ];
  assert.deepEqual(matchDistrict({ state: "Kuala Lumpur", district: "kuala lumpur" }, db), db[0]);
  assert.deepEqual(matchDistrict({ state: "Pulau Pinang", district: "Seberang Perai  Tengah" }, db), db[2]);
  assert.equal(matchDistrict({ state: "Kedah", district: "Kota Setar" }, db), null);
});

test("matchDistrict prefers the same state when two states share a district name", () => {
  const db = [
    { state: "Sabah", district: "Kota Kinabalu" },
    { state: "Selangor", district: "Klang" },
    { state: "Perak", district: "Klang" },
  ];
  assert.deepEqual(matchDistrict({ state: "Selangor", district: "Klang" }, db), db[1]);
});
