import type { AccessMethod, SourceAuthority, VerificationStatus } from "@/modules/shared/enums";
import { canonicalizeUrl, fingerprint, sha256 } from "./normalize";
import { extractHtmlListings, parseFeed, stripHtml, type FeedEntry } from "./feeds";
import { isAllowedByRobots, USER_AGENT } from "./robots";
import { extractClaims } from "./extract";
import { decideVerification, detectChanges, type EvidenceRef } from "./verification";

export interface SourceRecord {
  id: string;
  name: string;
  providerName: string;
  baseUrl: string;
  feedUrl: string | null;
  domain: string;
  accessMethod: AccessMethod;
  authority: SourceAuthority;
  countryCode: string | null;
  itemKind: "opportunity" | "scholarship";
}

export interface ExistingItem {
  id: string;
  verificationStatus: VerificationStatus;
  contentHash: string | null;
  fields: Record<string, unknown>;
}

export interface CandidateRecord {
  title: string;
  providerName: string;
  canonicalUrl: string;
  fingerprint: string;
  description: string;
  category: string | null;
  countryCode: string | null;
  deadlineAt: string | null;
  ageMin: number | null;
  ageMax: number | null;
  ageReference: string | null;
  contentHash: string;
  publishedAt: string | null;
}

/** Persistence port; implemented with Supabase service role in repo.ts, in-memory in tests. */
export interface DiscoveryRepository {
  startRun(sourceId: string): Promise<string>;
  finishRun(runId: string, stats: RunStats, error?: string): Promise<void>;
  recordCheck(sourceId: string, check: { httpStatus: number | null; method: AccessMethod; robotsAllowed: boolean; summary: string }): Promise<void>;
  findExisting(kind: SourceRecord["itemKind"], canonicalUrl: string, fp: string): Promise<ExistingItem | null>;
  insertItem(kind: SourceRecord["itemKind"], c: CandidateRecord, sourceId: string): Promise<string>;
  updateItem(kind: SourceRecord["itemKind"], id: string, c: CandidateRecord): Promise<void>;
  touchItem(kind: SourceRecord["itemKind"], id: string): Promise<void>;
  addEvidence(itemKind: SourceRecord["itemKind"], itemId: string, sourceId: string, e: EvidenceRef & { contentHash: string; pageTitle: string }): Promise<void>;
  addChanges(itemKind: SourceRecord["itemKind"], itemId: string, changes: ReturnType<typeof detectChanges>, sourceId: string): Promise<void>;
  setVerification(itemKind: SourceRecord["itemKind"], itemId: string, d: ReturnType<typeof decideVerification>): Promise<void>;
  markSourceResult(sourceId: string, ok: boolean, error?: string): Promise<void>;
}

export interface RunStats {
  found: number;
  created: number;
  updated: number;
  unchanged: number;
  rejected: number;
}

export class PermanentSourceError extends Error {
  readonly permanent = true;
}

export type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;

async function politeFetch(fetcher: Fetcher, url: string): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20_000);
  try {
    return await fetcher(url, { headers: { "User-Agent": USER_AGENT, Accept: "application/rss+xml, application/atom+xml, application/xml, text/html;q=0.8" }, signal: ctrl.signal, redirect: "follow" });
  } finally {
    clearTimeout(timer);
  }
}

async function fetchRobots(fetcher: Fetcher, base: string): Promise<string | null> {
  const robotsUrl = new URL("/robots.txt", base).href;
  const res = await politeFetch(fetcher, robotsUrl);
  if (res.status === 404 || res.status === 410) return null;
  if (res.status === 401 || res.status === 403) return "User-agent: *\nDisallow: /"; // treat as full disallow (RFC 9309 §2.3.1.3)
  if (!res.ok) throw new Error(`robots.txt fetch failed: ${res.status}`); // transient: retry later, do not crawl
  return res.text();
}

/**
 * Relevance gate: official feeds mix calls with templates, guides, reports and news. Only
 * entries that look like an opportunity (a call, programme, scholarship, competition…) and are
 * not a supporting document become catalogue candidates; the rest are counted as rejected.
 */
const DOCUMENT_TITLE = /\b(template|application form|guide|guidelines|factsheet|fact sheet|report|annual work programme|quality standards|handbook|webinar recording|evaluation|statistics|corrigendum|frequently asked questions|faq)\b/i;
const OPPORTUNITY_TEXT = /\b(call for|calls?|scholarships?|fellowships?|grants?|bursa|bursë|stipend|summer school|camp|exchange|internships?|traineeships?|competition|olympiad|hackathon|volunteer\w*|mobility|programme|program|youth|razpis\w*|natečaj\w*|apply|deadline|joint masters?)\b/i;

export function isOpportunityLike(title: string, summary: string): boolean {
  if (DOCUMENT_TITLE.test(title)) return false;
  return OPPORTUNITY_TEXT.test(`${title} ${summary}`);
}

