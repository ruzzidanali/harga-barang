-- Fixes from the final review.
-- 1. prices_in_area: cap rows PER ITEM (cheapest 300), not 3000 overall, so long lists never lose whole items.
-- 2. search_items: English synonyms match whole words only ("eggplant" is not "egg"),
--    and their Malay term must start a word in the item ("mi" ≠ "minyak").

create or replace function harga_barang.prices_in_area(codes int[], p_state text, p_district text)
returns table (item_code int, premise_code int, premise_name text, premise_type text, address text, price numeric, price_date date)
language sql stable
set search_path = harga_barang, pg_temp
as $$
  select r.item_code, r.premise_code, r.premise_name, r.premise_type, r.address, r.price, r.price_date
  from (
    select lp.item_code, p.premise_code, p.name as premise_name, p.premise_type, p.address, lp.price, lp.price_date,
           row_number() over (partition by lp.item_code order by lp.price, lp.price_date desc, p.premise_code) as rn
    from latest_prices lp
    join premises p on p.premise_code = lp.premise_code
    where lp.item_code = any (codes[1:50])
      and p.state = p_state and p.district = p_district
      and lp.price_date >= current_date - 90
  ) r
  where r.rn <= 300
  order by r.item_code, r.price, r.price_date desc;
$$;

create or replace function harga_barang.search_items(q text, category text default null, lim int default 40)
returns table (item_code int, name text, unit text, item_group text, item_category text)
language sql stable
set search_path = harga_barang, pg_temp
as $$
  with t as (
    select lower(trim(coalesce(q, ''))) as raw
  ),
  typed as (   -- what the person typed: substring match, so "miny" finds "minyak"
    select replace(replace(replace(t.raw, '\', '\\'), '%', '\%'), '_', '\_') as term from t where t.raw <> ''
  ),
  syn as (     -- English words found as whole words in the query → Malay word that must start a word in the item
    select s.item_term as term
    from item_synonyms s, t
    where t.raw <> '' and t.raw ~ ('\m' || s.term || '\M')
  )
  select i.item_code, i.name, i.unit, i.item_group, i.item_category
  from items i
  where (category is null or i.item_group = category)
    and (
      ((select t.raw from t) = '' and category is not null)
      or exists (select 1 from typed where i.search_text like '%' || typed.term || '%')
      or exists (select 1 from syn where i.search_text ~ ('\m' || syn.term || '\M'))
    )
  order by
    (exists (select 1 from typed where lower(i.name) like typed.term || '%')
      or exists (select 1 from syn where lower(i.name) ~ ('^' || syn.term || '\M'))) desc,
    i.name
  limit greatest(1, least(coalesce(lim, 40), 200));
$$;

revoke all on function harga_barang.prices_in_area(int[], text, text), harga_barang.search_items(text, text, int) from public;
grant execute on function harga_barang.prices_in_area(int[], text, text), harga_barang.search_items(text, text, int) to anon, authenticated;
