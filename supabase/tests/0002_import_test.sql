-- apply_import(): latest-date-wins, staging cleared, idempotent, pruning. Rolled back.
begin;

do $$
declare
  c_before bigint;
  c_after  bigint;
begin
  insert into harga_barang.items (item_code, name, unit, item_group, item_category, search_text)
    values (900001, 'TEST ITEM', '1kg', 'G', 'C', 'test item');
  insert into harga_barang.premises (premise_code, name, state, district)
    values (900001, 'Shop A', 'Selangor', 'Petaling'), (900002, 'Shop B', 'Selangor', 'Petaling');
  insert into harga_barang.latest_prices values (900001, 900001, 10.00, '2026-12-10');
  insert into harga_barang.latest_prices values (900001, 900002, 7.00, '2026-08-01');   -- > 90 days before 2026-12-15
  insert into harga_barang.national_daily values (900001, '2024-10-01', 1,1,1,1,1);       -- older than 24 months
  insert into harga_barang.national_daily values (900001, '2025-01-01', 1,1,1,1,1);       -- kept

  -- staged: an OLDER price for the existing pair, and a new pair
  insert into harga_barang.stg_latest values (900001, 900001, 8.00, '2026-12-05');
  insert into harga_barang.stg_latest values (900001, 900002, 9.50, '2026-12-12');
  insert into harga_barang.stg_items values (900001, 'TEST ITEM RENAMED', '1kg', 'G', 'C', null);
  insert into harga_barang.stg_premises (premise_code, name, state, district) values (900001, 'Shop A2', 'Selangor', 'Petaling');
  insert into harga_barang.stg_national values (900001, '2026-12-12', 9.50, 9.50, 9.50, 9.50, 1);

  perform harga_barang.apply_import('2026-12-15');

  if (select price from harga_barang.latest_prices where item_code = 900001 and premise_code = 900001) <> 10.00 then
    raise exception 'older staged price replaced a newer one';
  end if;
  if (select price from harga_barang.latest_prices where item_code = 900001 and premise_code = 900002) <> 9.50 then
    raise exception 'new pair not merged';
  end if;
  if (select name from harga_barang.items where item_code = 900001) <> 'TEST ITEM RENAMED' then
    raise exception 'item not updated';
  end if;
  if (select search_text from harga_barang.items where item_code = 900001) not like 'test item renamed%' then
    raise exception 'search_text not rebuilt: %', (select search_text from harga_barang.items where item_code = 900001);
  end if;
  if (select name from harga_barang.premises where premise_code = 900001) <> 'Shop A2' then
    raise exception 'premise not updated';
  end if;
  if exists (select 1 from harga_barang.stg_latest) or exists (select 1 from harga_barang.stg_national)
     or exists (select 1 from harga_barang.stg_items) or exists (select 1 from harga_barang.stg_premises) then
    raise exception 'staging not cleared';
  end if;
  if exists (select 1 from harga_barang.national_daily where item_code = 900001 and date = '2024-10-01') then
    raise exception 'old aggregate not pruned';
  end if;
  if not exists (select 1 from harga_barang.national_daily where item_code = 900001 and date = '2025-01-01') then
    raise exception 'aggregate inside 24 months was pruned';
  end if;

  -- the 2026-08-01 row was replaced by 2026-12-12, so add a stale one to check pruning of latest_prices
  insert into harga_barang.premises (premise_code, name) values (900003, 'Shop C');
  insert into harga_barang.latest_prices values (900001, 900003, 5.00, '2026-08-01');

  select count(*) into c_before from harga_barang.latest_prices where item_code = 900001;
  perform harga_barang.apply_import('2026-12-15');   -- second run, empty staging
  select count(*) into c_after from harga_barang.latest_prices where item_code = 900001;
  if c_after <> c_before - 1 then
    raise exception 'stale latest price not pruned (before %, after %)', c_before, c_after;
  end if;

  select count(*) into c_before from harga_barang.latest_prices;
  perform harga_barang.apply_import('2026-12-15');   -- third run changes nothing
  select count(*) into c_after from harga_barang.latest_prices;
  if c_after <> c_before then
    raise exception 'repeat run changed rows';
  end if;
end $$;

select 'ok' as result;
rollback;
