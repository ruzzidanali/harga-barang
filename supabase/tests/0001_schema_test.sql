-- Run inside a transaction that is rolled back. Raises on the first failure, otherwise returns 'ok'.
begin;

do $$
declare
  rel text;
  missing text[] := '{}';
  t record;
begin
  foreach rel in array array[
    'items','premises','latest_prices','national_daily','state_weekly','district_monthly',
    'item_synonyms','import_runs','data_status',
    'stg_items','stg_premises','stg_latest','stg_national','stg_state_weekly','stg_district_monthly'
  ] loop
    if to_regclass('harga_barang.' || rel) is null then
      missing := missing || rel;
    end if;
  end loop;
  if array_length(missing, 1) > 0 then
    raise exception 'missing relations: %', missing;
  end if;

  if not has_table_privilege('anon', 'harga_barang.latest_prices', 'SELECT') then
    raise exception 'anon cannot select latest_prices';
  end if;
  if has_table_privilege('anon', 'harga_barang.latest_prices', 'INSERT') then
    raise exception 'anon can insert latest_prices';
  end if;
  if has_table_privilege('anon', 'harga_barang.stg_latest', 'SELECT') then
    raise exception 'anon can read staging';
  end if;
  if has_table_privilege('anon', 'harga_barang.import_runs', 'SELECT') then
    raise exception 'anon can read import_runs';
  end if;
  if not has_table_privilege('anon', 'harga_barang.data_status', 'SELECT') then
    raise exception 'anon cannot read data_status';
  end if;

  for t in
    select c.relname, c.relrowsecurity
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'harga_barang' and c.relkind = 'r' and c.relname not like 'stg\_%'
  loop
    if not t.relrowsecurity then
      raise exception 'RLS off on %', t.relname;
    end if;
  end loop;

  if (select count(*) from harga_barang.item_synonyms) < 30 then
    raise exception 'fewer than 30 synonyms';
  end if;
end $$;

select 'ok' as result;
rollback;
