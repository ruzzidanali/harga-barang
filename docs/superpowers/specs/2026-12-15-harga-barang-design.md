# Harga Barang — Design

Date: 2026-12-15 · Owner: Ruzzidan (ruzzidanali) · Status: approved 2026-12-15

## 1. Intent

A free public web app that helps anyone in Malaysia answer: **"Where is this item cheapest near me, and is its price going up or down?"** It is built on the government's PriceCatcher open data (daily prices of ~700 everyday items, collected by KPDN field staff at thousands of shops).

It is a portfolio project in the spirit of KL Transit Map: genuinely useful to ordinary people, no sign-in, BM/EN, installable on a phone. It also has to show the backend skills in the portfolio's Technologies section (C# / .NET, SQL, data pipelines), which the existing projects mostly don't.

Success: a person on a phone can find the cheapest shop for "ayam" in their area in under 10 seconds, see when the price was recorded, and see whether it has been rising.

## 2. Goals, non-goals, anti-goals

**Goals (v1)**
- Search an item and see shops in your area ranked cheapest first, each with the price and the date it was recorded.
- Price-history chart per item (national and your state).
- Shop page: every recorded item at that shop.
- Senarai Belanja (shopping list): pick items and see which shop in your area has the cheapest total basket. Stored on the device, no account.
- "Naik / Turun" on the home page: the items with the biggest price changes this week.
- BM and English UI, installable (PWA), fast on mobile data.
- A clear "About the data" page: source, licence (CC BY 4.0) and its limits.

**Non-goals (v1)**
- User accounts, reviews or user-submitted prices.
- Inflation analysis. DOSM says PriceCatcher complements its CPI figures and is not a replacement; the app shows observed shop prices, not an index.
- Push notifications for price drops (v2).
- Map pins and distances (v1 is district-based; geocoding can come later).
- Covering every shop in Malaysia. Only shops in PriceCatcher appear.

**Anti-goals (would be a failure even if it works)**
- Showing a stale price as if it were today's. Every price shows its date, and prices older than 30 days are marked old.
- A slow first load (no backend that sleeps).
- Collecting personal data. Location is used in the browser only, and the shopping list stays on the phone.
- Silently going out of date. If the import fails, the site says the data date plainly.

## 3. Constraints

- **Frontend:** Next.js (App Router) + TypeScript + Tailwind CSS + GSAP (standing rule for all frontend projects). Hosted on Vercel, deployed on push to GitHub.
- **Database:** Supabase project **Dev Data** (`iqtsocwzwllzvevupyva`, region ap-northeast-1 / Tokyo). This project is shared by all of the user's projects; each project gets its own schema. This project's schema: **`harga_barang`**. Nothing goes in `public`.
- **Storage budget:** the free plan gives 500 MB for the whole shared database. `harga_barang` must stay **under 100 MB**. Raw PriceCatcher is ~2 million rows per month, so raw rows are never stored.
- **Delivery:** code is built in this workspace and handed over as a zip. The user pushes to GitHub himself; no automation that pushes for him.
- **Network here:** this workspace can't reach data.gov.my, so tests use sample files in the official column format. Real imports run in GitHub Actions.
- **Cost:** RM0 per month. Vercel Hobby, Supabase Free and GitHub Actions free minutes.

## 4. Approaches considered

| | Approach | Trade-off |
|---|---|---|
| **A (chosen)** | **.NET worker does the data pipeline; Next.js reads Supabase directly.** A .NET console app runs daily on a GitHub Actions schedule, imports and aggregates the data into `harga_barang`. The website queries Supabase from its server code. | Site never sleeps and costs nothing; .NET shows up as real data engineering. No public .NET API to point at. |
| B | Full ASP.NET Core API on Render; Next.js calls it. | Most "backend" to show off, but the free plan sleeps (30–50 s first load) unless paid (~USD 7/month). |
| C | Everything in Next.js/TypeScript (import via a cron route). | Simplest, but shows no C# and risks hitting Vercel function time limits on a 2M-row file. |

The user picked **A**.

## 5. Data

