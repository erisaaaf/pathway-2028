import { en, sq, type Dictionary } from "./dictionaries";
import { DEFAULT_TIMEZONE_LABEL, resolveTimeZone } from "@/modules/shared/dates";

export type Locale = "en" | "sq";
export const LOCALES: Locale[] = ["en", "sq"];
export const LOCALE_COOKIE = "p28_locale";

export function getDictionary(locale: Locale): Dictionary {
  return locale === "sq" ? sq : en;
}

export function isLocale(v: unknown): v is Locale {
  return v === "en" || v === "sq";
}

/** Simple {placeholder} interpolation. */
export function fmt(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? `{${k}}`));
}

export function formatDate(iso: string | null | undefined, locale: Locale, timeZone: string = DEFAULT_TIMEZONE_LABEL, withTime = false): string {
  if (!iso) return "";
  const date = iso.length === 10 ? new Date(iso + "T12:00:00Z") : new Date(iso);
  return new Intl.DateTimeFormat(locale === "sq" ? "sq-AL" : "en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
    timeZone: iso.length === 10 ? "UTC" : resolveTimeZone(timeZone),
  }).format(date);
}

export function formatMoney(amount: number | null | undefined, currency: string | null | undefined, locale: Locale): string | null {
  if (amount == null || !currency) return null;
  try {
    return new Intl.NumberFormat(locale === "sq" ? "sq-AL" : "en-GB", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
  } catch {
    return `${amount} ${currency}`;
  }
}
