import type { Metadata } from "next";
import ShoppingList from "@/components/ShoppingList";
import { getArea, getLang } from "@/lib/cookies";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: "Senarai Belanja" };

export default async function ListPage() {
  const [lang, area] = await Promise.all([getLang(), getArea()]);
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{t(lang, "list")}</h1>
        {area && (
          <p className="mt-1 text-sm text-muted">
            {t(lang, "area")}: {area.district}, {area.state}
          </p>
        )}
      </header>
      <ShoppingList lang={lang} area={area} />
    </div>
  );
}
