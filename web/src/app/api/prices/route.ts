import { NextResponse, type NextRequest } from "next/server";
import { itemsByCodes, pricesInArea } from "@/lib/db";

// GET /api/prices?codes=1,2&state=Selangor&district=Petaling → item names + latest prices in that district.
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const state = sp.get("state")?.trim();
  const district = sp.get("district")?.trim();
  if (!state || !district) return NextResponse.json({ error: "state and district are required" }, { status: 400 });

  const codes = [...new Set((sp.get("codes") ?? "").split(",").filter((c) => /^\d{1,9}$/.test(c)).map(Number))].slice(0, 50);
  if (codes.length === 0) return NextResponse.json({ items: [], prices: [] });

  try {
    const [items, prices] = await Promise.all([itemsByCodes(codes), pricesInArea(codes, { state, district })]);
    return NextResponse.json(
      { items, prices: prices.map((p) => ({ ...p, price: Number(p.price) })) },
      { headers: { "Cache-Control": "public, max-age=300, s-maxage=1800" } },
    );
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "unavailable" }, { status: 503 });
  }
}
