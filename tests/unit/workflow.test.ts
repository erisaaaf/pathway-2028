import { describe, expect, it } from "vitest";
import { canTransition, allowedNext, academicYearOf } from "@/modules/applications/status";
import { sniffMatches, safeDisplayName } from "@/modules/documents/validate";
import { enforceGrounding, type AssistantReply } from "@/modules/assistant/contract";
import type { RetrievedRecord } from "@/modules/assistant/retrieval";
import { renderDigestEmail } from "@/modules/notifications/render";
import { buildDigest } from "@/modules/notifications/digest";
import { applicationCreate, profileUpdate, preferencesUpdate, uploadRequest, saveItem } from "@/lib/validation/schemas";
import { keywords } from "@/modules/assistant/retrieval";

describe("application status transitions", () => {
  it("allows planning moves and submission, blocks un-submitting", () => {
    expect(canTransition("interested", "preparing")).toBe(true);
    expect(canTransition("preparing", "submitted")).toBe(true);
    expect(canTransition("submitted", "planning")).toBe(false);
    expect(canTransition("interested", "accepted")).toBe(false);
    expect(canTransition("interview", "accepted")).toBe(true);
    expect(canTransition("waitlisted", "accepted")).toBe(true);
    expect(canTransition("rejected", "withdrawn")).toBe(false);
    expect(allowedNext("submitted")).toEqual(expect.arrayContaining(["under_review", "interview", "accepted", "withdrawn"]));
  });
  it("buckets academic years", () => {
    expect(academicYearOf("2028-01-15")).toBe("2027/28");
    expect(academicYearOf("2027-10-01")).toBe("2027/28");
    expect(academicYearOf(null)).toBeNull();
  });
});

describe("document validation", () => {
  it("checks magic bytes instead of trusting the declared type", () => {
    expect(sniffMatches("application/pdf", new TextEncoder().encode("%PDF-1.7"))).toBe(true);
    expect(sniffMatches("application/pdf", new Uint8Array([0x4d, 0x5a, 0x90]))).toBe(false); // EXE disguised as PDF
    expect(sniffMatches("image/png", new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe(true);
    expect(sniffMatches("text/plain", new Uint8Array([0x68, 0x00, 0x69]))).toBe(false);
    expect(sniffMatches("application/x-msdownload", new Uint8Array([0x4d, 0x5a]))).toBe(false);
  });
  it("sanitizes display names (never used as storage keys)", () => {
    expect(safeDisplayName("../../etc/passwd")).toBe("passwd");
    expect(safeDisplayName("C:\\Users\\x\\CV<script>.pdf")).toBe("CVscript.pdf");
  });
});

describe("assistant grounding enforcement", () => {
  const rec: RetrievedRecord = { id: "r1", kind: "scholarship", title: "Award", provider: "P", url: "https://official.example/award", verification: "unverified", lastChecked: null, facts: {}, evidence: [{ url: "https://official.example/award#rules", excerpt: "x", authority: "official_primary", claim: "funding", captured_at: "2026-11-01" }] };
  const base: AssistantReply = { answer_text: "a", language: "en", facts: ["Deadline is 1 March"], recommendations: [], citations: [], confidence_label: "verified_from_official_source", known_unknowns: [], suggested_next_steps: [], related_item_ids: [], profile_update_suggestions: [] };

  it("drops fabricated citations and unknown related ids", () => {
    const r = enforceGrounding({ ...base, citations: [{ record_id: "r1", url: "https://official.example/award", claim: "c" }, { record_id: "r1", url: "https://made-up.example", claim: "c" }, { record_id: "ghost", url: "https://x", claim: "c" }], related_item_ids: ["r1", "ghost"] }, [rec]);
    expect(r.citations).toHaveLength(1);
    expect(r.dropped_citations).toBe(2);
    expect(r.related_item_ids).toEqual(["r1"]);
  });
  it("downgrades 'verified' confidence when nothing verified is cited; facts without citations => insufficient", () => {
    expect(enforceGrounding({ ...base, citations: [{ record_id: "r1", url: rec.url!, claim: "c" }] }, [rec]).confidence_label).toBe("supported_but_not_official");
    expect(enforceGrounding(base, [rec]).confidence_label).toBe("insufficient_evidence");
    const verified = { ...rec, verification: "verified" };
    expect(enforceGrounding({ ...base, citations: [{ record_id: "r1", url: rec.url!, claim: "c" }] }, [verified]).confidence_label).toBe("verified_from_official_source");
  });
  it("extracts keywords in English and Albanian", () => {
    expect(keywords("A e mbulon kjo bursë krejt shpenzimet?")).toEqual(expect.arrayContaining(["mbulon", "burse", "shpenzimet"]));
  });
});

describe("digest email rendering", () => {
  it("escapes HTML, keeps subjects free of sensitive details, includes unsubscribe", () => {
    const s = buildDigest({ periodStart: "2026-11-16", periodEnd: "2026-11-22", newItems: [{ id: "1", kind: "opportunity", title: "<script>alert(1)</script>", provider: "P", url: "https://e.org", deadline: "2026-12-01", verification: "unverified", firstSeenAt: "2026-11-20" }], savedItems: [], changes: [], tasks: [], profileGaps: [], roadmap: { completed: 0, total: 0, nextMilestone: null }, minScore: 0 });
    const r = renderDigestEmail(s, "sq", "https://app.example", "https://app.example/unsubscribe?token=t");
    expect(r.html).not.toContain("<script>");
    expect(r.html).toContain("&lt;script&gt;");
    expect(r.html).toContain("unsubscribe?token=t");
    expect(r.subject).toContain("Përmbledhja");
    expect(r.subject).not.toMatch(/2010|XK|passport/i);
  });
});

describe("shared validation schemas", () => {
  it("rejects unknown fields (no user_id / role smuggling)", () => {
    expect(profileUpdate.safeParse({ user_id: "x" }).success).toBe(false);
    expect(profileUpdate.safeParse({ profile_version: 9 }).success).toBe(false);
    expect(saveItem.safeParse({ item_type: "opportunity", item_id: "00000000-0000-4000-8000-000000000000", user_id: "x" }).success).toBe(false);
  });
  it("validates dates, enums, timezones and uploads", () => {
    expect(profileUpdate.safeParse({ date_of_birth: "30/01/2010" }).success).toBe(false);
    expect(preferencesUpdate.safeParse({ timezone: "Europe/Pristina" }).success).toBe(true);
    expect(preferencesUpdate.safeParse({ timezone: "Mars/Olympus" }).success).toBe(false);
    expect(uploadRequest.safeParse({ filename: "a.exe", mime_type: "application/x-msdownload", file_size: 10, document_type: "cv" }).success).toBe(false);
    expect(uploadRequest.safeParse({ filename: "a.pdf", mime_type: "application/pdf", file_size: 11 * 1024 * 1024, document_type: "cv" }).success).toBe(false);
    expect(applicationCreate.safeParse({ application_name: "x", item_type: "program" }).success).toBe(false);
    expect(applicationCreate.safeParse({ application_name: "x", portal_url: "javascript:alert(1)" }).success).toBe(false);
  });
});
