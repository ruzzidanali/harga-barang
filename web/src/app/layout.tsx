import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import BottomNav from "@/components/BottomNav";
import RegisterSW from "@/components/RegisterSW";
import { getArea, getLang } from "@/lib/cookies";
import { dataStatus, listDistricts } from "@/lib/db";
import { t } from "@/lib/i18n";
import type { Area } from "@/lib/area";

const sans = Inter({ subsets: ["latin"], variable: "--font-sans-face", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], weight: ["500", "600"], variable: "--font-mono-face", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Harga Barang — Di mana paling murah hari ini?", template: "%s · Harga Barang" },
  description:
    "Harga barang keperluan di kedai berhampiran anda, daripada data rasmi PriceCatcher KPDN. Grocery prices near you, from official PriceCatcher data.",
  applicationName: "Harga Barang",
  appleWebApp: { capable: true, title: "Harga Barang", statusBarStyle: "default" },
  openGraph: { type: "website", siteName: "Harga Barang", locale: "ms_MY" },
};

export const viewport: Viewport = { themeColor: "#F6F3EC", width: "device-width", initialScale: 1 };

async function safe<T>(p: Promise<T>, fallback: T): Promise<T> {
  try {
    return await p;
  } catch (e) {
    console.error(e);
    return fallback;
  }
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [lang, area] = await Promise.all([getLang(), getArea()]);
  const [districts, status] = await Promise.all([
    safe<Area[]>(listDistricts(), []),
    safe(dataStatus(), { last_data_date: null, finished_at: null }),
  ]);

  return (
    <html lang={lang === "en" ? "en" : "ms"} className={`${sans.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('js')" }} />
      </head>
      <body className="antialiased">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-50 focus:rounded focus:bg-card focus:px-3 focus:py-2">
          {t(lang, "skipToContent")}
        </a>
        <Header lang={lang} area={area} districts={districts} />
        <main id="main" className="mx-auto max-w-3xl px-4 pt-6">
          {children}
        </main>
        <Footer lang={lang} lastDataDate={status.last_data_date} />
        <BottomNav lang={lang} />
        <RegisterSW />
      </body>
    </html>
  );
}
