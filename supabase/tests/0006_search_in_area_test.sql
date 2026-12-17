-- search_items_in_area: items sold in the district first, with local cheapest price and shop count. Rolled back.
begin;

do $$
declare r record;
begin
  insert into harga_barang.items (item_code, name, unit, item_group, item_category, search_text) values
    (940001, 'BERAS BASMATHI - FAIZA (KASHMIR)', '1kg', 'BARANGAN KERING', 'BERAS', 'beras basmathi - faiza (kashmir) barangan kering beras'),
    (940002, 'BERAS SUPER TEMPATAN', '5kg', 'BARANGAN KERING', 'BERAS', 'beras super tempatan barangan kering beras'),
    (940003, 'BERAS WANGI', '5kg', 'BARANGAN KERING', 'BERAS', 'beras wangi barangan kering beras');
  insert into harga_barang.premises (premise_code, name, state, district) values
    (940001, 'Kedai Bachok 1', 'Kelantan', 'Bachok'),
    (940002, 'Kedai Bachok 2', 'Kelantan', 'Bachok'),
    (940003, 'Kedai KB', 'Kelantan', 'Kota Bharu');
  insert into harga_barang.latest_prices values
    (940002, 940001, 17.50, current_date - 1),
    (940002, 940002, 16.90, current_date - 3),
    (940001, 940003, 9.00, current_date - 1),     -- basmathi only in Kota Bharu
    (940003, 940001, 30.00, current_date - 120);  -- too old to count

  -- the one sold in Bachok comes first, with 2 shops and the cheapest price
  select * into r from harga_barang.search_items_in_area('beras', null, 'Kelantan', 'Bachok') where item_code between 940001 and 940003 order by ord limit 1;
  if r.item_code <> 940002 or r.shop_count <> 2 or r.min_price <> 16.90 then
    raise exception 'first row wrong: % % %', r.item_code, r.shop_count, r.min_price;
  end if;

  -- not sold there (or only an expired price): still returned, with 0 shops and no price
  select * into r from harga_barang.search_items_in_area('beras', null, 'Kelantan', 'Bachok') where item_code = 940001;
  if r.shop_count <> 0 or r.min_price is not null then raise exception 'basmathi should have no record in Bachok'; end if;
  select * into r from harga_barang.search_items_in_area('beras', null, 'Kelantan', 'Bachok') where item_code = 940003;
  if r.shop_count <> 0 then raise exception 'a 120-day-old price must not count'; end if;

  -- category browse works too
  if not exists (select 1 from harga_barang.search_items_in_area('', 'BARANGAN KERING', 'Kelantan', 'Bachok') where item_code = 940002 and shop_count = 2) then
    raise exception 'category browse in area failed';
  end if;

  if not has_function_privilege('anon', 'harga_barang.search_items_in_area(text, text, text, text, int)', 'EXECUTE') then
    raise exception 'anon cannot execute search_items_in_area';
  end if;
end $$;

select 'ok' as result;
rollback;
