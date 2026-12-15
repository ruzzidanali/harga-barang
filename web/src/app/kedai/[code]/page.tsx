import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import PriceTag from "@/components/PriceTag";
import EmptyState from "@/components/EmptyState";
import Reveal from "@/components/Reveal";
import { getLang } from "@/lib/cookies";
import { shop as getShop, shopPrices, type ShopPrice } from "@/lib/db";
import { groupLabel, titleCase } from "@/lib/labels";
import { mapsUrl } from "@/lib/maps";
import { todayKL } from "@/lib/prices";
import { t } from "@/lib/i18n";

type Props = { params: Promise<{ code: string }> };

const parseCode = (raw: string) => (/^\d{1,9}$/.test(raw) ? Number(raw) : null);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const code = parseCode((await params).code);
  const s = code === null ? null : await getShop(code);
  return { title: s ? titleCase(s.name) : "Kedai" };
}

export default async function ShopPage({ params }: Props) {
  const code = parseCode((await params).code);
  if (code === null) notFound();
  const [lang, s] = await Promise.all([getLang(), getShop(code)]);
  if (!s) notFound();
  const prices = await shopPrices(code);
  const today = todayKL();

  const groups = new Map<string, ShopPrice[]>();
  for (const p of prices) {
    const g = p.item_group ?? "";
    groups.set(g, [...(groups.get(g) ?? []), p]);
  }

  return (
    <Reveal className="space-y-6">
      <header data-reveal>
        <p className="text-xs font-medium uppercase tracking-wider text-accent">{titleCase(s.premise_type)}</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">{titleCase(s.name)}</h1>
        {s.address && <p className="mt-2 text-sm text-muted">{titleCase(s.address)}</p>}
        <p className="mt-1 text-sm text-muted">
          {s.district}, {s.state}
        </p>
        <a
          href={mapsUrl(s.name, s.address)}
          target="_blank"
          rel="noreferrer"
          className="mt-4 inline-flex rounded-xl border border-accent bg-accent-soft px-4 py-2.5 text-sm font-semibold text-accent hover:bg-accent hover:text-white"
        >
          📍 {t(lang, "openMaps")}
        </a>
      </header>

      <section aria-labelledby="shop-items" className="space-y-4">
        <h2 id="shop-items" className="text-sm font-semibold uppercase tracking-wider text-muted" data-reveal>
          {t(lang, "itemsAtShop")} · {prices.length} {t(lang, "items")}
        </h2>
        {prices.length === 0 ? (
          <div data-reveal>
            <EmptyState title={t(lang, "noItemsAtShop")} />
          </div>
        ) : (
          [...groups.entries()].map(([group, list]) => (
            <div key={group} className="space-y-2">
              <h3 className="text-xs font-semibold text-accent" data-reveal>
                {groupLabel(group || null, lang)}
              </h3>
              <ul className="divide-y divide-rule rounded-xl border border-rule bg-card">
                {list.map((p) => (
                  <li key={p.item_code} data-reveal>
                    <Link href={`/barang/${p.item_code}`} className="flex items-center gap-3 px-4 py-3 hover:bg-paper">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{titleCase(p.name)}</span>
                        <span className="text-xs text-muted">{p.unit}</span>
                      </span>
                      <PriceTag price={Number(p.price)} date={p.price_date} today={today} lang={lang} />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </section>
    </Reveal>
  );
}
