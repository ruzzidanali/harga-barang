"use client";

import { useRouter } from "next/navigation";
import { setCookie } from "@/lib/clientCookies";
import type { Lang } from "@/lib/i18n";

export default function LangToggle({ lang }: { lang: Lang }) {
  const router = useRouter();
  const choose = (l: Lang) => {
    if (l === lang) return;
    setCookie("hb_lang", l);
    router.refresh();
  };
  return (
    <div className="flex rounded-full border border-rule bg-card p-0.5 text-xs font-semibold" role="group" aria-label="Bahasa / Language">
      {(["bm", "en"] as const).map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => choose(l)}
          aria-pressed={l === lang}
          className={`rounded-full px-2.5 py-1 uppercase transition-colors ${l === lang ? "bg-ink text-paper" : "text-muted hover:text-ink"}`}
        >
          {l}
        </button>
      ))}
    </div>
  );
}
