import type { Metadata } from "next";
import Link from "next/link";
import SearchBox from "@/components/SearchBox";
import EmptyState from "@/components/EmptyState";
import Reveal from "@/components/Reveal";
import AreaPicker from "@/components/AreaPicker";
import { getArea, getLang } from "@/lib/cookies";
import { listDistricts, searchItems, searchItemsInArea, type AreaItem, type Item } from "@/lib/db";
import { groupLabel, titleCase } from "@/lib/labels";
import { formatRM } from "@/lib/prices";
import { t, type Lang } from "@/lib/i18n";

type Props = { searchParams: Promise<{ q?: string | string[]; kategori?: string | string[] }> };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim().slice(0, 60) ?? "";

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { q, kategori } = await searchParams;
  return { title: first(q) || first(kategori) || "Cari", robots: { index: false } };
}

function ItemRow({ item, lang, local }: { item: Item | AreaItem; lang: Lang; local?: { count: number; min: number | null } }) {
  return (
    <li data-reveal>
      <Link href={`/barang/${item.item_code}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-paper">
        <span className="min-w-0">
          <span className="block font-medium">{titleCase(item.name)}</span>
          <span className="text-xs text-muted">
            {item.unit} · {groupLabel(item.item_group, lang)}
          </span>
        </span>
        {local && local.count > 0 && local.min !== null ? (
          <span className="shrink-0 text-right">
            <span className="block text-[11px] text-muted">{t(lang, "fromPrice")}</span>
            <span className="price block font-semibold text-accent">{formatRM(Number(local.min))}</span>
            <span className="block text-[11px] text-muted">{t(lang, "shopsN", { n: local.count })}</span>
          </span>
        ) : (
          <span aria-hidden className="text-muted">
            →
          </span>
        )}
      </Link>
    </li>
  );
}

export default async function SearchPage({ searchParams }: Props) {
  const [lang, area] = await Promise.all([getLang(), getArea()]);
  const sp = await searchParams;
  const q = first(sp.q);
  const category = first(sp.kategori) || null;
  const searching = Boolean(q || category);
  const heading = category && !q ? groupLabel(category, lang) : q ? `${t(lang, "resultsFor")} “${q}”` : t(lang, "results");

  // With an area chosen, split results into items sold there (cheapest local price first in list order)
  // and items with no record there, so nobody has to open items one by one to find out.
  const [inArea, plain, districts] = await Promise.all([
    searching && area ? searchItemsInArea(q, category, area) : Promise.resolve([] as AreaItem[]),
    searching && !area ? searchItems(q, category) : Promise.resolve([] as Item[]),
    area ? Promise.resolve([]) : listDistricts(),
  ]);
  const sold = inArea.filter((i) => i.shop_count > 0);
  const notSold = inArea.filter((i) => i.shop_count === 0);
  const total = area ? inArea.length : plain.length;

  return (
    <div className="space-y-6">
      <SearchBox lang={lang} defaultValue={q} autoFocus={!searching} />
      {searching && (
        <Reveal as="section" className="space-y-4">
          <h1 className="text-xl font-semibold" data-reveal>
            {heading}
          </h1>

          {total === 0 ? (
            <div data-reveal>
              <EmptyState title={t(lang, "noResults")} hint={t(lang, "noResultsHint")} />
            </div>
          ) : !area ? (
            <>
              <div className="flex flex-col items-start gap-3 rounded-xl bg-accent-soft p-4 sm:flex-row sm:items-center" data-reveal>
                <p className="flex-1 text-sm">{t(lang, "pickAreaFirst")}</p>
                <AreaPicker area={null} districts={districts} lang={lang} variant="button" />
              </div>
              <ul className="divide-y divide-rule rounded-xl border border-rule bg-card">
                {plain.map((item) => (
                  <ItemRow key={item.item_code} item={item} lang={lang} />
                ))}
              </ul>
            </>
          ) : (
            <>
              <h2 className="text-sm font-semibold uppercase tracking-wider text-muted" data-reveal>
                {t(lang, "soldIn", { district: area.district })} · {sold.length}
              </h2>
              {sold.length === 0 ? (
                <div data-reveal>
                  <EmptyState title={t(lang, "noneSoldIn", { district: area.district })} hint={t(lang, "changeArea")} />
                </div>
              ) : (
                <ul className="divide-y divide-rule rounded-xl border border-rule bg-card">
                  {sold.map((item) => (
                    <ItemRow key={item.item_code} item={item} lang={lang} local={{ count: item.shop_count, min: item.min_price }} />
                  ))}
                </ul>
              )}

              {notSold.length > 0 && (
                <details className="group rounded-xl border border-dashed border-rule" data-reveal>
                  <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm text-muted">
                    <span>
                      {t(lang, "notSoldIn", { district: area.district })} ({notSold.length})
                    </span>
                    <span aria-hidden className="transition-transform group-open:rotate-180">
                      ▾
                    </span>
                  </summary>
                  <p className="px-4 pb-2 text-xs text-muted">{t(lang, "notSoldHint", { district: area.district })}</p>
                  <ul className="divide-y divide-rule border-t border-rule opacity-75">
                    {notSold.map((item) => (
                      <ItemRow key={item.item_code} item={item} lang={lang} />
                    ))}
                  </ul>
                </details>
              )}
            </>
          )}
        </Reveal>
      )}
    </div>
  );
}