**Source** (CC BY 4.0, attribution: "Sumber: PriceCatcher, KPDN / OpenDOSM"):
- `https://storage.data.gov.my/pricecatcher/pricecatcher_YYYY-MM.parquet` — columns `date`, `premise_code`, `item_code`, `price`. One file per month; assumed to be refreshed through the month (the worker re-reads the current month each run and only takes dates it hasn't imported).
- `lookup_item` — `item_code`, `item`, `unit`, `item_group`, `item_category`.
- `lookup_premise` — `premise_code`, `premise`, `address`, `premise_type`, `state`, `district`.

**Important:** the premise lookup has an address, state and district, but **no map coordinates**. v1 works by district (§9.1).

**Schema `harga_barang`** (target sizes in brackets):

- `items` — `item_code` PK, `name` (as published, Malay), `unit`, `item_group`, `item_category`, `search_text` (normalised for search) [~1k rows]
- `premises` — `premise_code` PK, `name`, `address`, `premise_type`, `state`, `district`, `lat`, `lng`, `geo_source` (nullable) [~5k rows]
- `latest_prices` — PK (`item_code`, `premise_code`), `price`, `price_date`. Only replaced by a newer date. Rows older than 90 days are deleted. [~200k rows, ~25 MB]
- `national_daily` — PK (`item_code`, `date`), `avg`, `min`, `max`, `median`, `n` [~700 × 365/yr]
- `state_weekly` — PK (`item_code`, `state`, `week_start`), `avg`, `min`, `max`, `n` [~600k rows/yr]
- ~~`district_monthly`~~ — dropped 2026-12-17 (migration 0005): no page used it and it took 62 of ~121 MB after the first import.
- `import_runs` — `id`, `started_at`, `finished_at`, `status`, `months_read`, `last_data_date`, `rows_read`, `message`
- History is kept for **24 months**; the worker prunes older aggregate rows.

**Access:**
- Schema `harga_barang` is added to Supabase's exposed schemas (a manual dashboard step for the user; written in the README).
- Role `anon`: `USAGE` on the schema, `SELECT` only on the tables above (except `import_runs`, which is exposed only through a view with no `message` column). RLS is enabled on every table, with read-only policies.
- Heavy queries are Postgres functions (`rpc`): `search_items(q)`, `cheapest_in_area(item_code, state, district, lat, lng)`, `basket_in_area(item_codes[], state, district)`, `movers(days)`.
- The worker writes through a direct Postgres connection string kept as a GitHub Actions secret. It is never in the website.

## 6. The .NET worker

- .NET 10 (LTS) console app, `worker/`. Libraries: `Parquet.Net` (read parquet), `Npgsql` (binary COPY into staging tables, then `INSERT … ON CONFLICT` upserts). xUnit tests against sample parquet/CSV fixtures.
- Each run:
  1. Download item and premise lookups and upsert them.
  2. Download the current month (and the previous month during the first 7 days of a month). Skip dates ≤ the last imported date.
  3. In memory, build the new latest prices and the national, state and district aggregates.
  4. Write everything in one transaction, then prune old rows.
    5. Record the run in `import_runs`. Call the website's revalidate endpoint (secret token) so cached pages refresh.
- **First run** backfills 12 months of history.
- **Schedule:** GitHub Actions cron, twice daily (around 10:00 and 18:00 MYT), plus a manual "Run workflow" button. If a run fails, the Actions run fails, so GitHub emails the user.

## 7. The website

`web/` — Next.js App Router, TypeScript, Tailwind CSS, GSAP; `supabase-js` on the server with `db.schema = 'harga_barang'`. Vercel function region **hnd1 (Tokyo)**, next to the database. Pages are cached and refreshed by the worker's revalidate call.

**Area.** The first visit asks "Kawasan anda?". The user can tap "Guna lokasi saya" (browser location, matched to the nearest district) or choose a state and district. The choice is stored on the device and can be changed from the header.

**Pages**
- **Home** — search box (Malay or English: common English words such as chicken, egg, rice, cooking oil are mapped to their Malay item names by a small synonym table in the database; item names themselves are shown as published, in Malay); category tiles (Ayam & Daging, Ikan, Sayur, Beras & Tepung, Minyak, Telur & Susu, Barang Kering…); **Naik / Turun minggu ini**; the date of the newest data.
- **Item** `/barang/[code]` — cheapest, average and highest price in your area; shops ranked cheapest first (name, type such as pasar raya / pasar basah / kedai runcit, price, date recorded); a price chart for 3, 6 or 12 months (national daily line + your state's weekly line); "Tambah ke Senarai".
- **Shop** `/kedai/[code]` — address, type, every recorded item with its price and date; a "Buka di Google Maps" link built from the address.
- **Senarai Belanja** `/senarai` — items and quantities saved on the device. Results show (a) the cheapest single shop that has the most items, with its total and any missing items, and (b) the cheapest-per-item split across shops. A share button turns the list into a link.
- **Tentang Data** `/tentang` — source, licence, collection method, limits, how often it updates, last import time.

**UX rules**
- Every price shows its date; older than 30 days → grey with "lama".
- BM is the default; EN toggle; all UI strings in a dictionary file.
- Installable PWA. The last viewed pages and the shopping list work offline.
- GSAP for subtle motion: list stagger, number count-ups, chart draw-in. Everything respects reduced-motion.
- Mobile first. Lighthouse performance ≥ 90 on mobile.
- Visual direction: see §9.3.

## 8. Repository and delivery

One repo `harga-barang`:
```
web/                 Next.js app (Vercel root directory = web)
worker/              .NET 10 worker + tests
supabase/migrations/ SQL for schema, tables, functions, grants, RLS
.github/workflows/   import.yml (cron) and ci.yml (worker tests + web typecheck/lint/build)
docs/                this design, the plan, setup guide
```
Setup the user does once (in the README): create the GitHub repo and push; run the migrations (or let Claude apply them to Dev Data through the Supabase connection, with his yes); add `harga_barang` to exposed schemas; add GitHub secrets (DB connection string, revalidate URL and token); import `web/` on Vercel with env vars; run the workflow once to backfill.

## 9. Decisions (approved 2026-12-15)

1. **Map and "near me": district only in v1.** "Near me" = the user's district (browser location matched to the nearest district, or picked by hand). No map pins and no distances. Every shop has a "Buka di Google Maps" link built from its name + address. `premises.lat/lng` stay in the schema, empty, for a later geocoding upgrade. Matching a browser location to a district uses a small bundled table of district centre points (state, district, lat, lng) shipped with the website; nearest centre wins, and the user can always change it.
2. **Price-drop push alerts: v2.** Not in v1.
3. **Look and feel (Claude's call; the user handed it over):** clean and app-like, mobile first, on a warm off-white "paper" background with dark ink text and one fresh green accent. Prices use tabular (monospace-style) figures so they line up. The Senarai Belanja result is styled like a shop receipt (dotted rules, item lines, bold total). Motion with GSAP stays subtle. The user reviews the look on the first working build and asks for changes there.

## 10. Left to the builder

Exact table indexes, the English→Malay synonym list, chart library choice (lightweight, SVG), category grouping of item_groups, exact cache times, test fixtures, README wording.
