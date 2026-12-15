import type { Metadata } from "next";
import { getLang } from "@/lib/cookies";
import { dataStatus } from "@/lib/db";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: "Tentang Data · About the data" };

const SOURCE = "https://open.dosm.gov.my/data-catalogue/pricecatcher";
const REPO = "https://github.com/ruzzidanali/harga-barang";

const copy = {
  bm: [
    ["Dari mana harga ini?", "Semua harga datang daripada PriceCatcher, data terbuka kerajaan yang diterbitkan di OpenDOSM. Pegawai KPDN merekod dan menyemak harga ratusan barang keperluan di ribuan kedai setiap hari, iaitu lebih 2 juta harga sebulan."],
    ["Berapa kerap dikemas kini?", "Harga Barang mengambil data baharu dua kali sehari (10 pagi dan 6 petang). Tarikh di bawah setiap harga ialah hari harga itu direkod, bukan hari ini."],
    ["Harga \"lama\"", "Harga yang direkod lebih 30 hari lalu ditanda \"lama\" dan dikelabukan. Harga lebih 90 hari tidak ditunjukkan langsung."],
    ["Had data", "Hanya kedai dan barang dalam PriceCatcher dipaparkan, jadi kedai kegemaran anda mungkin tiada. Ini harga yang diperhatikan di kedai, bukan indeks inflasi; DOSM menyatakan data ini pelengkap kepada Indeks Harga Pengguna (IHP), bukan pengganti. Harga di kedai boleh berubah pada bila-bila masa."],
    ["Privasi", "Tiada akaun dan tiada penjejakan peribadi. Lokasi anda hanya digunakan dalam pelayar untuk mencari daerah terdekat, dan tidak dihantar ke mana-mana. Senarai belanja disimpan dalam telefon anda sahaja."],
    ["Lesen", "Data PriceCatcher © Jabatan Perangkaan Malaysia / KPDN, di bawah lesen Creative Commons Attribution 4.0 (CC BY 4.0). Harga Barang ialah projek bebas dan tidak berkaitan dengan agensi kerajaan."],
  ],
  en: [
    ["Where do these prices come from?", "Every price comes from PriceCatcher, open government data published on OpenDOSM. KPDN staff record and check the prices of hundreds of everyday items at thousands of shops each day, over 2 million prices a month."],
    ["How often is it updated?", "Harga Barang pulls new data twice a day (10 am and 6 pm). The date under each price is the day it was recorded, not today."],
    ["\"Old\" prices", "Prices recorded more than 30 days ago are greyed and marked \"old\". Prices older than 90 days are not shown at all."],
    ["Limits of the data", "Only shops and items in PriceCatcher appear, so your favourite shop may be missing. These are observed shop prices, not an inflation index; DOSM says the data complements the Consumer Price Index rather than replacing it. Prices in shops can change at any time."],
    ["Privacy", "No account and no personal tracking. Your location is only used in your browser to find the nearest district, and is never sent anywhere. Your shopping list stays on your phone."],
    ["Licence", "PriceCatcher data © Department of Statistics Malaysia / KPDN, under the Creative Commons Attribution 4.0 licence (CC BY 4.0). Harga Barang is an independent project, not affiliated with any government agency."],
  ],
} as const;

export default async function AboutPage() {
  const [lang, status] = await Promise.all([getLang(), dataStatus().catch(() => ({ last_data_date: null, finished_at: null }))]);
  const updated = status.finished_at
    ? new Intl.DateTimeFormat(lang === "en" ? "en-MY" : "ms-MY", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kuala_Lumpur" }).format(new Date(status.finished_at))
    : "—";

  return (
    <article className="space-y-8">
      <header>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{t(lang, "about")}</h1>
        <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
          <div className="rounded-xl border border-rule bg-card px-4 py-3">
            <dt className="text-xs text-muted">{t(lang, "dataAsOf")}</dt>
            <dd className="price mt-1 font-semibold">{status.last_data_date ?? "—"}</dd>
          </div>
          <div className="rounded-xl border border-rule bg-card px-4 py-3">
            <dt className="text-xs text-muted">{lang === "en" ? "Last import" : "Import terakhir"}</dt>
            <dd className="mt-1 font-semibold">{updated}</dd>
          </div>
        </dl>
      </header>

      {copy[lang].map(([h, p]) => (
        <section key={h}>
          <h2 className="font-semibold">{h}</h2>
          <p className="mt-2 leading-relaxed text-muted">{p}</p>
        </section>
      ))}

      <p className="flex flex-wrap gap-4 text-sm">
        <a href={SOURCE} target="_blank" rel="noreferrer" className="font-semibold text-accent underline-offset-2 hover:underline">
          PriceCatcher · OpenDOSM ↗
        </a>
        <a href={REPO} target="_blank" rel="noreferrer" className="font-semibold text-accent underline-offset-2 hover:underline">
          {lang === "en" ? "Source code" : "Kod sumber"} ↗
        </a>
      </p>
    </article>
  );
}
