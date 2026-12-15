"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import Receipt from "./Receipt";
import EmptyState from "./EmptyState";
import Reveal from "./Reveal";
import { clearList, getList, LIST_EVENT, listSnapshot, replaceList, setQty, type ListLine } from "@/lib/list";
import { computeBasket, type AreaPrice } from "@/lib/basket";
import { decodeList, encodeList } from "@/lib/shareList";
import { titleCase } from "@/lib/labels";
import { t, type Lang } from "@/lib/i18n";
import type { Area } from "@/lib/area";

type Item = { item_code: number; name: string; unit: string | null };

function subscribe(onChange: () => void) {
  window.addEventListener(LIST_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(LIST_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

type Result = { key: string; items: Map<number, Item>; prices: AreaPrice[]; error: boolean };

export default function ShoppingList({ lang, area }: { lang: Lang; area: Area | null }) {
  // The list lives in localStorage; null while rendering on the server.
  const raw = useSyncExternalStore(subscribe, listSnapshot, () => null);
  const lines = useMemo<ListLine[] | null>(() => (raw === null ? null : getList()), [raw]);
  const [result, setResult] = useState<Result | null>(null);
  const [shared, setShared] = useState<ListLine[] | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // A list that arrived in a share link (?s=): import it straight away into an empty list, otherwise ask first.
  useEffect(() => {
    const incoming = decodeList(new URLSearchParams(window.location.search).get("s"));
    if (incoming.length === 0) return;
    window.history.replaceState(null, "", window.location.pathname);
    if (getList().length === 0) {
      replaceList(incoming);
    } else {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-off read of the share link on arrival
      setShared(incoming);
    }
  }, []);

  const codesKey = useMemo(() => (lines ?? []).map((l) => l.code).sort((a, b) => a - b).join(","), [lines]);
  const state = area?.state;
  const district = area?.district;
  const requestKey = codesKey && state && district ? `${codesKey}|${state}|${district}` : "";

  useEffect(() => {
    if (!requestKey || !state || !district) return;
    const ctrl = new AbortController();
    const qs = new URLSearchParams({ codes: codesKey, state, district });
    fetch(`/api/prices?${qs}`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data: { items: Item[]; prices: AreaPrice[] }) =>
        setResult({ key: requestKey, items: new Map(data.items.map((i) => [i.item_code, i])), prices: data.prices, error: false }),
      )
      .catch((e) => {
        if ((e as Error).name !== "AbortError") setResult({ key: requestKey, items: new Map(), prices: [], error: true });
      });
    return () => ctrl.abort();
  }, [requestKey, codesKey, state, district]);

  const current = result && result.key === requestKey ? result : null;
  const items = useMemo(() => current?.items ?? result?.items ?? new Map<number, Item>(), [current, result]);
  const prices = useMemo(() => current?.prices ?? [], [current]);
  const status: "idle" | "loading" | "error" = !requestKey ? "idle" : !current ? "loading" : current.error ? "error" : "idle";

  const basket = useMemo(() => computeBasket(lines ?? [], prices), [lines, prices]);
  const name = useCallback((code: number) => {
    const i = items.get(code);
    return i ? `${titleCase(i.name)}${i.unit ? ` (${i.unit})` : ""}` : `#${code}`;
  }, [items]);

  const share = async () => {
    const url = `${window.location.origin}/senarai?s=${encodeList(lines ?? [])}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: t(lang, "list"), url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setToast(t(lang, "copied"));
      window.setTimeout(() => setToast(null), 2000);
    } catch {
      // user cancelled the share sheet
    }
  };

  if (lines === null) return <p className="text-sm text-muted">{t(lang, "loading")}</p>;

  return (
    <div className="space-y-6">
      {shared && (
        <div className="flex flex-col gap-3 rounded-xl bg-accent-soft p-4 text-sm sm:flex-row sm:items-center">
          <p className="flex-1">{t(lang, "importList")}</p>
          <div className="flex gap-2">
            <button type="button" className="rounded-lg px-3 py-2 text-muted" onClick={() => setShared(null)}>
              {t(lang, "cancel")}
            </button>
            <button
              type="button"
              className="rounded-lg bg-ink px-3 py-2 font-semibold text-paper"
              onClick={() => {
                replaceList(shared);
                setShared(null);
              }}
            >
              {t(lang, "replace")}
            </button>
          </div>
        </div>
      )}

      {lines.length === 0 ? (
        <EmptyState title={t(lang, "listEmpty")} hint={t(lang, "listEmptyHint")}>
          <Link href="/cari" className="font-semibold text-accent underline-offset-2 hover:underline">
            {t(lang, "searchButton")} →
          </Link>
        </EmptyState>
      ) : (
        <>
          <ul className="divide-y divide-rule rounded-xl border border-rule bg-card">
            {lines.map((l) => (
              <li key={l.code} className="flex items-center gap-3 px-4 py-3">
                <Link href={`/barang/${l.code}`} className="min-w-0 flex-1 truncate font-medium hover:text-accent">
                  {name(l.code)}
                </Link>
                <div className="flex items-center rounded-full border border-rule">
                  <button type="button" aria-label="−" className="h-8 w-8 text-lg" onClick={() => setQty(l.code, l.qty - 1)}>
                    −
                  </button>
                  <span className="price w-6 text-center text-sm">{l.qty}</span>
                  <button type="button" aria-label="+" className="h-8 w-8 text-lg" onClick={() => setQty(l.code, l.qty + 1)}>
                    +
                  </button>
                </div>
              </li>
            ))}
          </ul>

          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={share} className="rounded-xl bg-ink px-4 py-2.5 text-sm font-semibold text-paper hover:bg-accent">
              ↗ {t(lang, "share")}
            </button>
            <button type="button" onClick={() => clearList()} className="rounded-xl px-4 py-2.5 text-sm text-muted hover:text-rise">
              {t(lang, "clear")}
            </button>
            {toast && (
              <span role="status" className="self-center text-sm text-accent">
                {toast}
              </span>
            )}
          </div>

          {!area ? (
            <p className="text-sm text-muted">{t(lang, "pickAreaFirst")}</p>
          ) : status === "error" ? (
            <p className="text-sm text-rise">{t(lang, "error")}</p>
          ) : status === "loading" && prices.length === 0 ? (
            <p className="text-sm text-muted">{t(lang, "loading")}</p>
          ) : basket.bestShop === null ? (
            <EmptyState title={`${t(lang, "notFoundInArea")} · ${area.district}`} />
          ) : (
            <Reveal className="grid gap-6 sm:grid-cols-2">
              <Receipt
                title={titleCase(basket.bestShop.premise_name)}
                subtitle={`${t(lang, "bestShop")} · ${basket.bestShop.found}/${lines.length} ${t(lang, "items")}`}
                lines={[
                  ...lines
                    .filter((l) => !basket.bestShop!.missing.includes(l.code))
                    .map((l) => ({
                      label: name(l.code),
                      qty: l.qty,
                      price: prices.filter((p) => p.premise_code === basket.bestShop!.premise_code && p.item_code === l.code).reduce((m, p) => Math.min(m, p.price), Infinity),
                    })),
                  ...basket.bestShop.missing.map((c) => ({ label: name(c), sub: t(lang, "missing"), muted: true })),
                ]}
                totalLabel={t(lang, "total")}
                total={basket.bestShop.total}
                footer={t(lang, "bestShopHint")}
              />
              <Receipt
                title={t(lang, "splitTitle")}
                subtitle={t(lang, "splitHint")}
                lines={[
                  ...basket.split.map((s) => ({ label: name(s.code), sub: titleCase(s.premise_name), qty: s.qty, price: s.price })),
                  ...basket.notFound.map((c) => ({ label: name(c), sub: t(lang, "notFoundInArea"), muted: true })),
                ]}
                totalLabel={t(lang, "total")}
                total={basket.splitTotal}
              />
            </Reveal>
          )}
        </>
      )}
    </div>
  );
}
