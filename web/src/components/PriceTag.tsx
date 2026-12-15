import { formatRM, isOld, daysAgo } from "@/lib/prices";
import { t, type Lang } from "@/lib/i18n";

/** Price with the day it was recorded; anything older than 30 days is greyed and labelled. */
export default function PriceTag({ price, date, today, lang, big = false }: { price: number; date: string; today: string; lang: Lang; big?: boolean }) {
  const old = isOld(date, today);
  const n = daysAgo(date, today);
  return (
    <div className={`text-right ${old ? "text-muted" : ""}`}>
      <div className={`price font-semibold ${big ? "text-xl" : "text-base"}`}>{formatRM(price)}</div>
      <div className="text-[11px] text-muted" title={old ? t(lang, "oldHint") : undefined}>
        {n <= 0 ? t(lang, "today") : t(lang, "daysAgo", { n })}
        {old && <span className="ml-1 rounded bg-rule/60 px-1 py-px font-medium uppercase tracking-wide">{t(lang, "old")}</span>}
      </div>
    </div>
  );
}
