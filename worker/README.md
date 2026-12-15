# Harga Barang worker

A .NET 10 console app that imports [PriceCatcher](https://open.dosm.gov.my/data-catalogue/pricecatcher) into the `harga_barang` schema. GitHub Actions runs it twice a day (`.github/workflows/import.yml`).

## What one run does

1. Downloads the item and premise lookups.
2. Works out which month files to read: the 12 months up to today on the first run; afterwards, the current month (plus last month during the first 7 days, and any gap since the last import).
3. Reads the files, keeps the newest price per item per shop, and recomputes the national daily, state weekly and district monthly figures for every day, week or month that got new data.
4. Copies everything into staging tables and calls `harga_barang.apply_import(today)`, all in one transaction.
5. Logs the run in `harga_barang.import_runs` and asks the website to refresh its cached pages.

## Environment variables

| Name | Required | Meaning |
|---|---|---|
| `HB_DB` | yes | Postgres connection string. Use Supabase's **Session pooler** string (GitHub runners have no IPv6). In Npgsql form: `Host=aws-0-ap-northeast-1.pooler.supabase.com;Port=5432;Database=postgres;Username=postgres.<project-ref>;Password=<password>;SSL Mode=Require` |
| `HB_REVALIDATE_URL` | no | `https://<your-site>/api/revalidate` |
| `HB_REVALIDATE_TOKEN` | no | Same value as `REVALIDATE_TOKEN` on Vercel |
| `HB_TODAY` | no | `yyyy-MM-dd`, pretend today is this date |
| `HB_SOURCE_BASE` | no | Default `https://storage.data.gov.my/pricecatcher` |

## Run locally (Windows PowerShell)

```powershell
dotnet test worker
$env:HB_DB = "Host=...;Port=5432;Database=postgres;Username=postgres.<ref>;Password=...;SSL Mode=Require"
dotnet run --project worker/HargaBarang.Worker -c Release
```
