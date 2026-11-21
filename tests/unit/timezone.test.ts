import { describe, expect, it } from "vitest";
import { isValidTimeZone, resolveTimeZone, todayIn } from "@/modules/shared/dates";
import { formatDate } from "@/lib/i18n";

describe("timezone resolver", () => {
  it("maps the user-facing Europe/Pristina label to the IANA zone for Kosovo", () => {
    expect(resolveTimeZone("Europe/Pristina")).toBe("Europe/Belgrade");
    expect(resolveTimeZone("Europe/Prishtina")).toBe("Europe/Belgrade");
    expect(resolveTimeZone(null)).toBe("Europe/Belgrade");
    expect(resolveTimeZone("  ")).toBe("Europe/Belgrade");
  });
  it("keeps real IANA zones unchanged and falls back only for invalid values", () => {
    expect(resolveTimeZone("America/Toronto")).toBe("America/Toronto");
    expect(resolveTimeZone("Europe/Vienna")).toBe("Europe/Vienna");
    expect(resolveTimeZone("Mars/Olympus")).toBe("Europe/Belgrade");
  });
  it("validates input: aliases and IANA zones accepted, garbage rejected", () => {
    expect(isValidTimeZone("Europe/Pristina")).toBe(true);
    expect(isValidTimeZone("Asia/Tokyo")).toBe(true);
    expect(isValidTimeZone("Mars/Olympus")).toBe(false);
  });
  it("produces Kosovo local dates/times across DST (CET winter, CEST summer)", () => {
    expect(todayIn("Europe/Pristina", new Date("2026-11-21T23:30:00Z"))).toBe("2026-11-22"); // 00:30 CET
    expect(todayIn("Europe/Pristina", new Date("2027-07-01T22:30:00Z"))).toBe("2027-07-02"); // 00:30 CEST
    expect(formatDate("2026-11-21T23:30:00Z", "en", "Europe/Pristina", true)).toContain("22 Nov 2026");
  });
});
