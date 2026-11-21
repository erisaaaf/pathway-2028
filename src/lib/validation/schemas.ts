import { z } from "zod";
import { isValidTimeZone } from "@/modules/shared/dates";
import {
  APPLICATION_STATUSES,
  COST_COMPONENTS,
  COVERAGE_TYPES,
  FORMAL_AVAILABILITY,
  OPPORTUNITY_CATEGORIES,
  PROGRAM_COMPONENT_TYPES,
  SOURCE_AUTHORITY,
} from "@/modules/shared/enums";

// Shared schemas used by API handlers AND forms (Doc 05 Appendix B).
export const uuid = z.string().uuid();
export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");
export const country = z.string().regex(/^[A-Z]{2}$/, "ISO country code");
export const httpsUrl = z.string().max(2000).url().refine((u) => /^https?:\/\//i.test(u), "Must be an http(s) URL");
const text = (max: number) => z.string().trim().max(max);

export const pagination = z.object({
  page: z.coerce.number().int().min(1).default(1),
  page_size: z.coerce.number().int().min(1).max(100).default(20),
});

export const profileUpdate = z
  .object({
    display_name: text(120).nullable(),
    date_of_birth: isoDate.nullable(),
    citizenship_codes: z.array(country).max(4),
    residence_country: country.nullable(),
    education_country: country.nullable(),
    education_level: z.enum(["secondary", "undergraduate", "graduate"]).nullable(),
    school_name: text(200).nullable(),
    school_program: text(200).nullable(),
    current_grade: z.number().int().min(1).max(13).nullable(),
    expected_graduation: isoDate.nullable(),
    target_intake: z.enum(["fall", "spring", "winter", "summer"]),
    target_year: z.number().int().min(2024).max(2040),
    grading_scale: text(40).nullable(),
    average_grade: z.number().min(0).max(1000).nullable(),
    bio: text(2000).nullable(),
    skills: z.array(text(60)).max(50),
    onboarding_completed: z.boolean(),
  })
  .partial()
  .strict();

export const preferencesUpdate = z
  .object({
    interface_language: z.enum(["en", "sq"]),
    timezone: z.string().min(3).max(64).refine(isValidTimeZone, "Unknown timezone"),
    preferred_university_countries: z.array(country).max(60),
    excluded_university_countries: z.array(country).max(60),
    preferred_fields: z.array(z.string().max(60)).max(30),
    preferred_opportunity_categories: z.array(z.enum(OPPORTUNITY_CATEGORIES)).max(30),
    funding_priority: z.enum(["full_ride_first", "any"]),
    include_partial_funding: z.boolean(),
  })
  .partial()
  .strict();

export const notificationPrefsUpdate = z
  .object({
    email_enabled: z.boolean(),
    push_enabled: z.boolean(),
    in_app_enabled: z.boolean(),
    deadline_alerts: z.boolean(),
    opportunity_alerts: z.boolean(),
    weekly_digest_email: z.boolean(),
    weekly_digest_push: z.boolean(),
    digest_day: z.enum(["sun", "mon", "tue", "wed", "thu", "fri", "sat"]),
    digest_hour: z.number().int().min(0).max(23),
    digest_paused: z.boolean(),
    min_relevance: z.number().int().min(0).max(100),
    quiet_hours: z.object({ start: z.string().regex(/^\d{2}:\d{2}$/), end: z.string().regex(/^\d{2}:\d{2}$/) }).nullable(),
  })
  .partial()
  .strict();

export const profileItem = z
  .object({
    item_type: z.enum(["project", "work", "volunteering", "competition", "award", "certificate", "leadership", "activity", "teaching"]),
    title: text(200).min(1),
    description: text(4000).nullable().optional(),
    issuer: text(200).nullable().optional(),
    url: httpsUrl.nullable().optional(),
    start_date: isoDate.nullable().optional(),
    end_date: isoDate.nullable().optional(),
  })
  .strict();

export const languageSkill = z
  .object({
    language_code: z.string().min(2).max(10),
    proficiency_framework: z.enum(["CEFR", "TOEFL_IBT", "IELTS", "DUOLINGO", "CAMBRIDGE", "NATIVE", "OTHER"]).nullable().optional(),
    proficiency_level: text(20).nullable().optional(),
    certificate_name: text(120).nullable().optional(),
    score: z.number().min(0).max(1000).nullable().optional(),
    status: z.enum(["planned", "registered", "completed"]),
    test_date: isoDate.nullable().optional(),
  })
  .strict();

export const educationRecord = z
  .object({
    institution_name: text(200).min(1),
    country_code: country.nullable().optional(),
    level: z.enum(["secondary", "undergraduate", "other"]),
    program: text(200).nullable().optional(),
    start_date: isoDate.nullable().optional(),
    end_date: isoDate.nullable().optional(),
    is_current: z.boolean().optional(),
    grading_scale: text(40).nullable().optional(),
    average_value: z.number().nullable().optional(),
  })
  .strict();

export const degreeCombination = z
  .object({
    kind: z.enum(["major_minor", "double_major", "single"]),
    primary_field: z.string().max(60),
    secondary_field: z.string().max(60).nullable().optional(),
    priority: z.number().int().min(1).max(10).optional(),
  })
  .strict()
  .refine((v) => (v.kind === "single") === !v.secondary_field, "Secondary field required for combinations only");

export const itemRef = z.object({ item_type: z.enum(["university", "program", "scholarship", "opportunity"]), item_id: uuid });

export const saveItem = itemRef
  .extend({
    user_notes: text(4000).nullable().optional(),
    priority: z.number().int().min(1).max(3).optional(),
    category: z.enum(["dream", "target", "realistic", "undecided"]).nullable().optional(),
  })
  .strict();

export const applicationCreate = z
  .object({
    item_type: z.enum(["program", "scholarship", "opportunity"]).optional(),
    item_id: uuid.optional(),
    application_name: text(200).min(1),
    academic_year: text(20).nullable().optional(),
    deadline_at: isoDate.nullable().optional(),
    planned_submission_date: isoDate.nullable().optional(),
    portal_url: httpsUrl.nullable().optional(),
  })
  .strict()
  .refine((v) => !!v.item_type === !!v.item_id, "item_type and item_id go together");

export const applicationUpdate = z
  .object({
    application_name: text(200).min(1),
    status: z.enum(APPLICATION_STATUSES),
    academic_year: text(20).nullable(),
    deadline_at: isoDate.nullable(),
    planned_submission_date: isoDate.nullable(),
    submitted_at: z.string().datetime().nullable(),
    portal_url: httpsUrl.nullable(),
    notes: text(20000).nullable(),
    essay_draft: text(50000).nullable(),
    recommendation_requirements: text(4000).nullable(),
  })
  .partial()
  .strict();

export const taskCreate = z
  .object({
    title: text(200).min(1),
    description: text(2000).nullable().optional(),
    task_type: z.enum(["essay", "recommendation", "transcript", "language_test", "portfolio", "form", "document", "interview", "other"]).optional(),
    due_at: isoDate.nullable().optional(),
  })
  .strict();
export const taskUpdate = z
  .object({ title: text(200).min(1), description: text(2000).nullable(), status: z.enum(["todo", "in_progress", "done"]), due_at: isoDate.nullable(), sort_order: z.number().int() })
  .partial()
  .strict();

export const milestoneCreate = z
  .object({
    title: text(200).min(1),
    description: text(2000).nullable().optional(),
    phase: z.enum(["profile_development", "preparation", "applications", "transition"]),
    target_date: isoDate.nullable().optional(),
    status: z.enum(["suggested", "planned", "in_progress", "done", "postponed", "dismissed"]).optional(),
    suggestion_key: text(200).nullable().optional(),
    linked_application_id: uuid.nullable().optional(),
  })
  .strict();
export const milestoneUpdate = z
  .object({
    title: text(200).min(1),
    description: text(2000).nullable(),
    phase: z.enum(["profile_development", "preparation", "applications", "transition"]),
    target_date: isoDate.nullable(),
    status: z.enum(["suggested", "planned", "in_progress", "done", "postponed", "dismissed"]),
    sort_order: z.number().int(),
  })
  .partial()
  .strict();

export const ALLOWED_MIME: Record<string, string> = {
  "application/pdf": "pdf",
  "image/png": "png",
  "image/jpeg": "jpg",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "text/plain": "txt",
};
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export const uploadRequest = z
  .object({
    filename: text(255).min(1),
    mime_type: z.enum(Object.keys(ALLOWED_MIME) as [string, ...string[]]),
    file_size: z.number().int().positive().max(MAX_UPLOAD_BYTES),
    document_type: z.enum(["cv", "transcript", "certificate", "toefl", "recommendation", "motivation_letter", "essay", "passport_related", "other"]),
  })
  .strict();

export const assistantMessage = z.object({ content: text(8000).min(1) }).strict();

// ── admin / verifier catalogue entry (manual, evidence-backed path) ──
export const evidenceInput = z.object({
  source_url: httpsUrl,
  excerpt: text(2000).min(10, "Paste the exact official wording that supports the claim"),
  claim_type: z.enum(["deadline", "eligibility", "funding", "tuition", "program_structure", "language", "general"]),
  authority: z.enum(SOURCE_AUTHORITY),
});

export const ruleInput = z.object({
  rule_type: z.enum(["age", "citizenship", "residence", "education_country", "grade", "graduation_year", "education_level", "language", "field", "custom"]),
  rule: z.record(z.unknown()),
  required: z.boolean().default(true),
  human_text: text(1000).optional(),
});

export const opportunityInput = z.object({
  title: text(300).min(3),
  provider_name: text(200).min(2),
  category_code: z.enum(OPPORTUNITY_CATEGORIES),
  description: text(5000).nullable().optional(),
  country_code: country.nullable().optional(),
  location_text: text(200).nullable().optional(),
  delivery_mode: z.enum(["in_person", "online", "hybrid", "unknown"]).default("unknown"),
  age_min: z.number().int().min(5).max(99).nullable().optional(),
  age_max: z.number().int().min(5).max(99).nullable().optional(),
  age_reference: z.enum(["fixed", "deadline", "program_start", "application_open", "unspecified"]).nullable().optional(),
  age_reference_date: isoDate.nullable().optional(),
  funding_type: z.enum(["full_ride", "full_tuition", "partial", "stipend_only", "fee_waiver", "self_funded", "other", "unknown"]).default("unknown"),
  cost_amount: z.number().min(0).nullable().optional(),
  cost_currency: z.string().length(3).nullable().optional(),
  opens_at: isoDate.nullable().optional(),
  deadline_at: isoDate.nullable().optional(),
  start_date: isoDate.nullable().optional(),
  end_date: isoDate.nullable().optional(),
  is_recurring: z.boolean().default(false),
  cycle_confirmed: z.boolean().default(false),
  application_url: httpsUrl,
  field_codes: z.array(z.string()).default([]),
  evidence: z.array(evidenceInput).min(1, "At least one evidence excerpt is required"),
  rules: z.array(ruleInput).default([]),
});

export const scholarshipInput = z.object({
  title: text(300).min(3),
  provider_name: text(200).min(2),
  description: text(5000).nullable().optional(),
  country_code: country.nullable().optional(),
  eligible_university_id: uuid.nullable().optional(),
  degree_level: z.enum(["undergraduate", "graduate", "any", "pre_university"]),
  award_amount: z.number().min(0).nullable().optional(),
  award_currency: z.string().length(3).nullable().optional(),
  opens_at: isoDate.nullable().optional(),
  deadline_at: isoDate.nullable().optional(),
  application_url: httpsUrl,
  renewable: z.boolean().nullable().optional(),
  field_codes: z.array(z.string()).default([]),
  coverage: z.array(z.object({ component: z.enum(COST_COMPONENTS), coverage: z.enum(COVERAGE_TYPES), coverage_value: z.number().min(0).nullable().optional(), currency: z.string().length(3).nullable().optional(), cap_notes: text(500).nullable().optional() })).default([]),
  evidence: z.array(evidenceInput).min(1),
  rules: z.array(ruleInput).default([]),
});

export const programInput = z.object({
  university_id: uuid,
  title: text(300).min(3),
  credential: text(100).nullable().optional(),
  degree_level: z.enum(["undergraduate", "graduate", "foundation"]),
  field_codes: z.array(z.string()).min(1),
  description: text(5000).nullable().optional(),
  duration_months: z.number().int().min(6).max(96).nullable().optional(),
  official_url: httpsUrl,
  application_url: httpsUrl.nullable().optional(),
  languages: z.array(z.object({ language_code: z.string(), confirmed: z.boolean() })).min(1),
  tuition_amount: z.number().min(0).nullable().optional(),
  tuition_currency: z.string().length(3).nullable().optional(),
  tuition_period: z.enum(["year", "semester", "total"]).nullable().optional(),
  tuition_status: z.enum(["confirmed", "estimate", "unknown", "free"]).default("unknown"),
  semester_fee_amount: z.number().min(0).nullable().optional(),
  semester_fee_currency: z.string().length(3).nullable().optional(),
  toefl_min_score: z.number().int().min(0).max(120).nullable().optional(),
  english_requirement_text: text(1000).nullable().optional(),
  admission_requirements: text(5000).nullable().optional(),
  deadline_at: isoDate.nullable().optional(),
  deadline_text: text(300).nullable().optional(),
  components: z.array(z.object({ component_type: z.enum(PROGRAM_COMPONENT_TYPES), field_code: z.string().nullable().optional(), title: text(200), availability: z.enum(FORMAL_AVAILABILITY), evidence_url: httpsUrl.nullable().optional() })).default([]),
  evidence: z.array(evidenceInput).min(1),
});

export const sourceInput = z.object({
  name: text(200).min(2),
  provider_name: text(200).min(2),
  domain: z.string().regex(/^[a-z0-9.-]+\.[a-z]{2,}$/i),
  base_url: z.string().url().startsWith("https://"),
  feed_url: z.string().url().startsWith("https://").nullable().optional(),
  source_type: z.enum(["government", "university", "scholarship_provider", "international_organization", "nonprofit", "employer", "secondary_listing", "other"]),
  authority: z.enum(SOURCE_AUTHORITY),
  access_method: z.enum(["api", "rss", "atom", "html"]),
  item_kind: z.enum(["opportunity", "scholarship"]),
  country_code: country.nullable().optional(),
  terms_url: httpsUrl.nullable().optional(),
  terms_review_status: z.enum(["pending", "permitted", "prohibited"]).default("pending"),
  polling_interval_hours: z.number().int().min(1).max(720).default(24),
  enabled: z.boolean().default(false),
  notes: text(2000).nullable().optional(),
});
