import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { safeEqual } from "@/lib/token";

// Called by the import worker after new data lands, so cached pages and lists refresh straight away.
export async function POST(req: NextRequest) {
  const expected = process.env.REVALIDATE_TOKEN;
  if (!expected) return NextResponse.json({ error: "REVALIDATE_TOKEN is not set" }, { status: 500 });
  if (!safeEqual(req.headers.get("x-revalidate-token") ?? "", expected)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  revalidatePath("/", "layout");
  return NextResponse.json({ ok: true });
}
