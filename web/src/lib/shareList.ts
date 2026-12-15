import type { ListLine } from "./list";

const MAX_LINES = 50;
const MAX_QTY = 99;

/** Compact form for a share link: "12x2.45x1" (item code x quantity). */
export function encodeList(lines: ListLine[]): string {
  return lines.map((l) => `${l.code}x${l.qty}`).join(".");
}

/** Reads a share link's list; anything malformed is skipped, never thrown. */
export function decodeList(s: string | null | undefined): ListLine[] {
  if (!s) return [];
  const out: ListLine[] = [];
  for (const part of s.slice(0, 2000).split(".")) {
    const m = /^(\d{1,9})x(\d{1,4})$/.exec(part);
    if (!m) continue;
    const code = Number(m[1]);
    const qty = Math.min(MAX_QTY, Number(m[2]));
    if (qty < 1 || out.some((l) => l.code === code)) continue;
    out.push({ code, qty });
    if (out.length === MAX_LINES) break;
  }
  return out;
}
