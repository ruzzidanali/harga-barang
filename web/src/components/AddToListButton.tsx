"use client";

import { useState } from "react";
import { addToList } from "@/lib/list";
import { t, type Lang } from "@/lib/i18n";

export default function AddToListButton({ code, lang }: { code: number; lang: Lang }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        addToList(code);
        setDone(true);
        window.setTimeout(() => setDone(false), 1600);
      }}
      className={`rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${done ? "bg-accent text-white" : "bg-ink text-paper hover:bg-accent"}`}
      aria-live="polite"
    >
      {done ? t(lang, "added") : `+ ${t(lang, "addToList")}`}
    </button>
  );
}
