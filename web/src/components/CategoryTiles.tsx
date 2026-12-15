import Link from "next/link";
import type { Category } from "@/lib/db";
import { groupLabel } from "@/lib/labels";
import { t, type Lang } from "@/lib/i18n";

export default function CategoryTiles({ categories, lang }: { categories: Category[]; lang: Lang }) {
  if (categories.length === 0) return null;
  return (
    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {categories.map((c) => (
        <li key={c.item_group} data-reveal>
          <Link
            href={`/cari?kategori=${encodeURIComponent(c.item_group)}`}
            className="flex h-full flex-col justify-between rounded-xl border border-rule bg-card px-4 py-3 transition-colors hover:border-accent"
          >
            <span className="font-medium leading-snug">{groupLabel(c.item_group, lang)}</span>
            <span className="mt-1 text-xs text-muted">
              {c.item_count} {t(lang, "items")}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
