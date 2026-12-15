-- Read API used by the website. Rolled back.
begin;

do $$
declare
  n int;
  first_premise int;
begin
  insert into harga_barang.items (item_code, name, unit, item_group, item_category, search_text) values
    (910001, 'AYAM BERSIH - STANDARD', '1kg', 'BARANGAN SEGAR', 'AYAM', 'ayam bersih - standard barangan segar ayam'),
    (910002, 'TELUR AYAM GRED A', '10 biji', 'BARANGAN SEGAR', 'TELUR', 'telur ayam gred a barangan segar telur'),
    (910003, 'GULA PASIR', '1kg', 'BARANGAN KERING', 'GULA', 'gula pasir barangan kering gula');
  insert into harga_barang.premises (premise_code, name, address, premise_type, state, district) values
    (910001, 'Kedai A', 'Jalan A', 'Pasar Raya', 'Selangor', 'Petaling'),
    (910002, 'Kedai B', 'Jalan B', 'Pasar Basah', 'Selangor', 'Petaling'),
    (910003, 'Kedai C', 'Jalan C', 'Kedai Runcit', 'Selangor', 'Klang');
  insert into harga_barang.latest_prices values
    (910001, 910001, 11.50, current_date - 2),
    (910001, 910002,  9.90, current_date - 3),
    (910001, 910003,  8.00, current_date - 1),     -- other district
    (910003, 910002,  2.85, current_date - 120);   -- too old
  insert into harga_barang.national_daily (item_code, date, avg, min, max, median, n)
    select 910001, d::date, case when d >= current_date - 6 then 12.00 else 10.00 end, 9, 13, 10, 5
    from generate_series(current_date - 13, current_date, interval '1 day') d;
  insert into harga_barang.state_weekly values (910001, 'Selangor', date_trunc('week', current_date)::date, 11, 9, 13, 4);

  -- search
  select count(*) into n from harga_barang.search_items('chicken') s where s.item_code = 910001;
  if n <> 1 then raise exception 'chicken does not find ayam'; end if;
  select count(*) into n from harga_barang.search_items('zzzqqq');
  if n <> 0 then raise exception 'nonsense search found rows'; end if;
  select count(*) into n from harga_barang.search_items('', 'BARANGAN KERING') s where s.item_code = 910003;
  if n <> 1 then raise exception 'category browse failed'; end if;
  select s.item_code into first_premise from harga_barang.search_items('ayam') s limit 1;
  if first_premise <> 910001 then raise exception 'name starting with the term should come first, got %', first_premise; end if;

  -- prices in area
  select count(*) into n from harga_barang.prices_in_area(array[910001, 910003], 'Selangor', 'Petaling');
  if n <> 2 then raise exception 'prices_in_area expected 2 rows, got %', n; end if;
  select p.premise_code into first_premise from harga_barang.prices_in_area(array[910001], 'Selangor', 'Petaling') p limit 1;
  if first_premise <> 910002 then raise exception 'cheapest not first'; end if;

  -- history, movers, districts, shop
  select count(*) into n from harga_barang.item_history(910001, 'Selangor', 3) h where h.series = 'national';
  if n <> 14 then raise exception 'history national rows %', n; end if;
  select count(*) into n from harga_barang.item_history(910001, 'Selangor', 3) h where h.series = 'state';
  if n <> 1 then raise exception 'history state rows %', n; end if;
  if not exists (select 1 from harga_barang.movers(7, 5) m where m.item_code = 910001 and m.change_pct > 0) then
    raise exception 'movers missed the rise';
  end if;
  if (select count(*) from harga_barang.list_districts() d where d.state = 'Selangor' and d.district in ('Petaling','Klang')) <> 2 then
    raise exception 'list_districts';
  end if;
  if (select count(*) from harga_barang.shop_prices(910002)) <> 1 then
    raise exception 'shop_prices should skip the 120-day-old price';
  end if;
  if (select name from harga_barang.shop(910001)) <> 'Kedai A' then raise exception 'shop()'; end if;
  if (select name from harga_barang.item_detail(910003)) <> 'GULA PASIR' then raise exception 'item_detail()'; end if;
  if not exists (select 1 from harga_barang.list_categories() c where c.item_group = 'BARANGAN SEGAR' and c.item_count >= 2) then
    raise exception 'list_categories';
  end if;

  -- privileges
  if not has_function_privilege('anon', 'harga_barang.search_items(text, text, int)', 'EXECUTE') then
    raise exception 'anon cannot execute search_items';
  end if;
  if has_function_privilege('anon', 'harga_barang.apply_import(date)', 'EXECUTE') then
    raise exception 'anon can execute apply_import';
  end if;
end $$;

select 'ok' as result;
rollback;
