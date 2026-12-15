-- apply_import(p_today): merge the worker's staging tables into the real tables in one call.
-- Called by the .NET worker inside its transaction, after it has COPY'd into harga_barang.stg_*.

-- The worker never sends search_text; apply_import builds it.
alter table harga_barang.stg_items alter column search_text drop not null;

create or replace function harga_barang.apply_import(p_today date)
returns void
language plpgsql
set search_path = harga_barang, pg_temp
as $$
begin
  -- 1. lookups (coordinates are never overwritten by the lookup file)
  insert into items (item_code, name, unit, item_group, item_category, search_text)
  select item_code, name, unit, item_group, item_category,
         lower(name || ' ' || coalesce(item_group, '') || ' ' || coalesce(item_category, ''))
  from stg_items
  on conflict (item_code) do update set
    name = excluded.name, unit = excluded.unit, item_group = excluded.item_group,
    item_category = excluded.item_category, search_text = excluded.search_text;

  insert into premises (premise_code, name, address, premise_type, state, district)
  select premise_code, name, address, premise_type, state, district
  from stg_premises
  on conflict (premise_code) do update set
    name = excluded.name, address = excluded.address, premise_type = excluded.premise_type,
    state = excluded.state, district = excluded.district;

  -- 2. latest prices: a newer (or same-day) observation wins, an older one never does
  insert into latest_prices (item_code, premise_code, price, price_date)
  select item_code, premise_code, price, price_date
  from stg_latest
  on conflict (item_code, premise_code) do update set
    price = excluded.price, price_date = excluded.price_date
  where excluded.price_date >= latest_prices.price_date;

  -- 3. aggregates: the worker sends whole recomputed periods, so they simply replace
  insert into national_daily select * from stg_national
  on conflict (item_code, date) do update set
    avg = excluded.avg, min = excluded.min, max = excluded.max, median = excluded.median, n = excluded.n;

  insert into state_weekly select * from stg_state_weekly
  on conflict (item_code, state, week_start) do update set
    avg = excluded.avg, min = excluded.min, max = excluded.max, n = excluded.n;

  insert into district_monthly select * from stg_district_monthly
  on conflict (item_code, state, district, month) do update set
    avg = excluded.avg, min = excluded.min, max = excluded.max, n = excluded.n;

  -- 4. retention: 90 days of latest prices, 24 months of history
  delete from latest_prices where price_date < p_today - 90;
  delete from national_daily   where date       < (date_trunc('month', p_today) - interval '24 months')::date;
  delete from state_weekly     where week_start < (date_trunc('month', p_today) - interval '24 months')::date;
  delete from district_monthly where month      < (date_trunc('month', p_today) - interval '24 months')::date;

  -- 5. clear staging
  truncate stg_items, stg_premises, stg_latest, stg_national, stg_state_weekly, stg_district_monthly;
end;
$$;

revoke all on function harga_barang.apply_import(date) from public, anon, authenticated;
