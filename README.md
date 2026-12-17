# Harga Barang

**Di mana paling murah hari ini?** A free web app that shows where everyday groceries are cheapest in your district, and how their prices are moving. It's built on **PriceCatcher**, the government's open price data (KPDN / OpenDOSM).

- Search an item ("ayam", "chicken", "telur"…) and see shops in your district, cheapest first, each with the date the price was recorded.
- Price trend chart: national daily average and your state's weekly average, over 3, 6 or 12 months.
- Shop pages with every recorded price and a Google Maps link.
- **Senarai Belanja**: a shopping list that works out the cheapest single shop for your basket, or the cheapest shop for each item. It's stored on your phone, needs no account, and can be shared as a link.
- "Naik / Turun minggu ini": the biggest price moves this week.
- BM and English, installable on a phone (PWA), no sign-in, no tracking.

## How it works

```
data.gov.my (PriceCatcher parquet files)
        │  twice a day, GitHub Actions
        ▼
worker/  .NET 10 console app ── reads, aggregates ──► COPY into staging ──► harga_barang.apply_import()
                                                                                │
                                                     Supabase "Dev Data", schema harga_barang
                                                                                │  read-only SQL functions (rpc)
                                                                                ▼
web/     Next.js 16 on Vercel (Tokyo, next to the database) ◄── POST /api/revalidate after each import
```

- Raw rows are never stored (about 2 million a month). The database keeps the **latest price per item per shop** (90 days) plus **national daily** and **state weekly** averages (24 months). After the first 12-month import the schema is about 60 MB (target: under 100 MB).
- The website can only *read*: the `anon` key may run the read functions and select from the tables, nothing else. Only the worker writes, through its own connection string.

| Folder | What |
|---|---|
| `supabase/migrations/` | Schema, merge function, read API (already applied to Dev Data) |
| `supabase/tests/` | SQL tests (each runs in a transaction and rolls back; prints `ok`) |
| `worker/` | The .NET importer and its xUnit tests. See `worker/README.md` |
| `web/` | The Next.js site |
| `.github/workflows/` | `import.yml` (schedule) and `ci.yml` (tests and build on every push) |
| `docs/superpowers/` | Design and build plan |

## Setup (once)

1. **Push to GitHub** as `ruzzidanali/harga-barang`, as a **public** repo. Public repos get the bigger free GitHub Actions machines (16 GB RAM), which the first 12-month import needs.

2. **Database.** The four migrations are **already applied** to the Supabase project *Dev Data* (schema `harga_barang`). If you ever need them again, paste the files in `supabase/migrations/` into the SQL editor in order.

3. **Expose the schema.** In Supabase, go to **Project Settings → Data API → Exposed schemas**, add `harga_barang`, and save. Without this, the website gets "schema must be one of…" errors.

4. **Vercel.** Import the repo and set **Root Directory = `web`**. Add these environment variables:
   - `NEXT_PUBLIC_SUPABASE_URL`: from Supabase **Project Settings → Data API**
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`: the **anon / publishable** key (never the service_role or secret key)
   - `REVALIDATE_TOKEN`: any long random string

   `web/vercel.json` already puts the functions in Tokyo (`hnd1`).

5. **GitHub secrets** (repo **Settings → Secrets and variables → Actions**):
   - `HB_DB`: Supabase **Connect → Session pooler** connection, written in Npgsql form: `Host=<pooler host>;Port=5432;Database=postgres;Username=postgres.<project-ref>;Password=<db password>;SSL Mode=Require`. Use the *Session pooler*, not the direct connection: GitHub's runners have no IPv6.
   - `HB_REVALIDATE_URL`: `https://<your-vercel-domain>/api/revalidate`
   - `HB_REVALIDATE_TOKEN`: the same value as `REVALIDATE_TOKEN`

6. **First import.** Go to **Actions → Import PriceCatcher → Run workflow**. The first run backfills 12 months and takes a few minutes. After that it runs by itself at 10:00 and 18:00 Malaysia time.

7. **Check.** Open `/tentang` on the site. "Data terkini" should show a recent date.

## Local development (Windows PowerShell)

```powershell
# website
cd web
copy .env.example .env.local   # then fill in the values
npm install
npm run dev                    # http://localhost:3000
npm test                       # unit tests for prices, basket, list, chart, area…
npm run typecheck
npm run lint

# worker (needs the .NET 10 SDK)
cd ..
dotnet test worker
$env:HB_DB = "Host=...;Port=5432;Database=postgres;Username=postgres.<ref>;Password=...;SSL Mode=Require"
dotnet run --project worker/HargaBarang.Worker -c Release
```

## Data and licence

Price data: **PriceCatcher**, © Department of Statistics Malaysia / KPDN, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Source: <https://open.dosm.gov.my/data-catalogue/pricecatcher>. DOSM notes that PriceCatcher complements the Consumer Price Index and does not replace it. This app shows observed shop prices, not an inflation index.

Harga Barang is an independent project and is not affiliated with KPDN, DOSM or any government agency.
