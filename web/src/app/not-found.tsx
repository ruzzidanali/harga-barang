import Link from "next/link";
import EmptyState from "@/components/EmptyState";
import { getLang } from "@/lib/cookies";
import { t } from "@/lib/i18n";

export default async function NotFound() {
  const lang = await getLang();
  return (
    <EmptyState title={t(lang, "notFound")}>
      <Link href="/" className="font-semibold text-accent underline-offset-2 hover:underline">
        {t(lang, "home")}
      </Link>
    </EmptyState>
  );
}
