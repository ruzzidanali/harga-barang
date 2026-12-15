"use client";

import { useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { buildPath, niceRange, type Point } from "@/lib/chart";
import { formatRM } from "@/lib/prices";
import { t, type Lang } from "@/lib/i18n";

gsap.registerPlugin(useGSAP);

type Row = { series: "national" | "state"; period: string; avg: number };
const W = 600;
const H = 180;
const RANGES = [3, 6, 12] as const;

export default function PriceChart({ rows, stateName, lang }: { rows: Row[]; stateName: string | null; lang: Lang }) {
  const [months, setMonths] = useState<(typeof RANGES)[number]>(6);
  const svg = useRef<SVGSVGElement>(null);

  const view = useMemo(() => {
    const all = rows.map((r) => ({ ...r, d: new Date(`${r.period}T00:00:00Z`), avg: Number(r.avg) }));
    if (all.length === 0) return null;
    const end = new Date(Math.max(...all.map((r) => r.d.getTime())));
    const start = new Date(end);
    start.setUTCMonth(start.getUTCMonth() - months);
    const inRange = all.filter((r) => r.d >= start);
    const pts = (s: Row["series"]): Point[] => inRange.filter((r) => r.series === s).map((r) => ({ x: r.d, y: r.avg }));
    const national = pts("national");
    const state = pts("state");
    const [lo, hi] = niceRange([...national, ...state].map((p) => p.y));
    const domain: [Date, Date] = [start, end];
    const last = national.at(-1);
    return {
      national: buildPath(national, W, H, lo, hi, domain),
      state: buildPath(state, W, H, lo, hi, domain),
      lo,
      hi,
      start,
      end,
      last: last?.y ?? null,
    };
  }, [rows, months]);

  useGSAP(
    () => {
      if (!svg.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      svg.current.querySelectorAll<SVGPathElement>("path[data-line]").forEach((p) => {
        const len = p.getTotalLength();
        gsap.fromTo(p, { strokeDasharray: len, strokeDashoffset: len }, { strokeDashoffset: 0, duration: 0.9, ease: "power2.out", clearProps: "strokeDasharray,strokeDashoffset" });
      });
    },
    { dependencies: [view], scope: svg },
  );

  if (!view) return <p className="text-sm text-muted">{t(lang, "noHistory")}</p>;

  const dateFmt = new Intl.DateTimeFormat(lang === "en" ? "en-MY" : "ms-MY", { month: "short", year: "2-digit", timeZone: "UTC" });

  return (
    <figure className="rounded-xl border border-rule bg-card p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <figcaption className="text-sm font-semibold">{t(lang, "priceTrend")}</figcaption>
        <div className="flex gap-1" role="group">
          {RANGES.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMonths(m)}
              aria-pressed={m === months}
              className={`rounded-full px-2.5 py-1 text-xs font-medium ${m === months ? "bg-ink text-paper" : "text-muted hover:text-ink"}`}
            >
              {t(lang, "monthsN", { n: m })}
            </button>
          ))}
        </div>
      </div>
      <div className="relative">
        <svg ref={svg} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-44 w-full overflow-visible" role="img" aria-label={t(lang, "priceTrend")}>
          {[0.25, 0.5, 0.75].map((f) => (
            <line key={f} x1="0" x2={W} y1={H * f} y2={H * f} stroke="var(--color-rule)" strokeDasharray="3 5" vectorEffect="non-scaling-stroke" />
          ))}
          {view.national && <path data-line d={view.national} fill="none" stroke="var(--color-ink)" strokeWidth="2" vectorEffect="non-scaling-stroke" />}
          {view.state && <path data-line d={view.state} fill="none" stroke="var(--color-accent)" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />}
        </svg>
        <span className="price absolute right-0 top-0 text-[10px] text-muted">{formatRM(view.hi)}</span>
        <span className="price absolute bottom-0 right-0 text-[10px] text-muted">{formatRM(view.lo)}</span>
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-muted">
        <span>{dateFmt.format(view.start)}</span>
        <span>{dateFmt.format(view.end)}</span>
      </div>
      <div className="mt-3 flex flex-wrap gap-4 text-xs">
        <span className="flex items-center gap-1.5">
          <span className="h-0.5 w-4 bg-ink" /> {t(lang, "national")}
        </span>
        {view.state && stateName && (
          <span className="flex items-center gap-1.5">
            <span className="h-0.5 w-4 bg-accent" /> {t(lang, "stateAvg")} · {stateName}
          </span>
        )}
      </div>
    </figure>
  );
}
