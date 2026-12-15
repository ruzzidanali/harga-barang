-- Read-only functions the website calls through supabase-js .rpc().
-- All run as the caller (security invoker), so they only see what anon may select.

create or replace function harga_barang.search_items(q text, category text default null, lim int default 40)
returns table (item_code int, name text, unit text, item_group text, item_category text)
language sql stable
set search_path = harga_barang, pg_temp
as $$
  with t as (
    select replace(replace(replace(lower(trim(coalesce(q, ''))), '\', '\\'), '%', '\%'), '_', '\_') as q
  ),
  terms as (
    select t.q as term from t where t.q <> ''
    union
    select s.item_term from item_synonyms s, t where t.q <> '' and position(s.term in t.q) > 0
  )
  select i.item_code, i.name, i.unit, i.item_group, i.item_category
  from items i
  where (category is null or i.item_group = category)
    and (
      ((select t.q from t) = '' and category is not null)
      or exists (select 1 from terms where i.search_text like '%' || terms.term || '%')
    )
  order by exists (select 1 from terms where lower(i.name) like terms.term || '%') desc, i.name
  limit greatest(1, least(coalesce(lim, 40), 200));
$$;

create or replace function harga_barang.list_categories()
returns table (item_group text, item_count int)
language sql stable
set search_path = harga_barang, pg_temp
as $$
  select i.item_group, count(*)::int
  from items i
  where i.item_group is not null
  group by i.item_group
  order by i.item_group;
$$;

create or replace function harga_barang.list_districts()
returns table (state text, district text)
language sql stable
set search_path = harga_barang, pg_temp
as $$
  select distinct p.state, p.district
  from premises p
  where p.state is not null and p.district is not null
  order by p.state, p.district;
$$;

create or replace function harga_barang.prices_in_area(codes int[], p_state text, p_district text)
returns table (item_code int, premise_code int, premise_name text, premise_type text, address text, price numeric, price_date date)
language sql stable
set search_path = harga_barang, pg_temp
as $$
  select lp.item_code, p.premise_code, p.name, p.premise_type, p.address, lp.price, lp.price_date
  from latest_prices lp
  join premises p on p.premise_code = lp.premise_code
  where lp.item_code = any (codes)
    and p.state = p_state and p.district = p_district
    and lp.price_date >= current_date - 90
  order by lp.item_code, lp.price, lp.price_date desc
  limit 3000;
$$;

create or replace function harga_barang.item_history(code int, p_state text, months int default 6)
returns table (series text, period date, avg numeric)
language sql stable
set search_path = harga_barang, pg_temp
as $$
  with bound as (
    select (coalesce(max(n.date), current_date) - make_interval(months => greatest(1, least(coalesce(months, 6), 24))))::date as since
    from national_daily n where n.item_code = code
  )
  select 'national', n.date, n.avg from national_daily n, bound
   where n.item_code = code and n.date >= bound.since
  union all
  select 'state', s.week_start, s.avg from state_weekly s, bound
   where s.item_code = code and s.state = p_state and s.week_start >= bound.since
  order by 1, 2;
$$;

create or replace function harga_barang.shop(code int)
returns table (premise_code int, name text, address text, premise_type text, state text, district text)
language sql stable
set search_path = harga_barang, pg_temp
as $$
  select p.premise_code, p.name, p.address, p.premise_type, p.state, p.district
  from premises p where p.premise_code = code;
$$;

create or replace function harga_barang.shop_prices(code int)
returns table (item_code int, name text, unit text, item_group text, price numeric, price_date date)
language sql stable
set search_path = harga_barang, pg_temp
as $$
  select i.item_code, i.name, i.unit, i.item_group, lp.price, lp.price_date
  from latest_prices lp join items i on i.item_code = lp.item_code
  where lp.premise_code = code and lp.price_date >= current_date - 90
  order by i.item_group, i.name;
$$;

create or replace function harga_barang.item_detail(code int)
returns table (item_code int, name text, unit text, item_group text, item_category text)
language sql stable
set search_path = harga_barang, pg_temp
as $$
  select i.item_code, i.name, i.unit, i.item_group, i.item_category from items i where i.item_code = code;
$$;

create or replace function harga_barang.movers(days int default 7, lim int default 5)
returns table (item_code int, name text, unit text, prev_avg numeric, curr_avg numeric, change_pct numeric)
language sql stable
set search_path = harga_barang, pg_temp
as $$
  with w as (
    select max(date) as d, greatest(1, least(coalesce(days, 7), 60)) as k from national_daily
  ),
  agg as (
    select n.item_code,
           avg(n.avg) filter (where n.date >  w.d - w.k)                              as curr_avg,
           avg(n.avg) filter (where n.date <= w.d - w.k and n.date > w.d - 2 * w.k)   as prev_avg
    from national_daily n, w
    where n.date > w.d - 2 * w.k
    group by n.item_code
  ),
  ch as (
    select a.item_code, round(a.prev_avg, 2) as prev_avg, round(a.curr_avg, 2) as curr_avg,
           round((a.curr_avg - a.prev_avg) / a.prev_avg * 100, 1) as change_pct
    from agg a
    where a.prev_avg > 0 and a.curr_avg is not null
  ),
  ranked as (
    (select * from ch where change_pct > 0 order by change_pct desc limit greatest(1, least(coalesce(lim, 5), 20)))
    union all
    (select * from ch where change_pct < 0 order by change_pct asc limit greatest(1, least(coalesce(lim, 5), 20)))
  )
  select r.item_code, i.name, i.unit, r.prev_avg, r.curr_avg, r.change_pct
  from ranked r join items i on i.item_code = r.item_code
  order by r.change_pct desc;
$$;

revoke all on function
  harga_barang.search_items(text, text, int), harga_barang.list_categories(), harga_barang.list_districts(),
  harga_barang.prices_in_area(int[], text, text), harga_barang.item_history(int, text, int),
  harga_barang.shop(int), harga_barang.shop_prices(int), harga_barang.item_detail(int), harga_barang.movers(int, int)
from public;

grant execute on function
  harga_barang.search_items(text, text, int), harga_barang.list_categories(), harga_barang.list_districts(),
  harga_barang.prices_in_area(int[], text, text), harga_barang.item_history(int, text, int),
  harga_barang.shop(int), harga_barang.shop_prices(int), harga_barang.item_detail(int), harga_barang.movers(int, int)
to anon, authenticated;
