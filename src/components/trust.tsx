import type { Dictionary } from "@/lib/i18n/dictionaries";
import { fmt, formatDate, formatMoney, type Locale } from "@/lib/i18n";
import type { EligibilityResult } from "@/modules/eligibility/types";
import type { FundingClassification, CoverageLine } from "@/modules/funding/classify";
import type { MatchResult } from "@/modules/matching/score";
import type { EvidenceView } from "@/modules/catalogue/service";
import { daysBetween } from "@/modules/shared/dates";
import { Badge, Card, Notice, SectionTitle, type Tone } from "./ui";

const VER: Record<string, [Tone, string]> = {
  verified: ["ok", "✓"], unverified: ["warn", "?"], discovered: ["warn", "?"], needs_review: ["warn", "!"],
  updated: ["accent", "↻"], expired: ["neutral", "×"], rejected: ["bad", "×"], source_unavailable: ["bad", "!"],
};
export function VerificationBadge({ status, t }: { status: string; t: Dictionary }) {
  const [tone, icon] = VER[status] ?? ["neutral", "?"];
  return <Badge tone={tone} icon={icon}>{(t.verification as Record<string, string>)[status] ?? status}</Badge>;
}

const FUND: Record<string, Tone> = { full_ride: "ok", full_tuition: "brand", partial: "accent", stipend_only: "accent", fee_waiver: "neutral", other: "neutral", self_funded: "neutral", unknown: "neutral" };
export function FundingBadge({ type, t }: { type: string; t: Dictionary }) {
  return <Badge tone={FUND[type] ?? "neutral"} icon="€">{(t.funding as unknown as Record<string, string>)[type] ?? type}</Badge>;
}

const ELIG: Record<string, [Tone, string]> = {
  eligible: ["ok", "✓"], likely_eligible: ["ok", "✓"], potentially_eligible: ["warn", "~"], ineligible: ["bad", "×"], insufficient_data: ["neutral", "?"], needs_review: ["warn", "!"],
};
export function EligibilityBadge({ outcome, t }: { outcome: string; t: Dictionary }) {
  const [tone, icon] = ELIG[outcome] ?? ["neutral", "?"];
  return <Badge tone={tone} icon={icon}>{(t.eligibility as Record<string, string>)[outcome] ?? outcome}</Badge>;
}

export function DeadlineIndicator({ deadline, today, t, locale, timezone }: { deadline: string | null; today: string; t: Dictionary; locale: Locale; timezone?: string | null }) {
  if (!deadline) return <Badge tone="neutral" icon="◷">{t.deadline.unknown}</Badge>;
  const d = daysBetween(today, deadline);
  const label = d < 0 ? t.deadline.closed : d === 0 ? t.deadline.closesToday : fmt(t.deadline.closesIn, { n: d });
  const tone: Tone = d < 0 ? "neutral" : d <= 7 ? "bad" : d <= 30 ? "warn" : "neutral";
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
      <time dateTime={deadline} className="font-medium text-ink">{formatDate(deadline, locale)}</time>
      {timezone && <span>({timezone})</span>}
      <Badge tone={tone} icon={d <= 7 && d >= 0 ? "!" : "◷"}>{label}</Badge>
    </span>
  );
}

