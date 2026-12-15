import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PriceChart from "@/components/PriceChart";
import ShopRow from "@/components/ShopRow";
import AddToListButton from "@/components/AddToListButton";
import AreaPicker from "@/components/AreaPicker";
import EmptyState from "@/components/EmptyState";
import CountUp from "@/components/CountUp";
import Reveal from "@/components/Reveal";
import { getArea, getLang } from "@/lib/cookies";
import { itemDetail, itemHistory, listDistricts, pricesInArea } from "@/lib/db";
import { groupLabel, titleCase } from "@/lib/labels";
import { todayKL } from "@/lib/prices";
import { t } from "@/lib/i18n";

type Props = { params: Promise<{ code: string }> };

function parseCode(raw: string): number | null {
  return /^\d{1,9}$/.test(raw) ? Number(raw) : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const code = parseCode((await params).code);
  const item = code === null ? null : await itemDetail(code);
  return { title: item ? `${titleCase(item.name)} (${item.unit ?? ""})` : "Barang" };
}

export default async function ItemPage({ params }: Props) {
  const code = parseCode((await params).code);
  if (code === null) notFound();
  const [lang, area, item] = await Promise.all([getLang(), getArea(), itemDetail(code)]);
  if (!item) notFound();

  const [prices, history, districts] = await Promise.all([
    area ? pricesInArea([code], area) : Promise.resolve([]),
    itemHistory(code, area?.state ?? "", 12),
    area ? Promise.resolve([]) : listDistricts(),
  ]);
  const today = todayKL();
  const values = prices.map((p) => Number(p.price));
  const stats = values.length
    ? { min: Math.min(...values), avg: values.reduce((a, b) => a + b, 0) / values.length, max: Math.max(...values) }
    : null;

  return (
    <Reveal className="space-y-6">
      <header data-reveal>
        <p className="text-xs font-medium uppercase tracking-wider text-accent">{groupLabel(item.item_group, lang)}</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">{titleCase(item.name)}</h1>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          {item.unit && <span className="rounded-full border border-rule px-3 py-1 text-sm">{item.unit}</span>}
          <AddToListButton code={item.item_code} lang={lang} />
        </div>
      </header>

      {!area ? (
        <div data-reveal>
          <EmptyState title={t(lang, "pickAreaFirst")}>
            <AreaPicker area={null} districts={districts} lang={lang} variant="button" />
          </EmptyState>
        </div>
      ) : (
        <>
          {stats && (
            <dl className="grid grid-cols-3 gap-2" data-reveal>
              {[
                ["cheapest", stats.min, "text-accent"],
                ["average", stats.avg, ""],
                ["highest", stats.max, "text-rise"],
              ].map(([k, v, cls]) => (
                <div key={k as string} className="rounded-xl border border-rule bg-card px-3 py-3">
                  <dt className="text-[11px] uppercase tracking-wide text-muted">{t(lang, k as string)}</dt>
                  <dd className={`mt-1 text-lg font-semibold ${cls}`}>
                    <CountUp value={v as number} />
                  </dd>
                </div>
              ))}
            </dl>
          )}

          <section aria-labelledby="shops-title" className="space-y-3">
            <h2 id="shops-title" className="text-sm font-semibold uppercase tracking-wider text-muted" data-reveal>
              {t(lang, "shopsIn")} {area.district}
              {prices.length > 0 && <span className="ml-2 normal-case tracking-normal">· {prices.length} {t(lang, "shops")}</span>}
            </h2>
            {prices.length === 0 ? (
              <div data-reveal>
                <EmptyState title={`${t(lang, "noShopsIn")} ${area.district}`} hint={t(lang, "changeArea")} />
              </div>
            ) : (
              <ol className="divide-y divide-rule rounded-xl border border-rule bg-card">
                {prices.map((p, i) => (
                  <ShopRow
                    key={p.premise_code}
                    rank={i + 1}
                    premiseCode={p.premise_code}
                    name={p.premise_name}
                    type={p.premise_type}
                    address={p.address}
                    price={Number(p.price)}
                    date={p.price_date}
                    today={today}
                    lang={lang}
                  />
                ))}
              </ol>
            )}
          </section>
        </>
      )}

      <div data-reveal>
        <PriceChart rows={history} stateName={area?.state ?? null} lang={lang} />
      </div>
    </Reveal>
  );
}
