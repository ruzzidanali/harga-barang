import Link from "next/link";
import { t, type Lang } from "@/lib/i18n";

export default function Footer({ lang, lastDataDate }: { lang: Lang; lastDataDate: string | null }) {
  return (
    <footer className="mx-auto max-w-3xl px-4 pb-28 pt-10 text-xs text-muted md:pb-10">
      <div className="border-t border-rule pt-5">
        <p>
          {t(lang, "dataAsOf")}: <span className="price text-ink">{lastDataDate ?? "—"}</span>
        </p>
        <p className="mt-1">{t(lang, "source")}</p>
        <p className="mt-3 flex gap-4">
          <Link href="/tentang" className="underline-offset-2 hover:underline">
            {t(lang, "about")}
          </Link>
          <a href="https://github.com/ruzzidanali/harga-barang" className="underline-offset-2 hover:underline" target="_blank" rel="noreferrer">
            GitHub
          </a>
        </p>
      </div>
    </footer>
  );
}
