import { cookies } from "next/headers";
import { parseArea, type Area } from "./area";
import { parseLang, type Lang } from "./i18n";

export const AREA_COOKIE = "hb_area";
export const LANG_COOKIE = "hb_lang";

export async function getArea(): Promise<Area | null> {
  return parseArea((await cookies()).get(AREA_COOKIE)?.value);
}

export async function getLang(): Promise<Lang> {
  return parseLang((await cookies()).get(LANG_COOKIE)?.value);
}
