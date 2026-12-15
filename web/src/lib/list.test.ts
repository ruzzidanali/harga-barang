import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

const store = new Map<string, string>();
(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
};

const { getList, addToList, setQty, clearList, replaceList, listSnapshot } = await import("./list.ts");

beforeEach(() => store.clear());

test("adding twice increases the quantity", () => {
  addToList(12);
  addToList(12);
  assert.deepEqual(getList(), [{ code: 12, qty: 2 }]);
});

test("setQty to zero removes the line", () => {
  addToList(12);
  addToList(45);
  setQty(12, 0);
  assert.deepEqual(getList(), [{ code: 45, qty: 1 }]);
});

test("corrupt storage reads as an empty list", () => {
  store.set("hb_list", "not json");
  assert.deepEqual(getList(), []);
  store.set("hb_list", JSON.stringify([{ code: "x", qty: 2 }, { code: 3, qty: 2 }]));
  assert.deepEqual(getList(), [{ code: 3, qty: 2 }]);
});

test("replaceList and clearList", () => {
  replaceList([{ code: 1, qty: 3 }]);
  assert.deepEqual(getList(), [{ code: 1, qty: 3 }]);
  clearList();
  assert.deepEqual(getList(), []);
});

test("quantity is capped at 99", () => {
  setQty(7, 500);
  assert.deepEqual(getList(), [{ code: 7, qty: 99 }]);
});

test("listSnapshot changes exactly when the list changes", () => {
  assert.equal(listSnapshot(), "[]");
  addToList(4);
  const a = listSnapshot();
  assert.notEqual(a, "[]");
  assert.equal(listSnapshot(), a);
  setQty(4, 0);
  assert.equal(listSnapshot(), "[]");
});
