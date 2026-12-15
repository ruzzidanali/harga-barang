-- Final-review fixes: per-item cap in prices_in_area, whole-word synonyms. Rolled back.
begin;

do $$
declare n int;
begin
  insert into harga_barang.items (item_code, name, unit, item_group, item_category, search_text) values
    (930001, 'AYAM BERSIH', '1kg', 'G', 'C', 'ayam bersih g c'),
    (930002, 'GULA PASIR', '1kg', 'G', 'C', 'gula pasir g c'),
    (930003, 'MINYAK MASAK', '1kg', 'G', 'C', 'minyak masak g c'),
    (930004, 'TELUR AYAM', '10', 'G', 'C', 'telur ayam g c'),
    (930005, 'MI KUNING', '500g', 'G', 'C', 'mi kuning g c');
  insert into harga_barang.premises (premise_code, name, state, district)
    select 930000 + g, 'Shop ' || g, 'Selangor', 'Petaling' from generate_series(1, 350) g;
  -- 350 shops sell ayam, and 1 shop sells gula (highest item code)
  insert into harga_barang.latest_prices select 930001, 930000 + g, 10 + g / 100.0, current_date from generate_series(1, 350) g;
  insert into harga_barang.latest_prices values (930002, 930001, 3.00, current_date);

  select count(*) into n from harga_barang.prices_in_area(array[930001, 930002], 'Selangor', 'Petaling') where item_code = 930002;
  if n <> 1 then raise exception 'item with the higher code lost its rows (got %)', n; end if;
  select count(*) into n from harga_barang.prices_in_area(array[930001], 'Selangor', 'Petaling');
  if n <> 300 then raise exception 'expected 300 cheapest rows per item, got %', n; end if;

  if exists (select 1 from harga_barang.search_items('noodles') s where s.item_code = 930003) then
    raise exception 'noodles matched minyak';
  end if;
  if not exists (select 1 from harga_barang.search_items('noodles') s where s.item_code = 930005) then
    raise exception 'noodles did not find mi kuning';
  end if;
  if exists (select 1 from harga_barang.search_items('eggplant') s where s.item_code = 930004) then
    raise exception 'eggplant matched telur';
  end if;
  if not exists (select 1 from harga_barang.search_items('chicken egg') s where s.item_code = 930004) then
    raise exception 'chicken egg did not find telur ayam';
  end if;
  if not exists (select 1 from harga_barang.search_items('miny') s where s.item_code = 930003) then
    raise exception 'typed prefix search broke';
  end if;
end $$;

select 'ok' as result;
rollback;
