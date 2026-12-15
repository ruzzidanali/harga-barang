"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { t, type Lang } from "@/lib/i18n";

const tabs = [
  { href: "/", key: "home", icon: "⌂" },
  { href: "/cari", key: "searchButton", icon: "⌕" },
  { href: "/senarai", key: "list", icon: "☰" },
  { href: "/tentang", key: "about", icon: "ⓘ" },
] as const;

/** App-style tab bar on phones. */
export default function BottomNav({ lang }: { lang: Lang }) {
  const path = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-rule bg-paper/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden" aria-label="Navigasi">
      <ul className="mx-auto grid max-w-md grid-cols-4">
        {tabs.map((tab) => {
          const active = tab.href === "/" ? path === "/" : path.startsWith(tab.href);
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center gap-0.5 py-2 text-[11px] ${active ? "font-semibold text-accent" : "text-muted"}`}
              >
                <span aria-hidden className="text-lg leading-none">
                  {tab.icon}
                </span>
                {t(lang, tab.key)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
