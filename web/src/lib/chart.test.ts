import { test } from "node:test";
import assert from "node:assert/strict";
import { buildPath, niceRange } from "./chart.ts";

const d1 = new Date("2026-12-01T00:00:00Z");
const d2 = new Date("2026-12-11T00:00:00Z");

test("buildPath maps the first point bottom-left and the last top-right", () => {
  assert.equal(buildPath([{ x: d1, y: 1 }, { x: d2, y: 2 }], 200, 100, 1, 2), "M0,100L200,0");
});

test("buildPath of nothing is an empty string", () => {
  assert.equal(buildPath([], 200, 100, 0, 1), "");
});

test("buildPath with one point draws a flat line across", () => {
  assert.equal(buildPath([{ x: d1, y: 1.5 }], 200, 100, 1, 2), "M0,50L200,50");
});

test("buildPath with explicit x domain places points inside it", () => {
  const mid = new Date("2026-12-06T00:00:00Z");
  assert.equal(buildPath([{ x: mid, y: 2 }, { x: d2, y: 2 }], 200, 100, 1, 2, [d1, d2]), "M100,0L200,0");
});

test("niceRange pads and never returns equal ends", () => {
  const [a, b] = niceRange([5, 5]);
  assert.ok(a < 5 && 5 < b);
  const [c, e] = niceRange([10, 20]);
  assert.ok(c < 10 && e > 20);
  assert.deepEqual(niceRange([]), [0, 1]);
});
