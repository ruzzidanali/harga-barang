-- Harga Barang: schema, tables, staging, grants, RLS.
-- Lives in the shared "Dev Data" Supabase project under its own schema.

create schema if not exists harga_barang;

-- ---------------------------------------------------------------- lookups
create table harga_barang.items (
  item_code     int primary key,
  name          text not null,
  unit          text,
  item_group    text,
  item_category text,
  search_text   text not null
);
create index items_group_idx on harga_barang.items (item_group);

create table harga_barang.premises (
  premise_code int primary key,
  name         text not null,
  address      text,
  premise_type text,
  state        text,
  district     text,
  lat          double precision,
  lng          double precision,
  geo_source   text
);
create index premises_area_idx on harga_barang.premises (state, district);

-- ---------------------------------------------------------------- prices
create table harga_barang.latest_prices (
  item_code    int not null,
  premise_code int not null,
  price        numeric(10,2) not null,
  price_date   date not null,
  primary key (item_code, premise_code)
);
create index latest_prices_item_date_idx on harga_barang.latest_prices (item_code, price_date);
create index latest_prices_premise_idx on harga_barang.latest_prices (premise_code);

create table harga_barang.national_daily (
  item_code int not null,
  date      date not null,
  avg       numeric(10,2) not null,
  min       numeric(10,2) not null,
  max       numeric(10,2) not null,
  median    numeric(10,2) not null,
  n         int not null,
  primary key (item_code, date)
);
create index national_daily_date_idx on harga_barang.national_daily (date);

create table harga_barang.state_weekly (
  item_code  int not null,
  state      text not null,
  week_start date not null,
  avg        numeric(10,2) not null,
  min        numeric(10,2) not null,
  max        numeric(10,2) not null,
  n          int not null,
  primary key (item_code, state, week_start)
);

create table harga_barang.district_monthly (
  item_code int not null,
  state     text not null,
  district  text not null,
  month     date not null,
  avg       numeric(10,2) not null,
  min       numeric(10,2) not null,
  max       numeric(10,2) not null,
  n         int not null,
  primary key (item_code, state, district, month)
);

-- ---------------------------------------------------------------- search help
create table harga_barang.item_synonyms (
  term      text primary key,   -- English word as a person types it (lower case)
  item_term text not null       -- Malay word found in PriceCatcher item names (lower case)
);

insert into harga_barang.item_synonyms (term, item_term) values
  ('chicken', 'ayam'), ('egg', 'telur'), ('eggs', 'telur'), ('rice', 'beras'),
  ('cooking oil', 'minyak masak'), ('oil', 'minyak'), ('sugar', 'gula'), ('flour', 'tepung'),
  ('onion', 'bawang'), ('garlic', 'bawang putih'), ('shallot', 'bawang merah'),
  ('beef', 'daging lembu'), ('mutton', 'daging kambing'), ('meat', 'daging'),
  ('fish', 'ikan'), ('prawn', 'udang'), ('shrimp', 'udang'), ('squid', 'sotong'),
  ('crab', 'ketam'), ('milk', 'susu'), ('bread', 'roti'), ('potato', 'kentang'),
  ('tomato', 'tomato'), ('cabbage', 'kubis'), ('chilli', 'cili'), ('chili', 'cili'),
  ('salt', 'garam'), ('coffee', 'kopi'), ('tea', 'teh'), ('noodles', 'mi'),
  ('noodle', 'mi'), ('vermicelli', 'bihun'), ('ginger', 'halia'), ('carrot', 'lobak merah'),
  ('cucumber', 'timun'), ('spinach', 'bayam'), ('mustard greens', 'sawi'),
  ('long bean', 'kacang panjang'), ('eggplant', 'terung'), ('brinjal', 'terung'),
  ('coconut', 'kelapa'), ('banana', 'pisang'), ('apple', 'epal'), ('orange', 'oren'),
  ('soy sauce', 'kicap'), ('anchovies', 'ikan bilis'), ('anchovy', 'ikan bilis'),
  ('mackerel', 'kembung'), ('tilapia', 'tilapia'), ('condensed milk', 'susu pekat'),
  ('butter', 'mentega'), ('margarine', 'marjerin'), ('biscuit', 'biskut'),
  ('detergent', 'serbuk pencuci'), ('soap', 'sabun'), ('diaper', 'lampin'),
  ('lime', 'limau'), ('lemongrass', 'serai'), ('chicken egg', 'telur ayam');

-- ---------------------------------------------------------------- import log
create table harga_barang.import_runs (
  id             bigint generated always as identity primary key,
  started_at     timestamptz not null default now(),
  finished_at    timestamptz,
  status         text not null check (status in ('running','ok','failed')),
  months_read    text,
  last_data_date date,
  rows_read      bigint,
  message        text
);

create view harga_barang.data_status as
  select last_data_date, finished_at
  from harga_barang.import_runs
  where status = 'ok'
  order by finished_at desc nulls last
  limit 1;

-- ---------------------------------------------------------------- staging (worker only)
create unlogged table harga_barang.stg_items            (like harga_barang.items);
create unlogged table harga_barang.stg_premises         (like harga_barang.premises);
create unlogged table harga_barang.stg_latest           (like harga_barang.latest_prices);
create unlogged table harga_barang.stg_national         (like harga_barang.national_daily);
create unlogged table harga_barang.stg_state_weekly     (like harga_barang.state_weekly);
create unlogged table harga_barang.stg_district_monthly (like harga_barang.district_monthly);

-- ---------------------------------------------------------------- access
revoke all on all tables in schema harga_barang from public, anon, authenticated;
grant usage on schema harga_barang to anon, authenticated, service_role;

grant select on
  harga_barang.items, harga_barang.premises, harga_barang.latest_prices,
  harga_barang.national_daily, harga_barang.state_weekly, harga_barang.district_monthly,
  harga_barang.item_synonyms, harga_barang.data_status
to anon, authenticated;

alter table harga_barang.items            enable row level security;
alter table harga_barang.premises         enable row level security;
alter table harga_barang.latest_prices    enable row level security;
alter table harga_barang.national_daily   enable row level security;
alter table harga_barang.state_weekly     enable row level security;
alter table harga_barang.district_monthly enable row level security;
alter table harga_barang.item_synonyms    enable row level security;
alter table harga_barang.import_runs      enable row level security;

create policy read_all on harga_barang.items            for select using (true);
create policy read_all on harga_barang.premises         for select using (true);
create policy read_all on harga_barang.latest_prices    for select using (true);
create policy read_all on harga_barang.national_daily   for select using (true);
create policy read_all on harga_barang.state_weekly     for select using (true);
create policy read_all on harga_barang.district_monthly for select using (true);
create policy read_all on harga_barang.item_synonyms    for select using (true);
-- import_runs: no policy, so only the owner (the worker's postgres role) sees rows.
-- data_status is a view owned by postgres, so anon reads the one public row through it.
