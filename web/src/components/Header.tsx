import Link from "next/link";
import type { Area } from "@/lib/area";
import { t, type Lang } from "@/lib/i18n";
import AreaPicker from "./AreaPicker";
import LangToggle from "./LangToggle";
import { LogoMark } from "./Logo";

export default function Header({ lang, area, districts }: { lang: Lang; area: Area | null; districts: Area[] }) {
  return (
    <header className="sticky top-0 z-30 border-b border-rule bg-paper/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-3xl items-center gap-3 px-4">
        <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
          <LogoMark />
          <span className="hidden sm:inline">{t(lang, "appName")}</span>
        </Link>
        <nav className="ml-2 hidden gap-4 text-sm text-muted md:flex" aria-label="Utama">
          <Link href="/senarai" className="hover:text-ink">
            {t(lang, "list")}
          </Link>
          <Link href="/tentang" className="hover:text-ink">
            {t(lang, "about")}
          </Link>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <AreaPicker area={area} districts={districts} lang={lang} />
          <LangToggle lang={lang} />
        </div>
      </div>
    </header>
  );
}
