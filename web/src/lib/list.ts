// The shopping list lives only on this device, in localStorage.
export type ListLine = { code: number; qty: number };

const KEY = "hb_list";
const MAX_LINES = 50;
const MAX_QTY = 99;
export const LIST_EVENT = "hb-list";

function valid(lines: unknown): ListLine[] {
  if (!Array.isArray(lines)) return [];
  const out: ListLine[] = [];
  for (const l of lines) {
    if (!l || typeof l !== "object") continue;
    const { code, qty } = l as { code: unknown; qty: unknown };
    if (typeof code !== "number" || !Number.isInteger(code) || code < 0) continue;
    if (typeof qty !== "number" || !Number.isFinite(qty) || qty < 1) continue;
    if (out.some((o) => o.code === code)) continue;
    out.push({ code, qty: Math.min(MAX_QTY, Math.floor(qty)) });
    if (out.length === MAX_LINES) break;
  }
  return out;
}

/** The stored list as a string, for useSyncExternalStore: the same string until the list changes. */
export function listSnapshot(): string {
  try {
    return localStorage.getItem(KEY) ?? "[]";
  } catch {
    return "[]";
  }
}

export function getList(): ListLine[] {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? valid(JSON.parse(raw)) : [];
  } catch {
    return [];
  }
}

function save(lines: ListLine[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(valid(lines)));
  } catch {
    // storage full or blocked: the list just isn't kept
  }
  if (typeof window !== "undefined" && typeof window.dispatchEvent === "function") {
    window.dispatchEvent(new Event(LIST_EVENT));
  }
}

export function addToList(code: number): void {
  const lines = getList();
  const line = lines.find((l) => l.code === code);
  if (line) line.qty = Math.min(MAX_QTY, line.qty + 1);
  else lines.push({ code, qty: 1 });
  save(lines);
}

export function setQty(code: number, qty: number): void {
  const q = Math.min(MAX_QTY, Math.floor(qty));
  const lines = getList().filter((l) => l.code !== code || q > 0);
  const line = lines.find((l) => l.code === code);
  if (line) line.qty = q;
  else if (q > 0) lines.push({ code, qty: q });
  save(lines);
}

export function replaceList(lines: ListLine[]): void {
  save(lines);
}

export function clearList(): void {
  save([]);
}
