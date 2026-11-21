import { describe, expect, it } from "vitest";
import { digestDue, inQuietHours, nextRetryDelayMs, signUnsubscribe, verifyUnsubscribe, localParts } from "@/modules/notifications/schedule";
import { buildDigest, type DigestItem } from "@/modules/notifications/digest";
import { scoreMatch } from "@/modules/matching/score";
import { suggestRoadmap } from "@/modules/roadmap/generate";

const sched = { enabled: true, day: "sun" as const, hour: 9, timeZone: "Europe/Pristina", paused: false };

describe("Sunday digest scheduling (Europe/Pristina)", () => {
  it("is due on Sunday at 09:00 local in winter (UTC+1)", () => {
    expect(digestDue(new Date("2026-11-22T07:59:00Z"), sched).due).toBe(false); // 08:59 local
    const r = digestDue(new Date("2026-11-22T08:00:00Z"), sched); // 09:00 local
    expect(r.due).toBe(true);
    expect(r.periodKey).toBe("2026-11-22:v1");
  });
  it("follows DST in summer (UTC+2)", () => {
    expect(digestDue(new Date("2027-06-06T07:00:00Z"), sched).due).toBe(true); // 09:00 CEST
    expect(digestDue(new Date("2027-06-06T06:59:00Z"), sched).due).toBe(false);
  });
  it("handles the DST transition Sunday itself", () => {
    // 28 March 2027: clocks jump 02:00 -> 03:00 local. 09:00 local = 07:00Z.
    expect(localParts(new Date("2027-03-28T07:00:00Z"), "Europe/Pristina").hour).toBe(9);
    expect(digestDue(new Date("2027-03-28T07:00:00Z"), sched).due).toBe(true);
  });
  it("late UTC Saturday can already be Sunday locally and is not due Monday", () => {
    expect(localParts(new Date("2026-11-21T23:30:00Z"), "Europe/Pristina").weekday).toBe("sun");
    expect(digestDue(new Date("2026-11-23T08:00:00Z"), sched).due).toBe(false);
  });
  it("respects disabled and paused", () => {
    expect(digestDue(new Date("2026-11-22T08:00:00Z"), { ...sched, paused: true }).due).toBe(false);
    expect(digestDue(new Date("2026-11-22T08:00:00Z"), { ...sched, enabled: false }).due).toBe(false);
  });
});

describe("quiet hours, retries, unsubscribe", () => {
  it("quiet hours across midnight", () => {
    const q = { start: "22:00", end: "07:00" };
    expect(inQuietHours(new Date("2026-11-21T22:30:00Z"), "Europe/Pristina", q)).toBe(true); // 23:30
    expect(inQuietHours(new Date("2026-11-21T07:00:00Z"), "Europe/Pristina", q)).toBe(false); // 08:00
  });
  it("bounded backoff", () => {
    expect(nextRetryDelayMs(1, 5, 60_000, () => 0.5)).toBe(60_000);
    expect(nextRetryDelayMs(3, 5, 60_000, () => 0.5)).toBe(240_000);
    expect(nextRetryDelayMs(5)).toBeNull();
  });
  it("unsubscribe tokens are tamper-proof", () => {
    const t = signUnsubscribe("user-1", "digest", "secret");
    expect(verifyUnsubscribe(t, "secret")).toEqual({ userId: "user-1", scope: "digest" });
    expect(verifyUnsubscribe(t, "other")).toBeNull();
    const forged = Buffer.from("user-2:digest:" + Buffer.from(t, "base64url").toString().split(":")[2]).toString("base64url");
    expect(verifyUnsubscribe(forged, "secret")).toBeNull();
  });
});

describe("digest builder", () => {
  const item = (o: Partial<DigestItem>): DigestItem => ({ id: "x", kind: "opportunity", title: "T", provider: "P", url: "https://e.org", deadline: null, verification: "unverified", firstSeenAt: "2026-11-20", score: 50, ...o });
  it("separates new items from changes, buckets deadlines and drops expired", () => {
    const d = buildDigest({
      periodStart: "2026-11-16", periodEnd: "2026-11-22",
      newItems: [item({ id: "a", deadline: "2026-11-27" }), item({ id: "b", kind: "scholarship", deadline: "2026-12-15" }), item({ id: "c", verification: "expired" })],
      savedItems: [item({ id: "s", deadline: "2026-12-03" })],
      changes: [{ itemId: "s", kind: "opportunity", title: "S", field: "deadline_at", oldValue: "2026-12-10", newValue: "2026-12-03", url: "https://e.org", changedAt: "2026-11-18" }],
      tasks: [], profileGaps: ["Add your TOEFL score when available."], roadmap: { completed: 1, total: 10, nextMilestone: "Shortlist summer schools" }, minScore: 0,
    });
    expect(d.newOpportunities.map((i) => i.id)).toEqual(["a"]);
    expect(d.newScholarships.map((i) => i.id)).toEqual(["b"]);
    expect(d.deadlines.within7.map((i) => i.id)).toEqual(["a"]);
    expect(d.deadlines.within14.map((i) => i.id)).toEqual(["s"]);
    expect(d.deadlines.within30.map((i) => i.id)).toEqual(["b"]);
    expect(d.changes).toHaveLength(1);
    expect(d.nextSteps.length).toBeGreaterThan(0);
  });
});

describe("matching", () => {
  const prefs = { fields: ["computer_science"], preferredCountries: ["AT"], preferredCategories: [], fundingPriority: "full_ride_first" as const, today: "2026-11-21" };
  it("relevance never overrides a failed eligibility requirement", () => {
    const strong = { itemFields: ["computer_science"], itemCountry: "AT", fundingType: "full_ride" as const, deadline: "2027-03-01", verification: "verified" as const, englishTaught: true };
    expect(scoreMatch({ ...strong, eligibility: "eligible" }, prefs).score).toBeGreaterThan(70);
    const inel = scoreMatch({ ...strong, eligibility: "ineligible" }, prefs);
    expect(inel.score).toBeLessThanOrEqual(15);
    expect(inel.explanation).toContain("not a prediction");
  });
  it("full ride ranks above full tuition, all else equal", () => {
    const base = { itemFields: ["computer_science"], itemCountry: null, deadline: null, verification: "unverified" as const, eligibility: "insufficient_data" as const };
    expect(scoreMatch({ ...base, fundingType: "full_ride" }, prefs).score).toBeGreaterThan(scoreMatch({ ...base, fundingType: "full_tuition" }, prefs).score);
  });
});

describe("roadmap", () => {
  it("adapts to target intake, deadlines and filters past milestones", () => {
    const m = suggestRoadmap({ today: "2026-11-21", intakeYear: 2028, intakeMonth: 9, graduation: "2028-06-15", englishTestCompleted: false, hasProjects: false, hasCompetitions: false, applicationDeadlines: [{ name: "Example Award", deadline: "2028-01-15" }] });
    expect(m[0]!.targetDate >= "2026-11-21").toBe(true);
    expect(m.find((x) => x.key === "enroll")?.targetDate).toBe("2028-09-01");
    expect(m.find((x) => x.key.startsWith("deadline-prep"))?.targetDate).toBe("2028-01-01");
    const later = suggestRoadmap({ today: "2026-11-21", intakeYear: 2029, intakeMonth: 9, graduation: null, englishTestCompleted: true, hasProjects: true, hasCompetitions: true, applicationDeadlines: [] });
    expect(later.find((x) => x.key === "enroll")?.targetDate).toBe("2029-09-01");
  });
});
