// Server-side data access. Every call goes through the read-only functions in schema harga_barang.
import { createClient } from "@supabase/supabase-js";
import { unstable_cache } from "next/cache";
import type { Area } from "./area";

export type Item = { item_code: number; name: string; unit: string | null; item_group: string | null; item_category: string | null };
export type AreaItem = Item & { shop_count: number; min_price: number | null; latest_date: string | null; ord: number };
export type Category = { item_group: string; item_count: number };
export type AreaPriceRow = {
  item_code: number;
  premise_code: number;
  premise_name: string;
  premise_type: string | null;
  address: string | null;
  price: number;
  price_date: string;
};
export type HistoryRow = { series: "national" | "state"; period: string; avg: number };
export type Shop = { premise_code: number; name: string; address: string | null; premise_type: string | null; state: string | null; district: string | null };
export type ShopPrice = { item_code: number; name: string; unit: string | null; item_group: string | null; price: number; price_date: string };
export type Mover = { item_code: number; name: string; unit: string | null; prev_avg: number; curr_avg: number; change_pct: number };
export type DataStatus = { last_data_date: string | null; finished_at: string | null };

function client() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY are not set");
  return createClient(url, key, { db: { schema: "harga_barang" }, auth: { persistSession: false } });
}

async function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T[]> {
  const { data, error } = await client().rpc(fn, args);
  if (error) throw new Error(`${fn}: ${error.message}`);
  return (data ?? []) as T[];
}

// Data that is the same for everyone is cached for 6 hours; the import's revalidate call clears it sooner.
const SIX_HOURS = 6 * 60 * 60;
const shared = <A extends unknown[], R>(fn: (...a: A) => Promise<R>, key: string) =>
  unstable_cache(fn, ["hb", key], { revalidate: SIX_HOURS, tags: ["hb-data"] });

export const searchItems = (q: string, category?: string | null) =>
  rpc<Item>("search_items", { q, category: category ?? null, lim: 60 });

export const searchItemsInArea = (q: string, category: string | null | undefined, area: Area) =>
  rpc<AreaItem>("search_items_in_area", { q, category: category ?? null, p_state: area.state, p_district: area.district, lim: 80 });

export const listCategories = shared(() => rpc<Category>("list_categories"), "categories");

export const listDistricts = shared(() => rpc<Area>("list_districts"), "districts");

export const pricesInArea = (codes: number[], area: Area) =>
  rpc<AreaPriceRow>("prices_in_area", { codes, p_state: area.state, p_district: area.district });

export const itemHistory = shared(
  (code: number, state: string, months: number) => rpc<HistoryRow>("item_history", { code, p_state: state, months }),
  "history",
);

export const itemDetail = shared(async (code: number) => (await rpc<Item>("item_detail", { code }))[0] ?? null, "item");

export const shop = shared(async (code: number) => (await rpc<Shop>("shop", { code }))[0] ?? null, "shop");

export async function itemsByCodes(codes: number[]): Promise<Item[]> {
  if (codes.length === 0) return [];
  const { data, error } = await client()
    .from("items")
    .select("item_code, name, unit, item_group, item_category")
    .in("item_code", codes);
  if (error) throw new Error(`items: ${error.message}`);
  return (data ?? []) as Item[];
}

export const shopPrices = (code: number) => rpc<ShopPrice>("shop_prices", { code });

export const movers = shared(() => rpc<Mover>("movers", { days: 7, lim: 5 }), "movers");

export const dataStatus = shared(async (): Promise<DataStatus> => {
  const { data, error } = await client().from("data_status").select("last_data_date, finished_at").maybeSingle();
  if (error) throw new Error(`data_status: ${error.message}`);
  return (data as DataStatus | null) ?? { last_data_date: null, finished_at: null };
}, "status");
