import type { SourceAuthority, VerificationStatus } from "@/modules/shared/enums";
import { isOnDomain } from "./normalize";

/**
 * Verification policy "official-auto-v1" (TECHNICAL_DECISIONS TD-07).
 * Resolves Doc 01 (automatic verification allowed) vs Doc 09 (only with explicit policy and
 * complete audit trail): automatic verification is permitted ONLY when every condition holds.
 */
export const VERIFICATION_POLICY = "official-auto-v1";

export interface EvidenceRef {
  sourceAuthority: SourceAuthority;
  sourceDomain: string;
  url: string;
  claimType: "deadline" | "eligibility" | "funding" | "general";
  excerpt: string;
  capturedAt: string;
}

export interface VerificationInput {
  itemUrl: string;
  evidence: EvidenceRef[];
  deadline: string | null;
  today: string;
  conflicts: string[]; // descriptions of conflicting official values
  previousStatus: VerificationStatus | null;
  materialChange: boolean;
  requiredClaims: Array<EvidenceRef["claimType"]>; // claims that must be evidenced
}

export interface VerificationDecision {
  status: VerificationStatus;
  method: "automated" | "manual";
  policy: string;
  claimsChecked: string[];
  reason: string;
}

const OFFICIAL: SourceAuthority[] = ["official_primary", "official_partner"];

export function decideVerification(input: VerificationInput): VerificationDecision {
  const base = { method: "automated" as const, policy: VERIFICATION_POLICY };
  if (input.deadline && input.deadline < input.today) {
    return { ...base, status: "expired", claimsChecked: ["deadline"], reason: "The published deadline has passed." };
  }
  if (input.conflicts.length > 0) {
    return { ...base, status: "needs_review", claimsChecked: [], reason: `Official sources conflict: ${input.conflicts.join("; ")}` };
  }
  if (input.materialChange && (input.previousStatus === "verified" || input.previousStatus === "updated")) {
    return { ...base, status: "updated", claimsChecked: [], reason: "A material change was detected; the record must be re-checked." };
  }
  const official = input.evidence.filter(
    (e) => OFFICIAL.includes(e.sourceAuthority) && isOnDomain(e.url, e.sourceDomain) && e.excerpt.trim().length > 0,
  );
  if (official.length === 0) {
    return {
      ...base,
      status: "unverified",
      claimsChecked: [],
      reason: input.evidence.length
        ? "Only secondary or third-party evidence is available; that cannot establish Verified status."
        : "No evidence has been captured yet.",
    };
  }
  const covered = new Set(official.map((e) => e.claimType));
  const missing = input.requiredClaims.filter((c) => !covered.has(c));
  if (missing.length > 0) {
    return {
      ...base,
      status: "needs_review",
      claimsChecked: [...covered],
      reason: `Official evidence is missing for: ${missing.join(", ")}.`,
    };
  }
  return {
    ...base,
    status: "verified",
    claimsChecked: [...covered],
    reason: "All required claims are supported by excerpts from an official source.",
  };
}

/** Fields whose change is "material" (Doc 09 §5). */
export const MATERIAL_FIELDS = ["deadline_at", "opens_at", "start_date", "end_date", "age_min", "age_max", "application_url", "funding_type", "cost_amount"] as const;

export interface FieldChange {
  field: string;
  oldValue: unknown;
  newValue: unknown;
}

export function detectChanges(before: Record<string, unknown>, after: Record<string, unknown>): FieldChange[] {
  const changes: FieldChange[] = [];
  for (const f of MATERIAL_FIELDS) {
    if (!(f in after)) continue;
    const a = before[f] ?? null;
    const b = after[f] ?? null;
    if (JSON.stringify(a) !== JSON.stringify(b)) changes.push({ field: f, oldValue: a, newValue: b });
  }
  return changes;
}
