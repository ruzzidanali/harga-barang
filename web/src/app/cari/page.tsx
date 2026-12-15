import type { Metadata } from "next";
import Link from "next/link";
import SearchBox from "@/components/SearchBox";
import EmptyState from "@/components/EmptyState";
import Reveal from "@/components/Reveal";
import { getLang } from "@/lib/cookies";
import { searchItems } from "@/lib/db";
import { groupLabel, titleCase } from "@/lib/labels";
import { t } from "@/lib/i18n";

type Props = { searchParams: Promise<{ q?: string | string[]; kategori?: string | string[] }> };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim().slice(0, 60) ?? "";

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { q, kategori } = await searchParams;
  return { title: first(q) || first(kategori) || "Cari", robots: { index: false } };
}

export default async function SearchPage({ searchParams }: Props) {
  const lang = await getLang();
  const sp = await searchParams;
  const q = first(sp.q);
  const category = first(sp.kategori) || null;
  const results = q || category ? await searchItems(q, category) : [];
  const heading = category && !q ? groupLabel(category, lang) : q ? `${t(lang, "resultsFor")} “${q}”` : t(lang, "results");

  return (
    <div className="space-y-6">
      <SearchBox lang={lang} defaultValue={q} autoFocus={!q && !category} />
      {(q || category) && (
        <Reveal as="section" className="space-y-3">
          <h1 className="text-xl font-semibold" data-reveal>
            {heading}
          </h1>
          {results.length === 0 ? (
            <div data-reveal>
              <EmptyState title={t(lang, "noResults")} hint={t(lang, "noResultsHint")} />
            </div>
          ) : (
            <ul className="divide-y divide-rule rounded-xl border border-rule bg-card">
              {results.map((item) => (
                <li key={item.item_code} data-reveal>
                  <Link href={`/barang/${item.item_code}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-paper">
                    <span className="min-w-0">
                      <span className="block font-medium">{titleCase(item.name)}</span>
                      <span className="text-xs text-muted">
                        {item.unit} · {groupLabel(item.item_group, lang)}
                      </span>
                    </span>
                    <span aria-hidden className="text-muted">
                      →
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Reveal>
      )}
    </div>
  );
}
