import { test } from "node:test";
import assert from "node:assert/strict";
import { encodeList, decodeList } from "./shareList.ts";

test("decodeList keeps good parts and drops bad ones", () => {
  assert.deepEqual(decodeList("12x2.abc.45x1.7x0"), [
    { code: 12, qty: 2 },
    { code: 45, qty: 1 },
  ]);
});

test("decodeList of nothing is empty", () => {
  assert.deepEqual(decodeList(""), []);
  assert.deepEqual(decodeList(null), []);
});

test("decodeList caps quantity at 99 and lines at 50, and drops duplicates", () => {
  assert.deepEqual(decodeList("5x500"), [{ code: 5, qty: 99 }]);
  const many = Array.from({ length: 80 }, (_, i) => `${i + 1}x1`).join(".");
  assert.equal(decodeList(many).length, 50);
  assert.deepEqual(decodeList("5x1.5x3"), [{ code: 5, qty: 1 }]);
});

test("encode then decode round-trips", () => {
  const lines = [
    { code: 12, qty: 2 },
    { code: 45, qty: 1 },
  ];
  assert.equal(encodeList(lines), "12x2.45x1");
  assert.deepEqual(decodeList(encodeList(lines)), lines);
});
