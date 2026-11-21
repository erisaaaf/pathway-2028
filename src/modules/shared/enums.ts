// Controlled vocabularies (Doc 04 §5, Doc 09 §6). Kept in one place so DB enums,
// zod schemas and UI badges cannot drift apart.

export const VERIFICATION_STATUSES = [
  "discovered",
  "unverified",
  "needs_review",
  "verified",
  "updated",
  "expired",
  "rejected",
  "source_unavailable",
] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

export const RULE_RESULTS = ["pass", "fail", "unknown", "not_applicable"] as const;
export type RuleResult = (typeof RULE_RESULTS)[number];

// Unified overall outcome (resolves Doc 01/02 five-level scale vs Doc 04/05 four-level scale).
export const ELIGIBILITY_OUTCOMES = [
  "eligible",
  "likely_eligible",
  "potentially_eligible",
  "ineligible",
  "insufficient_data",
  "needs_review",
] as const;
export type EligibilityOutcome = (typeof ELIGIBILITY_OUTCOMES)[number];

export const FUNDING_TYPES = [
  "full_ride",
  "full_tuition",
  "partial",
  "stipend_only",
  "fee_waiver",
  "self_funded",
  "other",
  "unknown",
] as const;
export type FundingType = (typeof FUNDING_TYPES)[number];

export const COST_COMPONENTS = [
  "tuition",
  "mandatory_fees",
  "accommodation",
  "meals",
  "living_stipend",
  "travel",
  "insurance",
  "books",
  "application_fee",
] as const;
export type CostComponent = (typeof COST_COMPONENTS)[number];

export const COVERAGE_TYPES = ["full", "fixed_amount", "percentage", "not_covered", "unknown"] as const;
export type CoverageType = (typeof COVERAGE_TYPES)[number];

export const APPLICATION_STATUSES = [
  "discovered",
  "interested",
  "planning",
  "preparing",
  "submitted",
  "under_review",
  "interview",
  "accepted",
  "rejected",
  "waitlisted",
  "withdrawn",
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const ITEM_TYPES = ["program", "scholarship", "opportunity", "university"] as const;
export type ItemType = (typeof ITEM_TYPES)[number];

export const PROGRAM_COMPONENT_TYPES = [
  "major",
  "minor",
  "double_major",
  "concentration",
  "specialization",
  "track",
  "elective",
] as const;
export type ProgramComponentType = (typeof PROGRAM_COMPONENT_TYPES)[number];

// Whether a component is formally offered (Doc 03 §5.3).
export const FORMAL_AVAILABILITY = ["formal", "individually_selectable", "electives_only", "not_confirmed"] as const;
export type FormalAvailability = (typeof FORMAL_AVAILABILITY)[number];

export const OPPORTUNITY_CATEGORIES = [
  "summer_school",
  "summer_camp",
  "exchange",
  "technology_camp",
  "internship",
  "research",
  "stem_competition",
  "coding_competition",
  "olympiad",
  "hackathon",
  "leadership",
  "volunteering",
  "academic_program",
  "youth_conference",
  "certification",
  "mentorship",
  "aerospace",
  "other",
] as const;
export type OpportunityCategory = (typeof OPPORTUNITY_CATEGORIES)[number];

export const SOURCE_AUTHORITY = ["official_primary", "official_partner", "trusted_secondary", "community", "unknown"] as const;
export type SourceAuthority = (typeof SOURCE_AUTHORITY)[number];

export const ACCESS_METHODS = ["api", "rss", "atom", "html"] as const;
export type AccessMethod = (typeof ACCESS_METHODS)[number];

export const NOTIFICATION_CHANNELS = ["in_app", "email", "web_push"] as const;
export type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[number];
