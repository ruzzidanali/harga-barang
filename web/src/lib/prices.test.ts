import { test } from "node:test";
import assert from "node:assert/strict";
import { formatRM, isOld, daysAgo } from "./prices.ts";

test("formatRM pads to two decimals", () => {
  assert.equal(formatRM(12.9), "RM 12.90");
  assert.equal(formatRM(0.5), "RM 0.50");
  assert.equal(formatRM(1234.5), "RM 1,234.50");
});

test("isOld is true only after 30 days", () => {
  assert.equal(isOld("2026-11-14", "2026-12-15"), true);
  assert.equal(isOld("2026-11-15", "2026-12-15"), false);
  assert.equal(isOld("2026-11-16", "2026-12-15"), false);
});

test("daysAgo counts calendar days", () => {
  assert.equal(daysAgo("2026-12-15", "2026-12-15"), 0);
  assert.equal(daysAgo("2026-12-01", "2026-12-15"), 14);
  assert.equal(daysAgo("2026-02-28", "2026-03-01"), 1);
});
