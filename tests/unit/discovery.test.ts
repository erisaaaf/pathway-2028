import { describe, expect, it } from "vitest";
import { canonicalizeUrl, fingerprint } from "@/modules/discovery/normalize";
import { isAllowedByRobots } from "@/modules/discovery/robots";
import { parseFeed, extractHtmlListings } from "@/modules/discovery/feeds";
import { extractClaims } from "@/modules/discovery/extract";
import { decideVerification } from "@/modules/discovery/verification";
import { ingestSource, PermanentSourceError, type DiscoveryRepository, type SourceRecord, type CandidateRecord, type ExistingItem } from "@/modules/discovery/pipeline";

// ---- fictional fixtures (never presented as real listings) ----
const rss = (deadline: string, extraQuery = "") => `<?xml version="1.0"?><rss version="2.0"><channel><title>Example Org</title>
<item><title>Example Youth STEM Summer School 2027</title><link>https://www.example.org/programs/stem-summer/?utm_source=x${extraQuery}</link>
<description>Open to students aged 15-18 by the application deadline. Deadline: 15 March ${deadline}. Fully funded.</description><pubDate>Mon, 02 Nov 2026 10:00:00 GMT</pubDate></item>
</channel></rss>`;

class MemoryRepo implements DiscoveryRepository {
  items = new Map<string, { c: CandidateRecord; status: ExistingItem["verificationStatus"] }>();
  changes: Array<{ itemId: string; field: string; oldValue: unknown; newValue: unknown }> = [];
  evidence: string[] = [];
  runs: Array<{ error?: string }> = [];
  sourceErrors: string[] = [];
  private n = 0;
  async startRun() { this.runs.push({}); return `run${this.runs.length}`; }
  async finishRun(_id: string, _s: unknown, error?: string) { this.runs[this.runs.length - 1]!.error = error; }
  async recordCheck() {}
  async findExisting(_k: string, url: string, fp: string) {
    for (const [id, v] of this.items) if (v.c.canonicalUrl === url || v.c.fingerprint === fp)
      return { id, verificationStatus: v.status, contentHash: v.c.contentHash, fields: { deadline_at: v.c.deadlineAt, age_min: v.c.ageMin, age_max: v.c.ageMax } };
    return null;
  }
  async insertItem(_k: string, c: CandidateRecord) { const id = `i${++this.n}`; this.items.set(id, { c, status: "discovered" }); return id; }
  async updateItem(_k: string, id: string, c: CandidateRecord) { this.items.get(id)!.c = c; }
  async touchItem() {}
  async addEvidence(_k: string, id: string) { this.evidence.push(id); }
  async addChanges(_k: string, itemId: string, ch: Array<{ field: string; oldValue: unknown; newValue: unknown }>) { for (const c of ch) this.changes.push({ itemId, ...c }); }
  async setVerification(_k: string, id: string, d: { status: ExistingItem["verificationStatus"] }) { this.items.get(id)!.status = d.status; }
  async markSourceResult(_id: string, ok: boolean, e?: string) { if (!ok && e) this.sourceErrors.push(e); }
}

const source = (over: Partial<SourceRecord> = {}): SourceRecord => ({
  id: "s1", name: "Example feed", providerName: "Example Org", baseUrl: "https://example.org", feedUrl: "https://example.org/feed.xml",
  domain: "example.org", accessMethod: "rss", authority: "official_primary", countryCode: null, itemKind: "opportunity", ...over,
});

function fakeFetch(routes: Record<string, { status: number; body: string }>) {
  return async (url: string) => {
    const r = routes[url] ?? { status: 404, body: "" };
    return new Response(r.body, { status: r.status });
  };
}

describe("normalization", () => {
  it("canonicalizes URLs for dedupe", () => {
    expect(canonicalizeUrl("http://WWW.Example.org/a/?utm_source=x&b=2&a=1#top")).toBe("https://example.org/a?a=1&b=2");
    expect(canonicalizeUrl("javascript:alert(1)")).toBeNull();
  });
  it("fingerprints keep annual cycles separate", () => {
    expect(fingerprint("Org", "Summer School 2027", "2027-03-15")).not.toBe(fingerprint("Org", "Summer School 2028", "2028-03-15"));
    expect(fingerprint("Org", "Summer School 2027", "2027-03-15")).toBe(fingerprint("org", "Summer  School", "2027-01-01"));
  });
});

