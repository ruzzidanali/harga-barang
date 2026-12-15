# Harga Barang Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A free public web app showing where everyday groceries are cheapest in your district and how their prices move, built on PriceCatcher open data.

**Architecture:** A .NET 10 console worker (GitHub Actions, twice daily) downloads PriceCatcher parquet files, aggregates them in memory, bulk-copies them into staging tables, and calls one SQL function that merges them into schema `harga_barang` in the Supabase project Dev Data. A Next.js site on Vercel reads that schema through read-only Postgres functions (`rpc`). The worker never talks to the website except for one revalidate call.

**Tech Stack:** .NET 10, Parquet.Net 5, Npgsql 9, xUnit · PostgreSQL 17 (Supabase) · Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, GSAP 3 + @gsap/react, @supabase/supabase-js 2, tsx (node:test runner).

**Spec:** `docs/superpowers/specs/2026-12-15-harga-barang-design.md`

## Global Constraints

- Supabase project **Dev Data**, id `iqtsocwzwllzvevupyva`, region ap-northeast-1. Every object lives in schema **`harga_barang`**; nothing in `public`.
- Schema size budget: **< 100 MB**. Raw PriceCatcher rows are never stored.
- `latest_prices` keeps rows ≤ **90 days** old; aggregate tables keep **24 months**; first run backfills **12 months**.
- A price older than **30 days** is shown grey with the label "lama" (EN "old").
- `anon` may only `SELECT` tables/views and `EXECUTE` the read functions; RLS on every table.
- Frontend: Next.js + TypeScript + Tailwind CSS + GSAP. BM default, EN toggle, all UI strings in `web/src/lib/i18n.ts`.
- Vercel function region `hnd1`.
- Attribution text everywhere data is shown in the footer: "Sumber: PriceCatcher, KPDN / OpenDOSM (CC BY 4.0)".
- No personal data leaves the device: area and language in cookies, shopping list in `localStorage`, location only used in the browser.
- Look: warm off-white paper background `#F6F3EC`, ink `#1A1A17`, accent green `#1F8A4C`, muted `#6B6A63`, rules `#DAD5C8`; prices in tabular figures (`font-variant-numeric: tabular-nums`, mono font for prices); motion respects `prefers-reduced-motion`.
- Delivery: zip of the repo. The user pushes to GitHub himself.
- Worker DB connection uses Supabase's **session pooler** string (GitHub runners have no IPv6; the direct host is IPv6-only).

## Review Focus

1. **Junk rows in the source** (price ≤ 0, null price, premise code missing from the lookup): dropped from everything / kept only in national aggregates, never crash the run. → Task 3 tests.
2. **A month file that doesn't exist yet** (e.g. on the 1st, before DOSM publishes it): HTTP 404 means "no data", not failure. → Task 4 test.
3. **Re-running the same day twice**: the second run changes nothing and the latest price for a shop is never replaced by an older date. → Task 2 SQL test.
4. **A district with no prices for an item, or a search with no matches**: the page shows a friendly empty state, not an error. → Task 8/9 steps and `computeBasket` test in Task 11.
5. **A shared shopping-list link that is malformed or edited by hand**: decodes to an empty or partial list, never throws. → Task 11 test.

---

## File structure

```
harga-barang/
  README.md                         setup guide (Task 12)
  supabase/migrations/0001_schema.sql      tables, staging, grants, RLS (Task 1)
  supabase/migrations/0002_import.sql      apply_import() (Task 2)
  supabase/migrations/0003_read_api.sql    read functions for the site (Task 7)
  supabase/tests/*.sql                     BEGIN…ROLLBACK assertion scripts
  worker/HargaBarang.Worker/               console app
    Models.cs  Aggregation/Aggregator.cs  Sources/ImportPlanner.cs
    Sources/PriceCatcherClient.cs  Sources/ParquetReaders.cs
    Data/PriceStore.cs  Program.cs
  worker/HargaBarang.Worker.Tests/         xUnit
  .github/workflows/import.yml  ci.yml
  web/                                     Next.js app
    src/lib/{i18n,area,districtCentres,prices,basket,shareList,db,cookies}.ts
    src/lib/*.test.ts
    src/app/(pages)  src/app/api/*  src/components/*
```

---

### Task 1: Database schema, staging tables, grants

**Files:**
- Create: `supabase/migrations/0001_schema.sql`
- Test: `supabase/tests/0001_schema_test.sql`

