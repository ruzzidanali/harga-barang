import SearchBox from "@/components/SearchBox";
import CategoryTiles from "@/components/CategoryTiles";
import Movers from "@/components/Movers";
import Reveal from "@/components/Reveal";
import AreaPicker from "@/components/AreaPicker";
import { getArea, getLang } from "@/lib/cookies";
import { listCategories, listDistricts, movers as getMovers } from "@/lib/db";
import { t } from "@/lib/i18n";

export default async function Home() {
  const [lang, area] = await Promise.all([getLang(), getArea()]);
  const [categories, movers, districts] = await Promise.all([listCategories(), getMovers(), listDistricts()]);

  return (
    <Reveal className="space-y-10">
      <section className="pt-4" data-reveal>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{t(lang, "tagline")}</h1>
        <p className="mt-2 text-muted">{t(lang, "intro")}</p>
        <div className="mt-6">
          <SearchBox lang={lang} />
        </div>
        {!area && (
          <div className="mt-4 flex flex-col items-start gap-3 rounded-xl bg-accent-soft p-4 sm:flex-row sm:items-center">
            <p className="flex-1 text-sm">{t(lang, "pickAreaFirst")}</p>
            <AreaPicker area={null} districts={districts} lang={lang} variant="button" />
          </div>
        )}
      </section>

      <section aria-labelledby="movers-title">
        <h2 id="movers-title" className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted" data-reveal>
          {t(lang, "movers")}
        </h2>
        <Movers movers={movers} lang={lang} />
      </section>

      <section aria-labelledby="cat-title">
        <h2 id="cat-title" className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted" data-reveal>
          {t(lang, "categories")}
        </h2>
        {categories.length === 0 ? <p className="text-sm text-muted">{t(lang, "noData")}</p> : <CategoryTiles categories={categories} lang={lang} />}
      </section>
    </Reveal>
  );
}
