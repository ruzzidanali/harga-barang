import type { ListLine } from "./list";

export type AreaPrice = { item_code: number; premise_code: number; premise_name: string; price: number; price_date: string };

export type BasketResult = {
  bestShop: { premise_code: number; premise_name: string; found: number; total: number; missing: number[] } | null;
  split: { code: number; premise_code: number; premise_name: string; price: number; qty: number }[];
  splitTotal: number;
  notFound: number[];
};

const money = (n: number) => Math.round(n * 100) / 100;

/**
 * Works out (a) the single shop that has the most items on the list at the lowest total, and
 * (b) the cheapest shop for each item. Prices are the latest per shop, as returned by prices_in_area.
 */
export function computeBasket(lines: ListLine[], prices: AreaPrice[]): BasketResult {
  const codes = lines.map((l) => l.code);
  const qty = new Map(lines.map((l) => [l.code, l.qty]));
  const relevant = prices.filter((p) => qty.has(p.item_code));

  const cheapest = new Map<number, AreaPrice>();
  for (const p of relevant) {
    const c = cheapest.get(p.item_code);
    if (!c || p.price < c.price) cheapest.set(p.item_code, p);
  }
  const split = lines
    .filter((l) => cheapest.has(l.code))
    .map((l) => {
      const c = cheapest.get(l.code)!;
      return { code: l.code, premise_code: c.premise_code, premise_name: c.premise_name, price: c.price, qty: l.qty };
    });
  const splitTotal = money(split.reduce((s, x) => s + x.price * x.qty, 0));
  const notFound = codes.filter((c) => !cheapest.has(c));

  const shops = new Map<number, { name: string; items: Map<number, number> }>();
  for (const p of relevant) {
    const s = shops.get(p.premise_code) ?? { name: p.premise_name, items: new Map<number, number>() };
    const prev = s.items.get(p.item_code);
    if (prev === undefined || p.price < prev) s.items.set(p.item_code, p.price);
    shops.set(p.premise_code, s);
  }

  let bestShop: BasketResult["bestShop"] = null;
  for (const [premise_code, s] of shops) {
    const total = money([...s.items].reduce((sum, [code, price]) => sum + price * (qty.get(code) ?? 1), 0));
    const found = s.items.size;
    if (!bestShop || found > bestShop.found || (found === bestShop.found && total < bestShop.total)) {
      bestShop = { premise_code, premise_name: s.name, found, total, missing: codes.filter((c) => !s.items.has(c)) };
    }
  }

  return { bestShop, split, splitTotal, notFound };
}
