import Link from "next/link";
import PriceTag from "./PriceTag";
import { titleCase } from "@/lib/labels";
import type { Lang } from "@/lib/i18n";

type Props = {
  rank: number;
  premiseCode: number;
  name: string;
  type: string | null;
  address: string | null;
  price: number;
  date: string;
  today: string;
  lang: Lang;
};

export default function ShopRow({ rank, premiseCode, name, type, address, price, date, today, lang }: Props) {
  return (
    <li data-reveal>
      <Link href={`/kedai/${premiseCode}`} className="flex items-center gap-3 px-4 py-3 hover:bg-paper">
        <span className={`price w-6 shrink-0 text-center text-sm ${rank === 1 ? "font-bold text-accent" : "text-muted"}`}>{rank}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{titleCase(name)}</span>
          <span className="block truncate text-xs text-muted">
            {titleCase(type)}
            {address ? ` · ${titleCase(address)}` : ""}
          </span>
        </span>
        <PriceTag price={price} date={date} today={today} lang={lang} />
      </Link>
    </li>
  );
}
