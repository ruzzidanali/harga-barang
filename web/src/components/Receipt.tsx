import { formatRM } from "@/lib/prices";

export type ReceiptLine = { label: string; sub?: string; qty?: number; price?: number; muted?: boolean };

/** A shop-receipt styled card: header, dotted rules, lines, bold total. */
export default function Receipt({ title, subtitle, lines, totalLabel, total, footer }: {
  title: string;
  subtitle?: string;
  lines: ReceiptLine[];
  totalLabel: string;
  total: number;
  footer?: React.ReactNode;
}) {
  return (
    <section className="receipt rounded-b-xl px-5 pb-5 shadow-sm" data-reveal>
      <header className="text-center">
        <h3 className="price text-base font-semibold uppercase tracking-wide">{title}</h3>
        {subtitle && <p className="mt-1 text-xs text-muted">{subtitle}</p>}
      </header>
      <div className="dotted my-4" />
      <ul className="space-y-2.5 text-sm">
        {lines.map((l, i) => (
          <li key={i} className={`flex items-baseline gap-2 ${l.muted ? "text-muted" : ""}`}>
            <span className="min-w-0 flex-1">
              <span className="block">{l.label}</span>
              {l.sub && <span className="block text-xs text-muted">{l.sub}</span>}
            </span>
            {l.price !== undefined && (
              <span className="price shrink-0 text-right">
                {l.qty && l.qty > 1 ? <span className="text-xs text-muted">{l.qty} × {formatRM(l.price)} </span> : null}
                {formatRM(l.price * (l.qty ?? 1))}
              </span>
            )}
          </li>
        ))}
      </ul>
      <div className="dotted my-4" />
      <div className="flex items-baseline justify-between">
        <span className="price font-semibold uppercase">{totalLabel}</span>
        <span className="price text-xl font-bold">{formatRM(total)}</span>
      </div>
      {footer && <div className="mt-3 text-xs text-muted">{footer}</div>}
    </section>
  );
}