**Interfaces:**
- Produces tables in `harga_barang`:
  - `items(item_code int pk, name text not null, unit text, item_group text, item_category text, search_text text not null)`
  - `premises(premise_code int pk, name text not null, address text, premise_type text, state text, district text, lat double precision, lng double precision, geo_source text)`
  - `latest_prices(item_code int, premise_code int, price numeric(10,2) not null, price_date date not null, pk(item_code, premise_code))`, index `(item_code, price_date)`
  - `national_daily(item_code int, date date, avg numeric(10,2), min numeric(10,2), max numeric(10,2), median numeric(10,2), n int, pk(item_code,date))`
  - `state_weekly(item_code int, state text, week_start date, avg, min, max numeric(10,2), n int, pk(item_code,state,week_start))`
  - `district_monthly(item_code int, state text, district text, month date, avg, min, max numeric(10,2), n int, pk(item_code,state,district,month))`
  - `item_synonyms(term text pk, item_term text not null)`: seeded with ≥ 30 English→Malay pairs (chicken→ayam, egg→telur, rice→beras, cooking oil→minyak masak, sugar→gula, flour→tepung, onion→bawang, garlic→bawang putih, beef→daging lembu, fish→ikan, prawn→udang, milk→susu, bread→roti, potato→kentang, tomato→tomato, cabbage→kubis, chilli→cili, salt→garam, coffee→kopi, tea→teh, noodles→mi, …)
  - `import_runs(id bigint identity pk, started_at timestamptz default now(), finished_at timestamptz, status text check in ('running','ok','failed'), months_read text, last_data_date date, rows_read bigint, message text)`
  - view `data_status` = latest row of `import_runs` with status 'ok' → columns `last_data_date, finished_at` (no `message`)
  - unlogged staging tables, same columns as their targets, no keys: `stg_items, stg_premises, stg_latest, stg_national, stg_state_weekly, stg_district_monthly`
- Grants: `usage` on schema to `anon, authenticated`; `select` on items, premises, latest_prices, national_daily, state_weekly, district_monthly, item_synonyms, data_status to `anon, authenticated`; nothing on staging tables or `import_runs`. RLS enabled on all tables with one `for select using (true)` policy each on the readable ones.

- [ ] **Step 1: Write the test** `0001_schema_test.sql`: inside `begin; … rollback;`, a `do $$` block that raises an exception unless: all 13 relations exist in `harga_barang`; `has_table_privilege('anon','harga_barang.latest_prices','SELECT')` is true; `has_table_privilege('anon','harga_barang.latest_prices','INSERT')` is false; `has_table_privilege('anon','harga_barang.stg_latest','SELECT')` is false; `has_table_privilege('anon','harga_barang.import_runs','SELECT')` is false; `relrowsecurity` is true for every table except `stg_*`; `item_synonyms` has ≥ 30 rows. Ends with `select 'ok'`.
- [ ] **Step 2: Run it** against Dev Data before the migration (`execute_sql`). Expected: fails (schema missing).
- [ ] **Step 3: Write `0001_schema.sql`** with the objects above.
- [ ] **Step 4: Apply** with the Supabase `apply_migration` tool (name `0001_schema`) — **only after the user's yes** — then run the test. Expected: `ok`.
- [ ] **Step 5: Commit** `git add supabase && git commit -m "db: harga_barang schema"`

### Task 2: `apply_import` merge function

**Files:**
- Create: `supabase/migrations/0002_import.sql`
- Test: `supabase/tests/0002_import_test.sql`

**Interfaces:**
- Produces `harga_barang.apply_import(p_today date) returns void` (owner postgres, `execute` revoked from public/anon/authenticated). In one call it:
  1. upserts `stg_items` → `items` (setting `search_text = lower(name || ' ' || coalesce(item_group,'') || ' ' || coalesce(item_category,''))`) and `stg_premises` → `premises` (never overwriting lat/lng/geo_source);
  2. upserts `stg_latest` → `latest_prices`, updating only `where excluded.price_date >= latest_prices.price_date`;
  3. upserts `stg_national`, `stg_state_weekly`, `stg_district_monthly` into their targets, replacing values on conflict (the worker sends whole recomputed periods);
  4. deletes `latest_prices` with `price_date < p_today - 90`, aggregates older than `date_trunc('month', p_today) - interval '24 months'`;
  5. truncates all staging tables.

