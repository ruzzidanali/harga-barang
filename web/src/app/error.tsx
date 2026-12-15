"use client";

import EmptyState from "@/components/EmptyState";

// Shown in both languages because the language cookie can't be read reliably here.
export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <EmptyState title="Ada masalah. Cuba lagi sebentar." hint="Something went wrong. Please try again shortly.">
      <button type="button" onClick={reset} className="rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-paper">
        Cuba lagi · Try again
      </button>
    </EmptyState>
  );
}
