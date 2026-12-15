import { test } from "node:test";
import assert from "node:assert/strict";
import { computeBasket, type AreaPrice } from "./basket.ts";

const p = (item_code: number, premise_code: number, price: number): AreaPrice => ({
  item_code,
  premise_code,
  premise_name: `Shop ${premise_code}`,
  price,
  price_date: "2026-12-10",
});

test("best shop is the one with the most items, then the lowest total", () => {
  const prices = [p(1, 100, 6), p(2, 100, 4), p(1, 200, 3)];
  const r = computeBasket([{ code: 1, qty: 1 }, { code: 2, qty: 1 }], prices);
  assert.equal(r.bestShop?.premise_code, 100);
  assert.equal(r.bestShop?.found, 2);
  assert.equal(r.bestShop?.total, 10);
  assert.deepEqual(r.bestShop?.missing, []);
});

test("among shops with the same number of items, the cheaper total wins", () => {
  const prices = [p(1, 100, 6), p(1, 200, 5)];
  assert.equal(computeBasket([{ code: 1, qty: 2 }], prices).bestShop?.total, 10);
});

test("split picks the cheapest shop per item and multiplies by quantity", () => {
  const prices = [p(1, 100, 6), p(2, 100, 4), p(1, 200, 3)];
  const r = computeBasket([{ code: 1, qty: 2 }, { code: 2, qty: 1 }], prices);
  assert.deepEqual(
    r.split.map((s) => [s.code, s.premise_code, s.qty]),
    [
      [1, 200, 2],
      [2, 100, 1],
    ],
  );
  assert.equal(r.splitTotal, 10);
});

test("items with no price in the area are listed as not found", () => {
  const r = computeBasket([{ code: 1, qty: 1 }, { code: 9, qty: 1 }], [p(1, 100, 2)]);
  assert.deepEqual(r.notFound, [9]);
  assert.deepEqual(r.bestShop?.missing, [9]);
});

test("empty list or no prices gives no best shop", () => {
  assert.deepEqual(computeBasket([], []), { bestShop: null, split: [], splitTotal: 0, notFound: [] });
  assert.equal(computeBasket([{ code: 1, qty: 1 }], []).bestShop, null);
});

test("totals avoid floating point noise", () => {
  const r = computeBasket([{ code: 1, qty: 3 }], [p(1, 100, 0.1)]);
  assert.equal(r.splitTotal, 0.3);
});
