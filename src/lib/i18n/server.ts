import "server-only";
import { cookies, headers } from "next/headers";
import { getDictionary, isLocale, LOCALE_COOKIE, type Locale } from "./index";

/** Locale: explicit cookie (set from preferences) → Accept-Language → English. */
export async function getLocale(): Promise<Locale> {
  const c = (await cookies()).get(LOCALE_COOKIE)?.value;
  if (isLocale(c)) return c;
  const al = (await headers()).get("accept-language") ?? "";
  return /^sq\b/i.test(al) ? "sq" : "en";
}

export async function getT() {
  const locale = await getLocale();
  return { locale, t: getDictionary(locale) };
}