describe("robots.txt", () => {
  const txt = "User-agent: *\nDisallow: /private\nAllow: /private/public\n\nUser-agent: Pathway2028Bot\nDisallow: /nobots\nCrawl-delay: 5";
  it("uses the most specific group and longest match", () => {
    expect(isAllowedByRobots(txt, "https://x.org/nobots/page").allowed).toBe(false);
    expect(isAllowedByRobots(txt, "https://x.org/private/a").allowed).toBe(true); // specific group has no /private rule
    expect(isAllowedByRobots("User-agent: *\nDisallow: /private\nAllow: /private/public", "https://x.org/private/public/x").allowed).toBe(true);
    expect(isAllowedByRobots("User-agent: *\nDisallow: /private", "https://x.org/private/x").allowed).toBe(false);
    expect(isAllowedByRobots(txt, "https://x.org/").crawlDelaySeconds).toBe(5);
    expect(isAllowedByRobots(null, "https://x.org/a").allowed).toBe(true);
  });
});

describe("feeds and extraction", () => {
  it("parses RSS and Atom", () => {
    expect(parseFeed(rss("2027"))[0]?.title).toBe("Example Youth STEM Summer School 2027");
    const atom = `<feed xmlns="http://www.w3.org/2005/Atom"><entry><title>Call: Hackathon</title><link href="https://ex.org/h"/><id>1</id><updated>2026-11-01T00:00:00Z</updated><summary>x</summary></entry></feed>`;
    expect(parseFeed(atom)[0]?.link).toBe("https://ex.org/h");
    expect(() => parseFeed("<html></html>")).toThrow();
  });
  it("extracts claims without trusting marketing phrases", () => {
    const c = extractClaims("Open to students aged 15-18 by the application deadline. Deadline: 15 March 2027. Fully funded summer school.");
    expect(c.deadline?.value).toBe("2027-03-15");
    expect(c.ageRule?.rule).toMatchObject({ min: 15, max: 18, reference: { kind: "deadline" } });
    expect(c.category).toBe("summer_school");
    expect(c.fullyFundedPhrase).toBe("Fully funded");
  });
  it("html fallback keeps same-site announcement links only", () => {
    const html = `<a href="/calls/summer-school-2027">International Summer School 2027 call</a><a href="https://evil.com/x">Scholarship giveaway now open</a><a href="/about">About</a>`;
    const out = extractHtmlListings(html, "https://example.org/news");
    expect(out.map((o) => o.link)).toEqual(["https://example.org/calls/summer-school-2027"]);
  });
});

describe("verification policy", () => {
  const ev = { sourceDomain: "example.org", url: "https://example.org/p", excerpt: "Deadline 15 March 2027", capturedAt: "2026-11-01" };
  it("third-party-only evidence can never produce Verified", () => {
    const d = decideVerification({ itemUrl: ev.url, evidence: [{ ...ev, sourceAuthority: "trusted_secondary", claimType: "deadline" }], deadline: "2027-03-15", today: "2026-11-21", conflicts: [], previousStatus: null, materialChange: false, requiredClaims: ["deadline"] });
    expect(d.status).toBe("unverified");
  });
  it("official evidence for all required claims verifies; missing claim => needs_review", () => {
    const base = { itemUrl: ev.url, deadline: "2027-03-15", today: "2026-11-21", conflicts: [], previousStatus: null, materialChange: false };
    expect(decideVerification({ ...base, evidence: [{ ...ev, sourceAuthority: "official_primary", claimType: "deadline" }], requiredClaims: ["deadline"] }).status).toBe("verified");
    expect(decideVerification({ ...base, evidence: [{ ...ev, sourceAuthority: "official_primary", claimType: "deadline" }], requiredClaims: ["deadline", "eligibility"] }).status).toBe("needs_review");
  });
  it("official evidence hosted off the official domain does not count", () => {
    const d = decideVerification({ itemUrl: "https://mirror.net/p", evidence: [{ ...ev, url: "https://mirror.net/p", sourceAuthority: "official_primary", claimType: "deadline" }], deadline: null, today: "2026-11-21", conflicts: [], previousStatus: null, materialChange: false, requiredClaims: ["deadline"] });
    expect(d.status).toBe("unverified");
  });
  it("conflicts => needs_review; passed deadline => expired; change on verified => updated", () => {
    const base = { itemUrl: ev.url, evidence: [], today: "2026-11-21", previousStatus: null, materialChange: false, requiredClaims: [] as const, deadline: null };
    expect(decideVerification({ ...base, requiredClaims: [], conflicts: ["deadline 1 Mar vs 15 Mar"] }).status).toBe("needs_review");
    expect(decideVerification({ ...base, requiredClaims: [], conflicts: [], deadline: "2026-01-01" }).status).toBe("expired");
    expect(decideVerification({ ...base, requiredClaims: [], conflicts: [], previousStatus: "verified", materialChange: true }).status).toBe("updated");
  });
});

