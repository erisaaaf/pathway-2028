// Calendar-date utilities. Civil dates (birthdays, provider reference dates) are handled
// as YYYY-MM-DD strings so they never shift across timezones.

export type CivilDate = { y: number; m: number; d: number };

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function parseCivilDate(value: string): CivilDate | null {
  const match = ISO_DATE.exec(value.slice(0, 10));
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (m < 1 || m > 12 || d < 1 || d > daysInMonth(y, m)) return null;
  return { y, m, d };
}

export function isLeapYear(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

export function daysInMonth(y: number, m: number): number {
  return [31, isLeapYear(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1] ?? 30;
}

/**
 * Completed years of age on `on`. A 29 February birthday is treated as reached on
 * 1 March in non-leap years (documented in TECHNICAL_DECISIONS.md, TD-11). Providers that
 * use a different convention must be represented with an explicit fixed reference date.
 */
export function ageOn(birth: string, on: string): number | null {
  const b = parseCivilDate(birth);
  const o = parseCivilDate(on);
  if (!b || !o) return null;
  let age = o.y - b.y;
  const birthdayPassed = o.m > b.m || (o.m === b.m && o.d >= b.d);
  if (!birthdayPassed) age -= 1;
  return age;
}

/**
 * "Europe/Pristina" is the product default (Doc 01/10) and stays the stored, user-facing value,
 * but it is NOT an IANA identifier (tzdata's zone1970.tab assigns Kosovo, XK, to Europe/Belgrade:
 * CET/CEST, same DST rules). Resolution order (IMPLEMENTATION_AUDIT C-01):
 *   1. a zone the runtime's tz database accepts natively is used as-is (future-proof if
 *      tzdata ever adds Europe/Pristina);
 *   2. otherwise a known alias;
 *   3. otherwise the Kosovo default. Inputs are validated with isValidTimeZone() at the API,
 *      so step 3 only protects against legacy/corrupt rows.
 */
export const DEFAULT_TIMEZONE_LABEL = "Europe/Pristina";
const FALLBACK_IANA_ZONE = "Europe/Belgrade";
const TZ_ALIASES: Record<string, string> = { "Europe/Pristina": FALLBACK_IANA_ZONE, "Europe/Prishtina": FALLBACK_IANA_ZONE };

function nativelySupported(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export function resolveTimeZone(tz: string | null | undefined): string {
  const value = tz?.trim() || DEFAULT_TIMEZONE_LABEL;
  if (nativelySupported(value)) return value;
  const alias = TZ_ALIASES[value];
  if (alias && nativelySupported(alias)) return alias;
  return FALLBACK_IANA_ZONE;
}

/** True when the value is a real IANA zone or a supported alias. Used for input validation. */
export function isValidTimeZone(tz: string): boolean {
  return nativelySupported(tz) || tz in TZ_ALIASES;
}

/** Today's civil date in an IANA timezone. */
export function todayIn(timeZone: string, now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: resolveTimeZone(timeZone),
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function daysBetween(fromIso: string, toIso: string): number {
  const a = Date.parse(fromIso.slice(0, 10) + "T00:00:00Z");
  const b = Date.parse(toIso.slice(0, 10) + "T00:00:00Z");
  return Math.round((b - a) / 86_400_000);
}
