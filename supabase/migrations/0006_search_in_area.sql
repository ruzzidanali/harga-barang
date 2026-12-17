-- Search that knows the person's district: items sold there come first, each with the cheapest
-- local price and how many shops in the district have it (prices from the last 90 days).
-- Items with no record there are still returned (shop_count 0) so the site can list them separately.

create or replace function harga_barang.search_items_in_area(
  q text, category text, p_state text, p_district text, lim int default 60)
returns table (
  item_code int, name text, unit text, item_group text, item_category text,
  shop_count int, min_price numeric, latest_date date, ord int)
language sql stable
set search_path = harga_barang, pg_temp
as $$
  with found as (
    select s.*
    from search_items(q, category, greatest(1, least(coalesce(lim, 60), 200))) with ordinality as s(item_code, name, unit, item_group, item_category, s_ord)
  ),
  local as (
    select lp.item_code, count(*)::int as shop_count, min(lp.price) as min_price, max(lp.price_date) as latest_date
    from latest_prices lp
    join premises p on p.premise_code = lp.premise_code
    where lp.item_code in (select f.item_code from found f)
      and p.state = p_state and p.district = p_district
      and lp.price_date >= current_date - 90
    group by lp.item_code
  )
  select f.item_code, f.name, f.unit, f.item_group, f.item_category,
         coalesce(l.shop_count, 0), l.min_price, l.latest_date,
         (row_number() over (order by (l.shop_count is not null) desc, f.s_ord))::int
  from found f
  left join local l on l.item_code = f.item_code
  order by 9;
$$;

revoke all on function harga_barang.search_items_in_area(text, text, text, text, int) from public;
grant execute on function harga_barang.search_items_in_area(text, text, text, text, int) to anon, authenticated;
