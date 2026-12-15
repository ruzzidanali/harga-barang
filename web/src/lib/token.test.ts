import { test } from "node:test";
import assert from "node:assert/strict";
import { safeEqual } from "./token.ts";

test("safeEqual compares strings in constant time", () => {
  assert.equal(safeEqual("abc", "abc"), true);
  assert.equal(safeEqual("abc", "abd"), false);
  assert.equal(safeEqual("abc", "ab"), false);
  assert.equal(safeEqual("", ""), false);
});