- [ ] **Step 1: Write the test** (begin/rollback): insert one item, two premises, a `latest_prices` row dated 2026-12-10 price 10.00; stage a row for the same pair dated 2026-12-05 price 8.00 and a new pair dated 2026-12-12; stage a national row; call `apply_import('2026-12-15')`. Assert: old pair still 10.00 / 2026-12-10; new pair present; staging tables empty; calling `apply_import` again changes no row counts; a `latest_prices` row dated 2026-08-01 is gone; a `national_daily` row dated 2024-10-01 is gone, one dated 2025-01-01 remains.
- [ ] **Step 2: Run** → fails (function missing).
- [ ] **Step 3: Write `0002_import.sql`.**
- [ ] **Step 4: Apply** (user's yes from Task 1 covers it) and run test → `ok`.
- [ ] **Step 5: Commit** `db: apply_import merge`

### Task 3: Worker models and aggregation

**Files:**
- Create: `worker/HargaBarang.Worker/HargaBarang.Worker.csproj` (net10.0, packages Parquet.Net 5.*, Npgsql 9.*), `worker/HargaBarang.Worker.sln` with both projects, `Models.cs`, `Aggregation/Aggregator.cs`
- Create: `worker/HargaBarang.Worker.Tests/HargaBarang.Worker.Tests.csproj` (xunit, xunit.runner.visualstudio, Microsoft.NET.Test.Sdk), `AggregatorTests.cs`

**Interfaces:**
- Produces in `Models.cs` (namespace `HargaBarang.Worker`):
  - `record PriceRow(DateOnly Date, int PremiseCode, int ItemCode, decimal Price)`
  - `record ItemLookup(int ItemCode, string Name, string? Unit, string? ItemGroup, string? ItemCategory)`
  - `record PremiseLookup(int PremiseCode, string Name, string? Address, string? PremiseType, string? State, string? District)`
  - `record LatestPrice(int ItemCode, int PremiseCode, decimal Price, DateOnly PriceDate)`
  - `record NationalDaily(int ItemCode, DateOnly Date, decimal Avg, decimal Min, decimal Max, decimal Median, int N)`
  - `record StateWeekly(int ItemCode, string State, DateOnly WeekStart, decimal Avg, decimal Min, decimal Max, int N)`
  - `record DistrictMonthly(int ItemCode, string State, string District, DateOnly Month, decimal Avg, decimal Min, decimal Max, int N)`
  - `record AggregateResult(IReadOnlyList<LatestPrice> Latest, IReadOnlyList<NationalDaily> National, IReadOnlyList<StateWeekly> StateWeekly, IReadOnlyList<DistrictMonthly> DistrictMonthly)`
- Produces `static class Aggregator`:
  - `static AggregateResult Build(IReadOnlyList<PriceRow> allRows, DateOnly? lastImported, IReadOnlyDictionary<int, PremiseLookup> premises)`
  - Rules: drop rows with `Price <= 0`. "New rows" = rows with `Date > lastImported` (all rows when null). `Latest` = newest row per (item, premise) among new rows. Affected periods = the dates, Monday-start weeks and months of the new rows; each affected period is recomputed from **all** rows in `allRows` inside it (so a period is always complete, never partial). State/district aggregates skip rows whose premise is missing from `premises` or has a null state/district; national includes them. Averages and medians rounded to 2 dp, `MidpointRounding.AwayFromZero`. Median of an even count = mean of the two middle values.

- [ ] **Step 1: Write failing tests** in `AggregatorTests.cs`:
  - `Latest_keeps_newest_row_per_item_and_premise` — rows (2026-12-01, p1, i1, 5.00) and (2026-12-03, p1, i1, 6.00) → one Latest with 6.00 / 2026-12-03.
  - `Drops_non_positive_prices` — a 0.00 and a -1.00 row produce nothing.
  - `Only_new_dates_feed_latest` — lastImported 2026-12-02; row dated 2026-12-01 not in Latest.
  - `Recomputes_whole_week_from_all_rows` — lastImported 2026-12-09 (Wed); rows on Mon 12-08 (4.00) and Thu 12-11 (6.00) at a Selangor premise → one StateWeekly for week 2026-12-08 with Avg 5.00, N 2.
  - `Unknown_premise_counts_nationally_only` — premise 999 not in lookup → appears in National N, absent from StateWeekly/DistrictMonthly.
  - `Median_even_and_odd` — prices 1,2,3,4 → 2.50; 1,2,3 → 2.00.
  - `Rounds_half_away_from_zero` — prices 1.005 and 1.005 → Avg 1.01.
- [ ] **Step 2: Run** `dotnet test worker` → fails to compile (types missing).
- [ ] **Step 3: Implement** `Models.cs` and `Aggregator.Build`. Week start: `date.AddDays(-(((int)date.DayOfWeek + 6) % 7))`.
- [ ] **Step 4: Run** `dotnet test worker` → all pass. (Runs on the user's PC / CI; this workspace has no .NET SDK.)
- [ ] **Step 5: Commit** `worker: models and aggregation`

### Task 4: Import planning, download and parquet reading

**Files:**
- Create: `Sources/ImportPlanner.cs`, `Sources/PriceCatcherClient.cs`, `Sources/ParquetReaders.cs`
- Test: `ImportPlannerTests.cs`, `PriceCatcherClientTests.cs`, `ParquetReadersTests.cs`

**Interfaces:**
- Consumes: Task 3 models.
- Produces:
  - `record YearMonth(int Year, int Month) { DateOnly First; YearMonth Previous(); override string ToString() => $"{Year:D4}-{Month:D2}"; }`
  - `static IReadOnlyList<YearMonth> ImportPlanner.MonthsToRead(DateOnly today, DateOnly? lastImported)`: null → the 12 months ending with `today`'s month; otherwise every month from `lastImported`'s month to `today`'s month (inclusive, capped at the last 12), plus the previous month of `today` when `today.Day <= 7`. Sorted ascending, distinct.
  - `class PriceCatcherClient(HttpClient http, string baseUrl = "https://storage.data.gov.my/pricecatcher")`:
    - `static string MonthUrl(string baseUrl, YearMonth m)` → `{baseUrl}/pricecatcher_{m}.parquet`
    - `Task<Stream?> GetMonthAsync(YearMonth m, CancellationToken ct)` — 404 → `null`; other non-success → throws `HttpRequestException`
    - `Task<Stream> GetItemLookupAsync(CancellationToken ct)` → `{baseUrl}/lookup_item.parquet`; `GetPremiseLookupAsync` → `{baseUrl}/lookup_premise.parquet` (base URL overridable with env `HB_SOURCE_BASE`; confirm both lookup URLs on the first real run and update the defaults if DOSM uses different names)
  - `static class ParquetReaders`: `Task<List<PriceRow>> ReadPricesAsync(Stream s)`, `Task<List<ItemLookup>> ReadItemsAsync(Stream s)`, `Task<List<PremiseLookup>> ReadPremisesAsync(Stream s)`. Column names per spec §5. `date` may be a timestamp or a `yyyy-MM-dd` string; `price` may be double or decimal; rows with null item/premise/price are skipped; the lookup's `-1` placeholder premise is skipped.

- [ ] **Step 1: Write failing tests:**
  - `MonthsToRead_first_run_is_12_months` — today 2026-12-15, null → 2026-01 … 2026-12.
  - `MonthsToRead_adds_previous_month_in_first_week` — today 2026-12-03, last 2026-12-02 → [2026-11, 2026-12].
  - `MonthsToRead_fills_gap` — today 2026-12-20, last 2026-09-28 → [2026-09, 2026-10, 2026-11, 2026-12].
  - `MonthUrl_format` → `https://storage.data.gov.my/pricecatcher/pricecatcher_2026-11.parquet`.
  - `GetMonth_404_returns_null` and `GetMonth_500_throws` using a stub `HttpMessageHandler`.
  - `ReadPrices_handles_string_dates_and_skips_nulls` and `ReadPremises_skips_minus_one` — fixtures are written in-test with `ParquetSerializer.SerializeAsync` into a `MemoryStream`.
- [ ] **Step 2: Run** → compile failure.
- [ ] **Step 3: Implement** the three files. Read parquet with `ParquetReader` row groups → columns by name (not position).
- [ ] **Step 4: Run** `dotnet test worker` → pass.
- [ ] **Step 5: Commit** `worker: planner, client, parquet readers`

### Task 5: Writing to Postgres and the run loop

**Files:**
- Create: `Data/PriceStore.cs`, `Program.cs`, `worker/README.md` (env vars)
- Test: `ProgramTests.cs` (config parsing only)

**Interfaces:**
- Consumes: everything above; SQL `apply_import(date)` from Task 2.
- Produces:
  - `class PriceStore(NpgsqlDataSource ds)`: `Task<DateOnly?> GetLastImportedDateAsync()` (= `select max(date) from harga_barang.national_daily`); `Task<long> StartRunAsync()`; `Task FinishRunAsync(long id, string status, string monthsRead, DateOnly? lastDataDate, long rowsRead, string? message)`; `Task WriteAsync(IReadOnlyList<ItemLookup> items, IReadOnlyList<PremiseLookup> premises, AggregateResult r, DateOnly today)` — one transaction: binary `COPY` into each `stg_*` table, then `select harga_barang.apply_import(@today)`.
  - `record WorkerConfig(string Db, string? RevalidateUrl, string? RevalidateToken, DateOnly Today, string SourceBase)`; `static WorkerConfig WorkerConfig.FromEnv(IDictionary<string,string?> env, DateTimeOffset nowUtc)` — env `HB_DB` required (throws `InvalidOperationException("HB_DB is not set")`), `HB_REVALIDATE_URL`, `HB_REVALIDATE_TOKEN`, `HB_TODAY` (yyyy-MM-dd override), `HB_SOURCE_BASE`; `Today` = date in Asia/Kuala_Lumpur (UTC+8).
  - `Program.Main`: config → start run → lookups → `MonthsToRead` → download each (skip nulls) → read → `Aggregator.Build` → `WriteAsync` → finish run 'ok' → POST revalidate (header `x-revalidate-token`; a failed revalidate is logged, not fatal). Any exception → finish run 'failed' with the message, exit code 1. Prints a one-line summary: months, rows read, latest rows, last data date.

- [ ] **Step 1: Write failing tests:** `FromEnv_requires_HB_DB`; `FromEnv_today_is_KL_date` (now 2026-12-14T17:30Z → 2026-12-15); `FromEnv_HB_TODAY_overrides`.
- [ ] **Step 2: Run** → fail.
- [ ] **Step 3: Implement** `PriceStore`, `WorkerConfig`, `Program`.
- [ ] **Step 4: Run** `dotnet test worker` → pass; `dotnet build worker -c Release` → 0 errors.
- [ ] **Step 5: Commit** `worker: store and run loop`

### Task 6: GitHub Actions

**Files:**
- Create: `.github/workflows/import.yml`, `.github/workflows/ci.yml`

**Interfaces:**
- Consumes: worker project; GitHub secrets `HB_DB`, `HB_REVALIDATE_URL`, `HB_REVALIDATE_TOKEN`.
- `import.yml`: `on: schedule` crons `0 2 * * *` and `0 10 * * *` (10:00 and 18:00 MYT) + `workflow_dispatch` with optional input `today`; `concurrency: import` (no overlapping runs); setup-dotnet 10.0.x; `dotnet run --project worker/HargaBarang.Worker -c Release`; `timeout-minutes: 30`.
- `ci.yml`: on push/PR → job `worker` (`dotnet test worker`) and job `web` (Node 22, `npm ci`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` in `web/`, with dummy public env vars so build passes).

- [ ] **Step 1: Write both files.**
- [ ] **Step 2: Validate YAML** `npx --yes yaml-lint` is unavailable offline; instead `python3 -c "import yaml,sys;[yaml.safe_load(open(f)) for f in sys.argv[1:]]" .github/workflows/*.yml` → no error.
- [ ] **Step 3: Commit** `ci: import schedule and checks`

### Task 7: Read API for the site (SQL)

**Files:**
- Create: `supabase/migrations/0003_read_api.sql`
- Test: `supabase/tests/0003_read_api_test.sql`

**Interfaces:**
- Produces (all `stable`, `security invoker`, `execute` granted to `anon, authenticated`, `set search_path = harga_barang`):
  - `search_items(q text, category text default null, lim int default 40) returns table(item_code int, name text, unit text, item_group text, item_category text)` — lowercases/trims `q`; matches `search_text ilike '%'||q||'%'` or any synonym whose `term` is contained in `q` (its `item_term` is then matched); `q` empty + category → all items in that `item_group`; ordered: names starting with the term first, then by name.
  - `list_categories() returns table(item_group text, item_count int)`.
  - `list_districts() returns table(state text, district text)` — distinct from premises with non-null values, ordered.
  - `prices_in_area(codes int[], p_state text, p_district text) returns table(item_code int, premise_code int, premise_name text, premise_type text, address text, price numeric, price_date date)` — latest prices (≤ 90 days) of those items at premises in that district, ordered by item_code, price, price_date desc.
  - `item_history(code int, p_state text, months int default 6) returns table(series text, period date, avg numeric)` — `series` is `'national'` (daily) or `'state'` (weekly) from `p_state`, for the last `months` months.
  - `shop_prices(code int) returns table(item_code int, name text, unit text, price numeric, price_date date)` ordered by name.
  - `shop(code int) returns table(premise_code int, name text, address text, premise_type text, state text, district text)`.
  - `movers(days int default 7, lim int default 5) returns table(item_code int, name text, unit text, prev_avg numeric, curr_avg numeric, change_pct numeric)` — national average of the last `days` days vs the `days` before, from the newest date in `national_daily`; only items with data in both windows; top `lim` rises then top `lim` falls (sign shows which).
  - `item_detail(code int) returns table(item_code int, name text, unit text, item_group text, item_category text)`.

- [ ] **Step 1: Write the test** (begin/rollback): seed 3 items (one named "AYAM BERSIH - STANDARD"), 3 premises in two districts, latest prices (one 120 days old), national rows for 14 days with a rise. Assert: `search_items('chicken')` returns the ayam item; `search_items('zzz')` returns 0 rows; `prices_in_area` excludes the 120-day row and the other district, cheapest first; `movers(7,5)` returns the rising item with `change_pct > 0`; `list_districts` returns 2 rows; anon can execute `search_items` (`has_function_privilege`) and cannot execute `apply_import`.
- [ ] **Step 2: Run** → fails.
- [ ] **Step 3: Write `0003_read_api.sql`.**
- [ ] **Step 4: Apply and run** → `ok`.
- [ ] **Step 5: Commit** `db: read api`

### Task 8: Web foundation — scaffold, theme, i18n, area, data layer, Home and search

**Files:**
- Create: `web/package.json` (scripts: `dev`, `build`, `start`, `lint`, `typecheck` = `tsc --noEmit`, `test` = `tsx --test src/lib/*.test.ts`), `web/next.config.ts`, `web/tsconfig.json` (no `noUnusedLocals`), `web/postcss.config.mjs`, `web/eslint.config.mjs`, `web/vercel.json` (`{"regions":["hnd1"]}`), `web/.env.example` (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `REVALIDATE_TOKEN`)
- Create: `web/src/app/globals.css` (theme tokens from Global Constraints), `web/src/app/layout.tsx` (fonts: a sans for text + a mono for prices via `next/font/google`; header with logo, area chip, BM/EN toggle; footer with attribution and data date)
- Create: `web/src/lib/i18n.ts`, `web/src/lib/area.ts`, `web/src/lib/districtCentres.ts`, `web/src/lib/prices.ts`, `web/src/lib/cookies.ts`, `web/src/lib/db.ts`
- Create: `web/src/components/{AreaPicker,LangToggle,SearchBox,CategoryTiles,Movers,PriceTag,EmptyState,Reveal}.tsx`
- Create: `web/src/app/page.tsx` (Home), `web/src/app/cari/page.tsx` (search results, `?q=&kategori=`)
- Test: `web/src/lib/area.test.ts`, `web/src/lib/prices.test.ts`, `web/src/lib/i18n.test.ts`

**Interfaces:**
- Consumes: Task 7 functions.
- Produces:
  - `type Lang = 'bm' | 'en'`; `const dict: Record<Lang, Record<string,string>>`; `t(lang: Lang, key: string): string` (missing key → returns BM value, then the key).
  - `type Area = { state: string; district: string }`; `nearestDistrict(lat: number, lng: number, centres: DistrictCentre[]): DistrictCentre | null` (haversine; `null` when farther than 150 km from all, e.g. outside Malaysia); `type DistrictCentre = Area & { lat: number; lng: number }`; `districtCentres: DistrictCentre[]` — every district of all 13 states + 3 federal territories, using PriceCatcher's spelling (verify against `list_districts()` after the first import; any missing district is still pickable by hand).
  - `formatRM(n: number): string` → `"RM 12.90"`; `isOld(priceDate: string, today: string): boolean` (> 30 days); `daysAgo(priceDate: string, today: string): number`.
  - Cookies `hb_area` (JSON Area) and `hb_lang`; `getArea(): Promise<Area|null>` and `getLang(): Promise<Lang>` in `cookies.ts` (server).
  - `db.ts` (server only): `supabase` client with `db: { schema: 'harga_barang' }`; typed wrappers `searchItems(q, category?)`, `listCategories()`, `listDistricts()`, `pricesInArea(codes: number[], area: Area)`, `itemHistory(code, state, months)`, `shopPrices(code)`, `shop(code)`, `movers()`, `itemDetail(code)`, `dataStatus()` — each returns typed rows and throws on Supabase error.
- Home: search box (submits to `/cari?q=`), "Kawasan: <district>" chip (opens AreaPicker: "Guna lokasi saya" → `navigator.geolocation` → `nearestDistrict`, or state → district selects from `listDistricts()`; saves cookie and refreshes), category tiles → `/cari?kategori=<item_group>`, Movers (▲ red / ▼ green, %), "Data terkini: <date>". `export const revalidate = 3600`.
- `/cari`: result list → `/barang/[code]`; empty state "Tiada barang dijumpai" with suggestions.

- [ ] **Step 1: Write failing tests:** `nearestDistrict` picks Petaling for (3.07, 101.52) given a 3-centre fixture, returns null for (1.29, 103.85) Singapore with a Malaysia-only fixture of far centres; `formatRM(12.9) === 'RM 12.90'`; `isOld('2026-11-14','2026-12-15') === true`, `isOld('2026-11-16','2026-12-15') === false`; every key in `dict.bm` exists in `dict.en` and vice versa.
- [ ] **Step 2: Run** `npm test` (here: `tsx --test web/src/lib/*.test.ts` with the global tsx) → fail.
- [ ] **Step 3: Implement** libs, then components and pages. GSAP: `Reveal` uses `useGSAP` to stagger children in; skipped under reduced motion.
- [ ] **Step 4: Run** lib tests → pass; global `tsc --noEmit` on `src/lib` → 0 errors. Full `npm run typecheck && npm run build` runs on the user's PC/CI.
- [ ] **Step 5: Commit** `web: foundation, home, search`

### Task 9: Item page and price chart

**Files:**
- Create: `web/src/app/barang/[code]/page.tsx`, `web/src/components/PriceChart.tsx`, `web/src/components/ShopRow.tsx`, `web/src/components/AddToListButton.tsx`, `web/src/lib/chart.ts`, `web/src/lib/list.ts`
- Test: `web/src/lib/chart.test.ts`, `web/src/lib/list.test.ts`

**Interfaces:**
- Consumes: `itemDetail`, `pricesInArea`, `itemHistory`, `getArea`, `formatRM`, `isOld`; nothing else.
- Produces: `list.ts` — `type ListLine = { code: number; qty: number }`; `getList(): ListLine[]`, `addToList(code: number): void` (adds qty 1 or increments), `setQty(code: number, qty: number): void` (qty ≤ 0 removes), `clearList(): void`, `replaceList(lines: ListLine[]): void` — `localStorage` key `hb_list`, every access in try/catch (corrupt or blocked storage → empty list).
- Produces: `buildPath(points: {x: Date; y: number}[], w: number, h: number, yMin: number, yMax: number): string` (SVG path `M…L…`; empty input → `''`); `niceRange(values: number[]): [number, number]` (pads 5%, never equal ends).
- Page: no area cookie → prompt to pick area first. Header: name, unit, category. Stats: cheapest / average / highest in district (from `pricesInArea`). List of shops cheapest first (`ShopRow`: name → `/kedai/[code]`, type, price in mono, "x hari lalu", grey + "lama" when old). Chart with 3/6/12-month tabs (client component; national line ink, state line green; legend; GSAP draw-in via stroke-dash). Empty state when no shop in the district has it: "Tiada rekod di <district>" + link to change area. "Tambah ke Senarai".

- [ ] **Step 1: Failing tests:** `list.ts` with an in-memory `localStorage` stub: add twice → qty 2; `setQty(code,0)` removes; storage holding `'not json'` → `getList()` is `[]`. `buildPath` of 2 points spanning the box → `"M0,100L200,0"` for w 200, h 100, yMin 1, yMax 2 with points (d1,1),(d2,2); `buildPath([])==''`; `niceRange([5,5])` returns `a < 5 < b`.
- [ ] **Step 2: Run** → fail. **Step 3: Implement.** **Step 4: Run** → pass.
- [ ] **Step 5: Commit** `web: item page and chart`

### Task 10: Shop page and About page

**Files:**
- Create: `web/src/app/kedai/[code]/page.tsx`, `web/src/app/tentang/page.tsx`, `web/src/lib/maps.ts`
- Test: `web/src/lib/maps.test.ts`

**Interfaces:**
- Produces `mapsUrl(name: string, address: string | null): string` → `https://www.google.com/maps/search/?api=1&query=` + `encodeURIComponent(name + (address ? ', ' + address : ''))`.
- Shop page: name, type, address, "Buka di Google Maps", all items from `shopPrices` grouped by `item_group` with price + date (old marked); unknown code → `notFound()`.
- Tentang: what PriceCatcher is, who collects it, update schedule, last import (`dataStatus`), the CPI caveat (spec §2), the 30/90-day rules, privacy note, licence + attribution, link to the source dataset page, link to the GitHub repo.

- [ ] **Step 1: Failing test** `mapsUrl('Mydin USJ','Jalan USJ 1')` → ends with `query=Mydin%20USJ%2C%20Jalan%20USJ%201`; null address → no comma.
- [ ] **Step 2–4:** run fail → implement → pass.
- [ ] **Step 5: Commit** `web: shop and about pages`

### Task 11: Senarai Belanja

**Files:**
- Create: `web/src/lib/basket.ts`, `web/src/lib/shareList.ts`, `web/src/app/senarai/page.tsx`, `web/src/components/Receipt.tsx`, `web/src/app/api/prices/route.ts`
- Test: `web/src/lib/basket.test.ts`, `web/src/lib/shareList.test.ts`

**Interfaces:**
- Consumes: `ListLine`, `getList`, `setQty`, `clearList`, `replaceList` from Task 9's `list.ts`; `pricesInArea` from Task 8.
- Produces:
  - `type AreaPrice = { item_code: number; premise_code: number; premise_name: string; price: number; price_date: string }`
  - `computeBasket(lines: ListLine[], prices: AreaPrice[]): { bestShop: { premise_code: number; premise_name: string; found: number; total: number; missing: number[] } | null; split: { code: number; premise_code: number; premise_name: string; price: number; qty: number }[]; splitTotal: number; notFound: number[] }` — bestShop = most items found, then lowest total; totals use qty; `null` when no prices.
  - `encodeList(lines: ListLine[]): string` (`"12x2.45x1"` style: `code x qty` joined by `.`) and `decodeList(s: string): ListLine[]` (ignores bad parts, caps at 50 lines, qty 1–99).
  - `GET /api/prices?codes=1,2&state=..&district=..` → `pricesInArea` JSON (codes capped at 50, non-numbers dropped; 400 when area missing).
- Page: list with qty steppers; `?s=` share param imports a list (asks before replacing an existing one); result as a **Receipt**: shop name header, dotted rules, item lines with qty × price, missing items listed, bold total; second receipt "Beli di kedai paling murah setiap barang" for the split; share button (Web Share API, fallback copy link).

- [ ] **Step 1: Failing tests:** basket with two shops where A has 2/2 items (total 10) and B 1/2 (total 3) → bestShop A; split picks the cheapest per item and multiplies qty; `computeBasket([], [])` → bestShop null, notFound []; item with no prices → in `notFound`; `decodeList('12x2.abc.45x1.7x0')` → `[{12,2},{45,1}]`; `decodeList('')` → `[]`; round trip encode/decode.
- [ ] **Step 2–4:** fail → implement → pass.
- [ ] **Step 5: Commit** `web: shopping list`

### Task 12: PWA, revalidate, README and the zip

**Files:**
- Create: `web/src/app/manifest.ts`, `web/public/sw.js`, `web/src/components/RegisterSW.tsx`, `web/public/icon.svg` + `web/src/app/icon.svg`, `web/src/app/api/revalidate/route.ts`, `README.md`
- Test: `web/src/lib/token.test.ts` for `web/src/lib/token.ts`

**Interfaces:**
- Produces `safeEqual(a: string, b: string): boolean` (constant-time compare; different lengths → false).
- `POST /api/revalidate` with header `x-revalidate-token` equal to `REVALIDATE_TOKEN` → `revalidatePath('/', 'layout')`, 200 `{ok:true}`; otherwise 401; missing env → 500.
- Manifest: name "Harga Barang", short_name "Harga", theme `#1F8A4C`, background `#F6F3EC`, display standalone, icons. `sw.js`: cache-first for `/_next/static` and icons; network-first with cache fallback for pages and `/api/prices`; registered only in production.
- README: what it is; architecture diagram in text; setup steps in order — (1) push repo, (2) migrations (already applied to Dev Data by Claude, or paste the SQL files in the SQL editor), (3) Supabase → Settings → API → add `harga_barang` to Exposed schemas, (4) Vercel: import repo, root `web`, env vars, (5) GitHub secrets `HB_DB` (session pooler URI), `HB_REVALIDATE_URL` (`https://<site>/api/revalidate`), `HB_REVALIDATE_TOKEN`, (6) Actions → Import → Run workflow (backfill), (7) check `/tentang` shows the data date; local dev commands; licence/attribution.

- [ ] **Step 1: Failing test** `safeEqual('abc','abc')` true, `('abc','abd')` false, `('abc','ab')` false.
- [ ] **Step 2–4:** fail → implement → pass.
- [ ] **Step 5: Final checks here:** all SQL tests `ok` against Dev Data; `tsx --test web/src/lib/*.test.ts` all pass; `tsc --noEmit` over `web/src/lib`; YAML parses; no secrets in the tree (`grep -rn "sb_secret\|service_role\|postgres://" .` → nothing but `.env.example` placeholders).
- [ ] **Step 6: Commit** `web: pwa, revalidate, readme`, then zip the repo without `.git` internals of this workspace: `zip -r harga-barang.zip harga-barang -x "*/node_modules/*" "*/.next/*" "*/bin/*" "*/obj/*"` and send it.