export function SourcePanel({ evidence, lastChecked, officialUrl, t, locale }: { evidence: EvidenceView[]; lastChecked: string | null; officialUrl?: string | null; t: Dictionary; locale: Locale }) {
  return (
    <Card>
      <SectionTitle>{t.common.officialSource}</SectionTitle>
      {officialUrl && (
        <a href={officialUrl} target="_blank" rel="noopener noreferrer nofollow" className="break-all text-sm font-medium text-brand underline-offset-2 hover:underline">
          {officialUrl} ↗
        </a>
      )}
      <p className="mt-1 text-xs text-ink-muted">{t.common.lastChecked}: {lastChecked ? formatDate(lastChecked, locale, undefined, true) : t.common.unknown}</p>
      {evidence.length > 0 && (
        <ul className="mt-3 space-y-3">
          {evidence.slice(0, 5).map((e) => (
            <li key={e.id} className="border-l-2 border-paper-line pl-3 text-sm">
              <div className="mb-1 flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
                <Badge tone={e.authority.startsWith("official") ? "ok" : "warn"}>{e.authority.replace(/_/g, " ")}</Badge>
                <span>{e.claim_type}</span>
                <span>· {formatDate(e.captured_at, locale)}</span>
              </div>
              {/* Original-language source wording, intentionally untranslated (Doc 03 §10). */}
              {e.excerpt && <blockquote lang="" className="text-ink">“{e.excerpt}”</blockquote>}
              <a href={e.source_url} target="_blank" rel="noopener noreferrer nofollow" className="break-all text-xs text-brand hover:underline">{e.source_url}</a>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export function EligibilityPanel({ result, t }: { result: EligibilityResult | null; t: Dictionary }) {
  if (!result) return null;
  const label = (r: string) => (r === "pass" ? t.eligibility.pass : r === "fail" ? t.eligibility.fail : r === "unknown" ? t.eligibility.unknownResult : t.eligibility.not_applicable);
  const icon = (r: string) => (r === "pass" ? "✓" : r === "fail" ? "×" : r === "unknown" ? "?" : "–");
  const tone = (r: string): Tone => (r === "pass" ? "ok" : r === "fail" ? "bad" : r === "unknown" ? "warn" : "neutral");
  return (
    <Card>
      <SectionTitle action={<EligibilityBadge outcome={result.outcome} t={t} />}>{t.eligibility.title}</SectionTitle>
      <p className="text-sm text-ink">{result.explanation}</p>
      {result.rules.length > 0 && (
        <ul className="mt-3 divide-y divide-paper-line">
          {result.rules.map((r) => (
            <li key={r.ruleId} className="flex items-start gap-3 py-2 text-sm">
              <Badge tone={tone(r.result)} icon={icon(r.result)}>{label(r.result)}</Badge>
              <div className="min-w-0">
                <span className="font-medium capitalize text-navy-900">{r.type.replace(/_/g, " ")}</span>
                {!r.required && <span className="ml-1 text-xs text-ink-faint">({t.common.optional})</span>}
                <p className="text-ink-muted">{r.reason}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
      {result.missingFacts.length > 0 && (
        <div className="mt-3"><Notice tone="brand">{t.eligibility.missingFacts}: {result.missingFacts.join(", ")} — <a className="underline" href="/settings/profile">{t.nav.profile}</a></Notice></div>
      )}
      <p className="mt-3 text-xs text-ink-faint">{t.eligibility.disclaimer}</p>
    </Card>
  );
}

export function MatchPanel({ match, t }: { match: MatchResult | null; t: Dictionary }) {
  if (!match) return null;
  return (
    <Card>
      <SectionTitle action={<span className="text-lg font-semibold text-navy-900">{match.score}<span className="text-xs text-ink-faint">/100</span></span>}>{t.match.title}</SectionTitle>
      <p className="text-xs text-ink-muted">{t.match.disclaimer}</p>
      {match.positive.length > 0 && (
        <><p className="mt-3 text-xs font-semibold uppercase tracking-wide text-ink-faint">{t.match.strengths}</p>
        <ul className="mt-1 space-y-1 text-sm">{match.positive.map((f) => <li key={f.code}>✓ {f.label}</li>)}</ul></>
      )}
      {match.gaps.length > 0 && (
        <><p className="mt-3 text-xs font-semibold uppercase tracking-wide text-ink-faint">{t.match.gaps}</p>
        <ul className="mt-1 space-y-1 text-sm text-ink-muted">{match.gaps.map((f) => <li key={f.code}>– {f.label}</li>)}</ul></>
      )}
    </Card>
  );
}

const COMPONENT_ORDER = ["tuition", "mandatory_fees", "accommodation", "meals", "living_stipend", "travel", "insurance", "books"] as const;
export function CoverageTable({ lines, classification, t, locale }: { lines: CoverageLine[]; classification: FundingClassification; t: Dictionary; locale: Locale }) {
  const tone = (c: string): Tone => (c === "full" || c === "fixed_amount" ? "ok" : c === "percentage" ? "accent" : c === "not_covered" ? "bad" : "neutral");
  const icon = (c: string) => (c === "full" || c === "fixed_amount" ? "✓" : c === "not_covered" ? "×" : c === "percentage" ? "~" : "?");
  return (
    <Card>
      <SectionTitle action={<FundingBadge type={classification.type} t={t} />}>{t.scholarships.coverage}</SectionTitle>
      {classification.type === "full_tuition" && <div className="mb-3"><Notice>{t.funding.tuitionOnlyNote}</Notice></div>}
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {COMPONENT_ORDER.map((c) => {
          const line = lines.find((l) => l.component === c);
          const cov = line?.coverage ?? "unknown";
          const money = line?.coverage === "fixed_amount" ? formatMoney(line.value ?? null, line.currency ?? null, locale) : line?.coverage === "percentage" ? `${line.value}%` : null;
          return (
            <li key={c} className="flex items-center justify-between gap-2 rounded-lg border border-paper-line px-3 py-2 text-sm">
              <span>{t.funding.components[c]}</span>
              <span className="flex items-center gap-1.5">{money && <span className="text-xs text-ink-muted">{money}</span>}<Badge tone={tone(cov)} icon={icon(cov)}>{t.funding.coverage[cov as keyof typeof t.funding.coverage]}</Badge></span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
