import { createHmac, timingSafeEqual } from "node:crypto";
import { resolveTimeZone } from "@/modules/shared/dates";

export const DIGEST_TEMPLATE_VERSION = "v1";
export const DEFAULT_TIMEZONE = "Europe/Pristina";

const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;
export type Weekday = (typeof WEEKDAYS)[number];

export interface LocalParts {
  date: string; // YYYY-MM-DD
  weekday: Weekday;
  hour: number;
  minute: number;
}

/** Wall-clock parts in an IANA zone — DST-safe because Intl applies the zone's rules. */
export function localParts(now: Date, timeZone: string): LocalParts {
  const f = new Intl.DateTimeFormat("en-US", {
    timeZone: resolveTimeZone(timeZone),
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const parts = Object.fromEntries(f.formatToParts(now).map((p) => [p.type, p.value]));
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    weekday: String(parts.weekday).toLowerCase().slice(0, 3) as Weekday,
    hour: Number(parts.hour),
    minute: Number(parts.minute),
  };
}

export interface DigestSchedule {
  enabled: boolean;
  day: Weekday; // default "sun"
  hour: number; // local hour, default 9
  timeZone: string;
  paused: boolean;
}

/**
 * The cron runs hourly. A user's digest is due when, in their own timezone, it is the
 * configured weekday and the local hour has reached the configured hour. The period key
 * makes generation idempotent: one digest per user per period per template version.
 */
export function digestDue(now: Date, s: DigestSchedule): { due: boolean; periodKey: string; localDate: string } {
  const p = localParts(now, s.timeZone);
  const periodKey = `${p.date}:${DIGEST_TEMPLATE_VERSION}`;
  const due = s.enabled && !s.paused && p.weekday === s.day && p.hour >= s.hour;
  return { due, periodKey, localDate: p.date };
}

export function digestIdempotencyKey(userId: string, periodKey: string): string {
  return `digest:${userId}:${periodKey}`;
}

export interface QuietHours {
  start: string; // "22:00"
  end: string; // "07:00"
}

/** True if `now` falls in quiet hours (supports ranges over midnight). */
export function inQuietHours(now: Date, timeZone: string, q: QuietHours | null): boolean {
  if (!q) return false;
  const p = localParts(now, timeZone);
  const mins = p.hour * 60 + p.minute;
  const toMin = (s: string) => {
    const [h, m] = s.split(":").map(Number);
    return (h ?? 0) * 60 + (m ?? 0);
  };
  const a = toMin(q.start);
  const b = toMin(q.end);
  if (a === b) return false;
  return a < b ? mins >= a && mins < b : mins >= a || mins < b;
}

export function notificationDedupeKey(userId: string, event: string, targetId: string, variant = ""): string {
  return [event, userId, targetId, variant].filter(Boolean).join(":");
}

/** Bounded exponential backoff with jitter (Doc 12 §6). Returns null when attempts are exhausted. */
export function nextRetryDelayMs(attempt: number, maxAttempts = 5, baseMs = 60_000, rand = Math.random): number | null {
  if (attempt >= maxAttempts) return null;
  const exp = baseMs * 2 ** (attempt - 1);
  return Math.round(Math.min(exp, 6 * 3_600_000) * (0.8 + rand() * 0.4));
}

/** Signed, stateless unsubscribe tokens: HMAC(userId:scope). */
export function signUnsubscribe(userId: string, scope: "digest" | "all", secret: string): string {
  const mac = createHmac("sha256", secret).update(`${userId}:${scope}`).digest("base64url");
  return Buffer.from(`${userId}:${scope}:${mac}`).toString("base64url");
}

export function verifyUnsubscribe(token: string, secret: string): { userId: string; scope: "digest" | "all" } | null {
  let decoded: string;
  try {
    decoded = Buffer.from(token, "base64url").toString("utf8");
  } catch {
    return null;
  }
  const [userId, scope, mac] = decoded.split(":");
  if (!userId || (scope !== "digest" && scope !== "all") || !mac) return null;
  const expected = createHmac("sha256", secret).update(`${userId}:${scope}`).digest("base64url");
  const a = Buffer.from(mac);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return { userId, scope };
}
