import Link from "next/link";
import type { Mover } from "@/lib/db";
import { formatRM } from "@/lib/prices";
import { titleCase } from "@/lib/labels";
import { t, type Lang } from "@/lib/i18n";

export default function Movers({ movers, lang }: { movers: Mover[]; lang: Lang }) {
  if (movers.length === 0) return <p className="text-sm text-muted">{t(lang, "moversEmpty")}</p>;
  return (
    <ul className="divide-y divide-rule rounded-xl border border-rule bg-card">
      {movers.map((m) => {
        const up = m.change_pct > 0;
        return (
          <li key={m.item_code} data-reveal>
            <Link href={`/barang/${m.item_code}`} className="flex items-center gap-3 px-4 py-3 hover:bg-paper">
              <span
                className={`price w-16 shrink-0 rounded-md px-2 py-1 text-center text-xs font-semibold ${up ? "bg-rise-soft text-rise" : "bg-accent-soft text-accent"}`}
                aria-label={`${up ? t(lang, "up") : t(lang, "down")} ${Math.abs(m.change_pct)}%`}
              >
                {up ? "▲" : "▼"} {Math.abs(m.change_pct).toFixed(1)}%
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{titleCase(m.name)}</span>
                <span className="text-xs text-muted">{m.unit}</span>
              </span>
              <span className="price text-sm text-muted">
                {formatRM(m.prev_avg)} → <span className="text-ink">{formatRM(m.curr_avg)}</span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