describe("ingestion pipeline", () => {
  const routes = (deadline: string) => ({
    "https://example.org/robots.txt": { status: 200, body: "User-agent: *\nAllow: /" },
    "https://example.org/feed.xml": { status: 200, body: rss(deadline) },
  });

  it("is idempotent: re-ingesting unchanged content creates nothing", async () => {
    const repo = new MemoryRepo();
    const s1 = await ingestSource(source(), repo, fakeFetch(routes("2027")), new Date("2026-11-21T10:00:00Z"));
    const s2 = await ingestSource(source(), repo, fakeFetch(routes("2027")), new Date("2026-11-22T10:00:00Z"));
    expect(s1.created).toBe(1);
    expect(s2).toMatchObject({ created: 0, unchanged: 1 });
    expect(repo.items.size).toBe(1);
  });

  it("duplicate opportunities from different sources merge on canonical URL", async () => {
    const repo = new MemoryRepo();
    await ingestSource(source(), repo, fakeFetch(routes("2027")), new Date("2026-11-21T10:00:00Z"));
    const other = source({ id: "s2", feedUrl: "https://aggregator.example.net/feed", domain: "aggregator.example.net", authority: "trusted_secondary", baseUrl: "https://aggregator.example.net" });
    const stats = await ingestSource(other, repo, fakeFetch({
      "https://aggregator.example.net/robots.txt": { status: 404, body: "" },
      "https://aggregator.example.net/feed": { status: 200, body: rss("2027", "&utm_medium=feed").replace("Fully funded.", "Fully funded!") },
    }), new Date("2026-11-21T11:00:00Z"));
    expect(repo.items.size).toBe(1);
    expect(stats.created).toBe(0);
  });

  it("a changed deadline is recorded with old and new values", async () => {
    const repo = new MemoryRepo();
    await ingestSource(source(), repo, fakeFetch(routes("2027")), new Date("2026-11-21T10:00:00Z"));
    const [id] = [...repo.items.keys()];
    repo.items.get(id!)!.status = "verified";
    // same program, deadline moved from 15 March 2027 to 15 March 2028 -> different cycle? No: same URL => same record
    const moved = rss("2027").replace("15 March 2027", "1 April 2027");
    await ingestSource(source(), repo, fakeFetch({ ...routes("2027"), "https://example.org/feed.xml": { status: 200, body: moved } }), new Date("2026-11-23T10:00:00Z"));
    expect(repo.changes).toEqual([{ itemId: id, field: "deadline_at", oldValue: "2027-03-15", newValue: "2027-04-01" }]);
    expect(repo.items.get(id!)!.status).toBe("updated");
  });

  it("respects robots.txt and does not retry access-denied sources", async () => {
    const repo = new MemoryRepo();
    await expect(
      ingestSource(source(), repo, fakeFetch({ "https://example.org/robots.txt": { status: 200, body: "User-agent: *\nDisallow: /" } })),
    ).rejects.toBeInstanceOf(PermanentSourceError);
    await expect(
      ingestSource(source(), repo, fakeFetch({ "https://example.org/robots.txt": { status: 404, body: "" }, "https://example.org/feed.xml": { status: 403, body: "" } })),
    ).rejects.toBeInstanceOf(PermanentSourceError);
    expect(repo.items.size).toBe(0);
    expect(repo.sourceErrors).toHaveLength(2);
  });

  it("auto-discovered feed items are not marked verified without eligibility evidence", async () => {
    const repo = new MemoryRepo();
    await ingestSource(source(), repo, fakeFetch(routes("2027")), new Date("2026-11-21T10:00:00Z"));
    expect([...repo.items.values()][0]?.status).toBe("needs_review");
  });
});

import { isOpportunityLike } from "@/modules/discovery/pipeline";
describe("feed relevance gate", () => {
  it("rejects supporting documents and keeps calls", () => {
    expect(isOpportunityLike("2027 template application form: Small-scale partnerships in youth (KA210-YOU)", "")).toBe(false);
    expect(isOpportunityLike("Erasmus quality standards for mobility and volunteering projects", "")).toBe(false);
    expect(isOpportunityLike("Erasmus Mundus Joint Masters", "Call for proposals, deadline 16 February 2027")).toBe(true);
    expect(isOpportunityLike("Razpis za Erasmus+ 2027", "")).toBe(true);
    expect(isOpportunityLike("Commissioner visits Brussels", "Press statement")).toBe(false);
  });
});
