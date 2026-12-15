import { t, type Lang } from "@/lib/i18n";

/** A plain GET form, so search works even before JavaScript loads. */
export default function SearchBox({ lang, defaultValue = "", autoFocus = false }: { lang: Lang; defaultValue?: string; autoFocus?: boolean }) {
  return (
    <form action="/cari" method="get" role="search" className="flex gap-2">
      <label htmlFor="q" className="sr-only">
        {t(lang, "searchPlaceholder")}
      </label>
      <input
        id="q"
        name="q"
        type="search"
        defaultValue={defaultValue}
        autoFocus={autoFocus}
        maxLength={60}
        autoComplete="off"
        placeholder={t(lang, "searchPlaceholder")}
        className="min-w-0 flex-1 rounded-xl border border-rule bg-card px-4 py-3 text-base shadow-sm outline-none placeholder:text-muted focus:border-accent"
      />
      <button type="submit" className="rounded-xl bg-ink px-5 py-3 font-semibold text-paper transition-colors hover:bg-accent">
        {t(lang, "searchButton")}
      </button>
    </form>
  );
}