export function toCandidate(entry: FeedEntry, source: SourceRecord): CandidateRecord | null {
  const url = canonicalizeUrl(entry.link);
  if (!url || !entry.title) return null;
  if (!isOpportunityLike(entry.title, entry.summary)) return null;
  const text = `${entry.title}. ${entry.summary}`;
  const claims = extractClaims(text);
  const deadline = claims.deadline?.value ?? null;
  const age = claims.ageRule?.rule.type === "age" ? claims.ageRule.rule : null;
  return {
    title: entry.title.slice(0, 300),
    providerName: source.providerName,
    canonicalUrl: url,
    fingerprint: fingerprint(source.providerName, entry.title, deadline),
    description: entry.summary.slice(0, 2000),
    category: claims.category,
    countryCode: source.countryCode,
    deadlineAt: deadline,
    ageMin: age?.min ?? null,
    ageMax: age?.max ?? null,
    ageReference: age?.reference.kind ?? null,
    contentHash: sha256(`${entry.title}|${entry.summary}|${url}`),
    publishedAt: entry.publishedAt,
  };
}

/**
 * Fetch -> parse -> normalize -> dedupe -> evidence -> verify (Doc 09 §3).
 * Idempotent: re-running on unchanged content creates nothing new.
 */
export async function ingestSource(
  source: SourceRecord,
  repo: DiscoveryRepository,
  fetcher: Fetcher = fetch,
  now: Date = new Date(),
): Promise<RunStats> {
  const runId = await repo.startRun(source.id);
  const stats: RunStats = { found: 0, created: 0, updated: 0, unchanged: 0, rejected: 0 };
  const today = now.toISOString().slice(0, 10);
  try {
    const target = source.feedUrl ?? source.baseUrl;
    const robots = await fetchRobots(fetcher, target);
    const decision = isAllowedByRobots(robots, target);
    if (!decision.allowed) {
      await repo.recordCheck(source.id, { httpStatus: null, method: source.accessMethod, robotsAllowed: false, summary: "Blocked by robots.txt" });
      throw new PermanentSourceError("robots.txt disallows this URL; source must be reviewed or disabled.");
    }
    const res = await politeFetch(fetcher, target);
    await repo.recordCheck(source.id, { httpStatus: res.status, method: source.accessMethod, robotsAllowed: true, summary: res.ok ? "ok" : res.statusText });
    if (res.status === 401 || res.status === 403 || res.status === 404 || res.status === 410) {
      throw new PermanentSourceError(`Source returned ${res.status}; not retrying (no access-control bypass).`);
    }
    if (!res.ok) throw new Error(`Transient fetch error ${res.status}`);
    const body = await res.text();
    const entries = source.accessMethod === "html" ? extractHtmlListings(body, target) : parseFeed(body);
    stats.found = entries.length;

    for (const entry of entries) {
      const c = toCandidate(entry, source);
      if (!c) {
        stats.rejected++;
        continue;
      }
      const existing = await repo.findExisting(source.itemKind, c.canonicalUrl, c.fingerprint);
      const evidence: EvidenceRef & { contentHash: string; pageTitle: string } = {
        sourceAuthority: source.authority,
        sourceDomain: source.domain,
        url: c.canonicalUrl,
        claimType: c.deadlineAt ? "deadline" : "general",
        excerpt: stripHtml(`${entry.title}. ${entry.summary}`).slice(0, 500),
        capturedAt: now.toISOString(),
        contentHash: c.contentHash,
        pageTitle: c.title,
      };
      let itemId: string;
      let materialChange = false;
      if (!existing) {
        itemId = await repo.insertItem(source.itemKind, c, source.id);
        stats.created++;
      } else if (existing.contentHash === c.contentHash) {
        await repo.touchItem(source.itemKind, existing.id);
        stats.unchanged++;
        continue;
      } else {
        itemId = existing.id;
        const changes = detectChanges(existing.fields, {
          deadline_at: c.deadlineAt,
          age_min: c.ageMin,
          age_max: c.ageMax,
        });
        materialChange = changes.length > 0;
        if (materialChange) await repo.addChanges(source.itemKind, itemId, changes, source.id);
        await repo.updateItem(source.itemKind, itemId, c);
        stats.updated++;
      }
      await repo.addEvidence(source.itemKind, itemId, source.id, evidence);
      const d = decideVerification({
        itemUrl: c.canonicalUrl,
        evidence: [evidence],
        deadline: c.deadlineAt,
        today,
        conflicts: [],
        previousStatus: existing?.verificationStatus ?? null,
        materialChange,
        // Feed snippets rarely contain full eligibility; require deadline + eligibility evidence,
        // so most auto-discovered records land in needs_review/unverified, never falsely verified.
        requiredClaims: ["deadline", "eligibility"],
      });
      await repo.setVerification(source.itemKind, itemId, d);
    }
    await repo.markSourceResult(source.id, true);
    await repo.finishRun(runId, stats);
    return stats;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await repo.markSourceResult(source.id, false, message);
    await repo.finishRun(runId, stats, message);
    throw err;
  }
}
