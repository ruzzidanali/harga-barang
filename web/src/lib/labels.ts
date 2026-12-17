import type { Lang } from "./i18n";

/** "AYAM BERSIH - STANDARD" → "Ayam Bersih - Standard"; "5KG" → "5kg". */
export function titleCase(s: string | null | undefined): string {
  if (!s) return "";
  return s
    .toLowerCase()
    .split(/(\s+)/)
    // capitalise the first letter, also after an opening bracket or quote; "5kg" stays as is
    .map((w) => (/^\d/.test(w) ? w : w.replace(/^([^a-z0-9]*)([a-z])/, (_, lead: string, c: string) => lead + c.toUpperCase())))
    .join("");
}

// English names for PriceCatcher's item groups. Anything not listed is shown title-cased.
const GROUPS_EN: Record<string, string> = {
  "BARANGAN SEGAR": "Fresh produce",
  "BARANGAN KERING": "Dry goods",
  "BARANGAN BERBUNGKUS": "Packaged goods",
  "MINUMAN": "Drinks",
  "BARANGAN KEDAI SERBANEKA": "Convenience store items",
  "BARANGAN KEBERSIHAN": "Household & hygiene",
  "PRODUK KEBERSIHAN": "Household & hygiene",
  "SUSU DAN BARANGAN BAYI": "Milk & baby items",
  "BARANGAN BAYI": "Baby items",
  "BARANGAN BERMUSIM": "Seasonal items",
};

export function groupLabel(group: string | null | undefined, lang: Lang): string {
  if (!group) return lang === "en" ? "Other" : "Lain-lain";
  if (lang === "en") return GROUPS_EN[group.toUpperCase()] ?? titleCase(group);
  return titleCase(group);
}
