-- Pathway 2028 — M1..M7 foundation schema (Doc 04), RLS (Doc 07).
-- Conventions: snake_case, uuid PKs, timestamptz UTC, numeric(12,2)+ISO currency, nullable unknowns.

create extension if not exists pgcrypto;

-- ───────────────────────── enums ─────────────────────────
create type verification_status as enum ('discovered','unverified','needs_review','verified','updated','expired','rejected','source_unavailable');
create type eligibility_outcome as enum ('eligible','likely_eligible','potentially_eligible','ineligible','insufficient_data','needs_review');
create type funding_type as enum ('full_ride','full_tuition','partial','stipend_only','fee_waiver','self_funded','other','unknown');
create type coverage_type as enum ('full','fixed_amount','percentage','not_covered','unknown');
create type cost_component as enum ('tuition','mandatory_fees','accommodation','meals','living_stipend','travel','insurance','books','application_fee');
create type application_status as enum ('discovered','interested','planning','preparing','submitted','under_review','interview','accepted','rejected','waitlisted','withdrawn');
create type delivery_mode as enum ('in_person','online','hybrid','unknown');
create type source_type as enum ('government','university','scholarship_provider','international_organization','nonprofit','employer','secondary_listing','other');
create type source_authority as enum ('official_primary','official_partner','trusted_secondary','community','unknown');
create type access_method as enum ('api','rss','atom','html');
create type item_kind as enum ('university','program','scholarship','opportunity');
create type program_component_type as enum ('major','minor','double_major','concentration','specialization','track','elective');
create type formal_availability as enum ('formal','individually_selectable','electives_only','not_confirmed');
create type app_role as enum ('student','verifier','admin');
create type notification_channel as enum ('in_app','email','web_push');
create type delivery_state as enum ('pending','scheduled','sent','delivered','failed','suppressed','skipped');
create type job_state as enum ('queued','running','succeeded','failed','dead');
create type university_category as enum ('dream','target','realistic','undecided');

-- ───────────────────────── helpers ─────────────────────────
create or replace function public.set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- ───────────────────────── reference data ─────────────────────────
create table public.countries (
  iso2 char(2) primary key check (iso2 = upper(iso2)),
  iso3 char(3),
  name text not null,
  name_sq text,
  region text
);

create table public.fields_of_study (
  code text primary key,
  parent_code text references public.fields_of_study(code),
  name text not null,
  name_sq text
);

create table public.opportunity_categories (
  code text primary key,
  parent_code text references public.opportunity_categories(code),
  name text not null,
  name_sq text
);

-- ───────────────────────── identity & roles ─────────────────────────
create table public.user_roles (
  user_id uuid not null references auth.users(id) on delete cascade,
  role app_role not null,
  granted_at timestamptz not null default now(),
  granted_by uuid references auth.users(id),
  primary key (user_id, role)
);

-- SECURITY DEFINER so policies can check roles without exposing user_roles.
create or replace function public.has_role(r app_role) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = auth.uid() and role = r)
$$;

create table public.student_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text check (char_length(display_name) <= 120),
  date_of_birth date check (date_of_birth > '1900-01-01'),
  citizenship_codes char(2)[] not null default '{}',
  residence_country char(2) references public.countries(iso2),
  education_country char(2) references public.countries(iso2),
  education_level text check (education_level in ('secondary','undergraduate','graduate')),
  school_name text check (char_length(school_name) <= 200),
  school_program text check (char_length(school_program) <= 200),
  current_grade smallint check (current_grade between 1 and 13),
  expected_graduation date,
  target_intake text not null default 'fall' check (target_intake in ('fall','spring','winter','summer')),
  target_year smallint not null default 2028 check (target_year between 2024 and 2040),
  grading_scale text,
  average_grade numeric(5,2),
  bio text check (char_length(bio) <= 2000),
  skills text[] not null default '{}',
  onboarding_completed boolean not null default false,
  profile_version integer not null default 1,
  profile_visibility text not null default 'private' check (profile_visibility = 'private'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_profiles_updated before update on public.student_profiles for each row execute function set_updated_at();

-- bump profile_version on any update so eligibility results can be invalidated
create or replace function public.bump_profile_version() returns trigger language plpgsql as $$
begin new.profile_version = old.profile_version + 1; return new; end $$;
create trigger trg_profiles_version before update on public.student_profiles for each row
  when (old.* is distinct from new.*) execute function bump_profile_version();

create table public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  interface_language text not null default 'en' check (interface_language in ('en','sq')),
  timezone text not null default 'Europe/Pristina',
  preferred_study_language text not null default 'en',
  preferred_university_countries char(2)[] not null default '{AT,DE,CH,CA,SI}',
  excluded_university_countries char(2)[] not null default '{US}',
  preferred_fields text[] not null default '{computer_science,computer_engineering,aerospace_engineering,artificial_intelligence,cybersecurity,data_science}',
  preferred_opportunity_categories text[] not null default '{}',
  funding_priority text not null default 'full_ride_first' check (funding_priority in ('full_ride_first','any')),
  include_partial_funding boolean not null default true,
  degree_duration_years int4range default '[3,5)',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_prefs_updated before update on public.user_preferences for each row execute function set_updated_at();

create table public.degree_combination_preferences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('major_minor','double_major','single')),
  primary_field text not null references public.fields_of_study(code),
  secondary_field text references public.fields_of_study(code),
  priority smallint not null default 1,
  created_at timestamptz not null default now(),
  check ((kind = 'single') = (secondary_field is null))
);

create table public.notification_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email_enabled boolean not null default true,
  push_enabled boolean not null default false,
  in_app_enabled boolean not null default true,
  deadline_alerts boolean not null default true,
  opportunity_alerts boolean not null default true,
  weekly_digest_email boolean not null default true,
  weekly_digest_push boolean not null default false,
  digest_day text not null default 'sun' check (digest_day in ('sun','mon','tue','wed','thu','fri','sat')),
  digest_hour smallint not null default 9 check (digest_hour between 0 and 23),
  digest_paused boolean not null default false,
  min_relevance smallint not null default 30 check (min_relevance between 0 and 100),
  deadline_lead_days smallint[] not null default '{14,7,2}',
  quiet_hours jsonb default '{"start":"22:00","end":"07:00"}',
  email_consent_at timestamptz,
  push_consent_at timestamptz,
  unsubscribed_all_at timestamptz,
  updated_at timestamptz not null default now()
);
create trigger trg_notif_prefs_updated before update on public.notification_preferences for each row execute function set_updated_at();

create table public.education_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  institution_name text not null check (char_length(institution_name) <= 200),
  country_code char(2) references public.countries(iso2),
  level text not null check (level in ('secondary','undergraduate','other')),
  program text,
  start_date date,
  end_date date,
  is_current boolean not null default false,
  grading_scale text,
  average_value numeric(6,2),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date is null or start_date is null or end_date >= start_date)
);
create trigger trg_edu_updated before update on public.education_records for each row execute function set_updated_at();

create table public.profile_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  item_type text not null check (item_type in ('project','work','volunteering','competition','award','certificate','leadership','activity','teaching')),
  title text not null check (char_length(title) between 1 and 200),
  description text check (char_length(description) <= 4000),
  issuer text,
  url text check (url is null or url ~* '^https?://'),
  start_date date,
  end_date date,
  evidence_document_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date is null or start_date is null or end_date >= start_date)
);
create trigger trg_items_updated before update on public.profile_items for each row execute function set_updated_at();

create table public.language_skills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  language_code text not null,
  proficiency_framework text check (proficiency_framework in ('CEFR','TOEFL_IBT','IELTS','DUOLINGO','CAMBRIDGE','NATIVE','OTHER')),
  proficiency_level text,
  certificate_name text,
  score numeric(6,2) check (score is null or score >= 0),
  status text not null default 'planned' check (status in ('planned','registered','completed')),
  test_date date,
  expiry_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_lang_updated before update on public.language_skills for each row execute function set_updated_at();

-- Create default rows for every new auth user (private, editable defaults; no hardcoded personal data).
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.student_profiles (id) values (new.id) on conflict do nothing;
  insert into public.user_preferences (user_id) values (new.id) on conflict do nothing;
  insert into public.notification_preferences (user_id) values (new.id) on conflict do nothing;
  insert into public.user_roles (user_id, role) values (new.id, 'student') on conflict do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ───────────────────────── sources & trust layer ─────────────────────────
create table public.sources (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  provider_name text not null,
  domain text not null,
  base_url text not null check (base_url ~* '^https://'),
  feed_url text check (feed_url is null or feed_url ~* '^https://'),
  source_type source_type not null,
  authority source_authority not null default 'unknown',
  access_method access_method not null default 'rss',
  item_kind item_kind not null default 'opportunity',
  country_code char(2) references public.countries(iso2),
  language_code text default 'en',
  terms_url text,
  terms_review_status text not null default 'pending' check (terms_review_status in ('pending','permitted','prohibited')),
  robots_checked_at timestamptz,
  polling_interval_hours integer not null default 24 check (polling_interval_hours between 1 and 720),
  enabled boolean not null default true,
  next_check_at timestamptz not null default now(),
  last_success_at timestamptz,
  last_error text,
  consecutive_failures integer not null default 0,
  notes text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (base_url, feed_url)
);
create trigger trg_sources_updated before update on public.sources for each row execute function set_updated_at();

create table public.ingestion_runs (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references public.sources(id) on delete cascade,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  status text not null default 'running' check (status in ('running','succeeded','failed')),
  records_found integer not null default 0,
  records_created integer not null default 0,
  records_updated integer not null default 0,
  records_unchanged integer not null default 0,
  records_rejected integer not null default 0,
  parser_version text not null default '1.0.0',
  error_summary text
);
create index on public.ingestion_runs (source_id, started_at desc);

create table public.source_checks (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references public.sources(id) on delete cascade,
  checked_at timestamptz not null default now(),
  http_status integer,
  access_method access_method not null,
  robots_allowed boolean not null,
  result_summary text
);
create index on public.source_checks (source_id, checked_at desc);

-- ───────────────────────── catalogue ─────────────────────────
create table public.universities (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  country_code char(2) not null references public.countries(iso2),
  city text,
  website_url text check (website_url is null or website_url ~* '^https?://'),
  admissions_url text,
  institution_type text check (institution_type in ('university','university_of_applied_sciences','technical_university','college','other')),
  is_public boolean,
  description text,
  living_cost_estimate_monthly numeric(12,2),
  living_cost_currency char(3),
  living_cost_is_estimate boolean not null default true,
  accommodation_info text,
  verification_status verification_status not null default 'unverified',
  last_verified_at timestamptz,
  last_checked_at timestamptz,
  source_id uuid references public.sources(id),
  search tsvector generated always as (to_tsvector('simple', coalesce(name,'') || ' ' || coalesce(city,'') || ' ' || coalesce(description,''))) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.universities (country_code);
create index on public.universities using gin (search);
create trigger trg_uni_updated before update on public.universities for each row execute function set_updated_at();

create table public.campuses (
  id uuid primary key default gen_random_uuid(),
  university_id uuid not null references public.universities(id) on delete cascade,
  name text not null,
  city text,
  country_code char(2) references public.countries(iso2),
  website_url text
);

create table public.academic_programs (
  id uuid primary key default gen_random_uuid(),
  university_id uuid not null references public.universities(id) on delete cascade,
  campus_id uuid references public.campuses(id),
  title text not null,
  credential text,
  degree_level text not null check (degree_level in ('undergraduate','graduate','foundation')),
  field_codes text[] not null default '{}',
  description text,
  duration_months smallint check (duration_months between 6 and 96),
  start_intake text,
  application_url text,
  official_url text,
  tuition_amount numeric(12,2) check (tuition_amount is null or tuition_amount >= 0),
  tuition_currency char(3),
  tuition_period text check (tuition_period in ('year','semester','total')),
  tuition_status text not null default 'unknown' check (tuition_status in ('confirmed','estimate','unknown','free')),
  semester_fee_amount numeric(12,2) check (semester_fee_amount is null or semester_fee_amount >= 0),
  semester_fee_currency char(3),
  english_requirement_text text,
  toefl_min_score smallint,
  admission_requirements text,
  international_eligibility_text text,
  deadline_at date,
  deadline_timezone text,
  deadline_text text,
  instruction_mode delivery_mode not null default 'unknown',
  has_scholarships boolean,
  status text not null default 'active' check (status in ('active','inactive','discontinued')),
  verification_status verification_status not null default 'unverified',
  last_verified_at timestamptz,
  last_checked_at timestamptz,
  source_id uuid references public.sources(id),
  search tsvector generated always as (to_tsvector('simple', coalesce(title,'') || ' ' || coalesce(description,''))) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.academic_programs (university_id);
create index on public.academic_programs (degree_level, status);
create index on public.academic_programs using gin (field_codes);
create index on public.academic_programs using gin (search);
create trigger trg_prog_updated before update on public.academic_programs for each row execute function set_updated_at();

create table public.program_languages (
  program_id uuid not null references public.academic_programs(id) on delete cascade,
  language_code text not null,
  is_primary boolean not null default true,
  confirmed boolean not null default false,
  primary key (program_id, language_code)
);

create table public.program_components (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references public.academic_programs(id) on delete cascade,
  component_type program_component_type not null,
  field_code text references public.fields_of_study(code),
  title text not null,
  availability formal_availability not null default 'not_confirmed',
  evidence_url text,
  notes text
);
create index on public.program_components (program_id);

create table public.scholarships (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  provider_name text not null,
  description text,
  country_code char(2) references public.countries(iso2),
  eligible_university_id uuid references public.universities(id) on delete set null,
  degree_level text check (degree_level in ('undergraduate','graduate','any','pre_university')),
  funding_type funding_type not null default 'unknown',
  funding_classified_at timestamptz,
  award_amount numeric(12,2),
  award_currency char(3),
  award_frequency text,
  competitive boolean,
  application_url text,
  official_url text,
  canonical_url text unique,
  fingerprint text,
  opens_at date,
  deadline_at date,
  deadline_timezone text,
  academic_year text,
  renewable boolean,
  renewal_conditions text,
  field_codes text[] not null default '{}',
  status text not null default 'active' check (status in ('active','closed','archived')),
  verification_status verification_status not null default 'discovered',
  first_seen_at timestamptz not null default now(),
  last_verified_at timestamptz,
  last_checked_at timestamptz,
  content_hash text,
  source_id uuid references public.sources(id),
  search tsvector generated always as (to_tsvector('simple', coalesce(title,'') || ' ' || coalesce(provider_name,'') || ' ' || coalesce(description,''))) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (deadline_at is null or opens_at is null or deadline_at >= opens_at)
);
create index on public.scholarships (deadline_at) where status = 'active';
create index on public.scholarships (funding_type, verification_status);
create index on public.scholarships (fingerprint);
create index on public.scholarships using gin (search);
create trigger trg_sch_updated before update on public.scholarships for each row execute function set_updated_at();

create table public.scholarship_coverage (
  id uuid primary key default gen_random_uuid(),
  scholarship_id uuid not null references public.scholarships(id) on delete cascade,
  component cost_component not null,
  coverage coverage_type not null default 'unknown',
  coverage_value numeric(12,2) check (coverage_value is null or coverage_value >= 0),
  currency char(3),
  frequency text,
  cap_notes text,
  academic_year text,
  evidence_id uuid,
  unique (scholarship_id, component, academic_year)
);

create table public.scholarship_program_links (
  scholarship_id uuid not null references public.scholarships(id) on delete cascade,
  program_id uuid not null references public.academic_programs(id) on delete cascade,
  relationship_type text not null default 'eligible_program',
  primary key (scholarship_id, program_id)
);

create table public.opportunities (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  provider_name text not null,
  category_code text references public.opportunity_categories(code),
  description text,
  country_code char(2) references public.countries(iso2),
  location_text text,
  delivery_mode delivery_mode not null default 'unknown',
  age_min smallint check (age_min is null or age_min between 5 and 99),
  age_max smallint check (age_max is null or age_max between 5 and 99),
  age_reference text check (age_reference in ('fixed','deadline','program_start','application_open','unspecified')),
  age_reference_date date,
  grade_min smallint,
  grade_max smallint,
  cost_amount numeric(12,2) check (cost_amount is null or cost_amount >= 0),
  cost_currency char(3),
  funding_type funding_type not null default 'unknown',
  covered_components cost_component[] not null default '{}',
  opens_at date,
  deadline_at date,
  deadline_timezone text,
  date_precision text not null default 'day' check (date_precision in ('day','month','year','unknown')),
  is_recurring boolean not null default false,
  cycle_confirmed boolean not null default false,
  start_date date,
  end_date date,
  application_url text,
  canonical_url text unique,
  fingerprint text,
  required_materials text[],
  field_codes text[] not null default '{}',
  status text not null default 'active' check (status in ('active','closed','archived')),
  verification_status verification_status not null default 'discovered',
  first_seen_at timestamptz not null default now(),
  last_verified_at timestamptz,
  last_checked_at timestamptz,
  content_hash text,
  record_version integer not null default 1,
  source_id uuid references public.sources(id),
  search tsvector generated always as (to_tsvector('simple', coalesce(title,'') || ' ' || coalesce(provider_name,'') || ' ' || coalesce(description,''))) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (age_max is null or age_min is null or age_max >= age_min),
  check (end_date is null or start_date is null or end_date >= start_date)
);
create index on public.opportunities (deadline_at) where status = 'active';
create index on public.opportunities (category_code, verification_status);
create index on public.opportunities (fingerprint);
create index on public.opportunities using gin (search);
create trigger trg_opp_updated before update on public.opportunities for each row execute function set_updated_at();

-- Eligibility rules: exactly one parent (explicit FKs + CHECK, Doc 04 §3).
create table public.eligibility_rules (
  id uuid primary key default gen_random_uuid(),
  scholarship_id uuid references public.scholarships(id) on delete cascade,
  opportunity_id uuid references public.opportunities(id) on delete cascade,
  program_id uuid references public.academic_programs(id) on delete cascade,
  rule_type text not null check (rule_type in ('age','citizenship','residence','education_country','grade','graduation_year','education_level','language','field','custom')),
  rule jsonb not null,
  required boolean not null default true,
  human_text text,
  evidence_id uuid,
  effective_from date,
  effective_to date,
  created_at timestamptz not null default now(),
  check (num_nonnulls(scholarship_id, opportunity_id, program_id) = 1)
);
create index on public.eligibility_rules (scholarship_id);
create index on public.eligibility_rules (opportunity_id);
create index on public.eligibility_rules (program_id);

create table public.source_evidence (
  id uuid primary key default gen_random_uuid(),
  source_id uuid references public.sources(id) on delete set null,
  item_kind item_kind not null,
  item_id uuid not null,
  claim_type text not null check (claim_type in ('deadline','eligibility','funding','tuition','program_structure','language','general')),
  source_url text not null,
  page_title text,
  captured_at timestamptz not null default now(),
  published_at timestamptz,
  content_hash text,
  excerpt text check (char_length(excerpt) <= 2000),
  authority source_authority not null default 'unknown',
  raw_payload jsonb -- internal only; never exposed to clients (see view below)
);
create index on public.source_evidence (item_kind, item_id);
create index on public.source_evidence (content_hash);

create table public.verification_records (
  id uuid primary key default gen_random_uuid(),
  item_kind item_kind not null,
  item_id uuid not null,
  status verification_status not null,
  checked_at timestamptz not null default now(),
  checked_by uuid references auth.users(id),
  method text not null check (method in ('automated','manual')),
  policy text not null,
  claims_checked text[] not null default '{}',
  confidence text,
  reason text,
  evidence_ids uuid[] not null default '{}',
  next_review_at timestamptz,
  supersedes_id uuid references public.verification_records(id)
);
create index on public.verification_records (item_kind, item_id, checked_at desc);

create table public.item_change_log (
  id uuid primary key default gen_random_uuid(),
  item_kind item_kind not null,
  item_id uuid not null,
  field_name text not null,
  old_value jsonb,
  new_value jsonb,
  changed_at timestamptz not null default now(),
  change_source text not null default 'ingestion',
  source_id uuid references public.sources(id) on delete set null,
  evidence_id uuid references public.source_evidence(id) on delete set null,
  notified boolean not null default false
);
create index on public.item_change_log (item_kind, item_id, changed_at desc);

-- ───────────────────────── personalization ─────────────────────────
create table public.eligibility_evaluations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  item_kind item_kind not null,
  item_id uuid not null,
  evaluated_at timestamptz not null default now(),
  outcome eligibility_outcome not null,
  rules jsonb not null,
  missing_facts text[] not null default '{}',
  explanation text not null,
  profile_version integer not null,
  engine_version text not null,
  unique (user_id, item_kind, item_id, profile_version, engine_version)
);
create index on public.eligibility_evaluations (user_id, evaluated_at desc);

create table public.match_results (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  item_kind item_kind not null,
  item_id uuid not null,
  calculated_at timestamptz not null default now(),
  score smallint not null check (score between 0 and 100),
  score_version text not null,
  eligibility_outcome eligibility_outcome,
  positive_factors jsonb not null default '[]',
  gaps jsonb not null default '[]',
  explanation text,
  unique (user_id, item_kind, item_id)
);
create index on public.match_results (user_id, calculated_at desc);
create index on public.match_results (user_id, score desc);

create table public.saved_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  university_id uuid references public.universities(id) on delete cascade,
  program_id uuid references public.academic_programs(id) on delete cascade,
  scholarship_id uuid references public.scholarships(id) on delete cascade,
  opportunity_id uuid references public.opportunities(id) on delete cascade,
  saved_at timestamptz not null default now(),
  user_notes text check (char_length(user_notes) <= 4000),
  priority smallint not null default 2 check (priority between 1 and 3),
  category university_category,
  category_reason text,
  check (num_nonnulls(university_id, program_id, scholarship_id, opportunity_id) = 1)
);
create unique index saved_items_unique on public.saved_items (user_id, coalesce(university_id, program_id, scholarship_id, opportunity_id));

-- ───────────────────────── student workflow ─────────────────────────
create table public.applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  program_id uuid references public.academic_programs(id) on delete set null,
  scholarship_id uuid references public.scholarships(id) on delete set null,
  opportunity_id uuid references public.opportunities(id) on delete set null,
  application_name text not null check (char_length(application_name) between 1 and 200),
  status application_status not null default 'interested',
  academic_year text,
  deadline_at date,
  planned_submission_date date,
  submitted_at timestamptz,
  portal_url text check (portal_url is null or portal_url ~* '^https?://'),
  notes text check (char_length(notes) <= 20000),
  essay_draft text check (char_length(essay_draft) <= 50000),
  recommendation_requirements text,
  idempotency_key text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (num_nonnulls(program_id, scholarship_id, opportunity_id) <= 1),
  unique (user_id, idempotency_key)
);
create index on public.applications (user_id, status);
create index on public.applications (user_id, deadline_at);
create trigger trg_app_updated before update on public.applications for each row execute function set_updated_at();

create table public.application_status_history (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications(id) on delete cascade,
  from_status application_status,
  to_status application_status not null,
  changed_at timestamptz not null default now()
);
create or replace function public.log_application_status() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or old.status is distinct from new.status then
    insert into public.application_status_history(application_id, from_status, to_status)
    values (new.id, case when tg_op = 'UPDATE' then old.status end, new.status);
  end if;
  return new;
end $$;
create trigger trg_app_status after insert or update on public.applications for each row execute function log_application_status();

create table public.application_tasks (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  description text,
  task_type text not null default 'other' check (task_type in ('essay','recommendation','transcript','language_test','portfolio','form','document','interview','other')),
  due_at date,
  status text not null default 'todo' check (status in ('todo','in_progress','done')),
  sort_order integer not null default 0,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.application_tasks (application_id);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  bucket text not null default 'documents',
  storage_path text not null unique,
  original_filename text not null check (char_length(original_filename) <= 255),
  display_name text not null check (char_length(display_name) <= 255),
  mime_type text not null check (mime_type in ('application/pdf','image/png','image/jpeg','application/vnd.openxmlformats-officedocument.wordprocessingml.document','text/plain')),
  file_size integer not null check (file_size > 0 and file_size <= 10485760),
  document_type text not null default 'other' check (document_type in ('cv','transcript','certificate','toefl','recommendation','motivation_letter','essay','passport_related','other')),
  issue_date date,
  expiry_date date,
  status text not null default 'pending' check (status in ('pending','ready','quarantined')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- object key must live under the owner's folder: <user_id>/<uuid>.<ext>
  check (storage_path like user_id::text || '/%')
);
create index on public.documents (user_id, created_at desc);
create trigger trg_docs_updated before update on public.documents for each row execute function set_updated_at();

create table public.application_documents (
  application_id uuid not null references public.applications(id) on delete cascade,
  document_id uuid not null references public.documents(id) on delete cascade,
  purpose text,
  added_at timestamptz not null default now(),
  primary key (application_id, document_id)
);

create table public.roadmap_milestones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  suggestion_key text,
  title text not null check (char_length(title) between 1 and 200),
  description text,
  phase text not null check (phase in ('profile_development','preparation','applications','transition')),
  category text,
  target_date date,
  status text not null default 'planned' check (status in ('suggested','planned','in_progress','done','postponed','dismissed')),
  linked_application_id uuid references public.applications(id) on delete set null,
  sort_order integer not null default 0,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, suggestion_key)
);
create index on public.roadmap_milestones (user_id, target_date);
create trigger trg_road_updated before update on public.roadmap_milestones for each row execute function set_updated_at();

-- ───────────────────────── engagement ─────────────────────────
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('new_scholarship','new_opportunity','new_university_match','application_opening','deadline_upcoming','deadline_approaching','deadline_changed','opportunity_updated','eligibility_changed','task_due','source_unavailable','weekly_recap')),
  title text not null,
  body text,
  link_path text check (link_path is null or link_path ~ '^/'),
  item_kind item_kind,
  item_id uuid,
  priority text not null default 'normal' check (priority in ('low','normal','high')),
  dedupe_key text not null,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, dedupe_key)
);
create index on public.notifications (user_id, read_at, created_at desc);

create table public.notification_deliveries (
  id uuid primary key default gen_random_uuid(),
  notification_id uuid references public.notifications(id) on delete cascade,
  weekly_report_id uuid,
  user_id uuid not null references auth.users(id) on delete cascade,
  channel notification_channel not null,
  state delivery_state not null default 'pending',
  attempts integer not null default 0,
  next_attempt_at timestamptz not null default now(),
  provider_message_id text,
  last_error text,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  unique (notification_id, channel),
  unique (weekly_report_id, channel)
);
create index on public.notification_deliveries (state, next_attempt_at);

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique check (endpoint ~* '^https://'),
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  last_success_at timestamptz,
  failure_count integer not null default 0
);

create table public.weekly_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  period_key text not null,
  week_start date not null,
  week_end date not null,
  template_version text not null,
  language text not null default 'en',
  generated_at timestamptz not null default now(),
  summary jsonb not null,
  is_preview boolean not null default false,
  read_at timestamptz,
  delivery_status delivery_state not null default 'pending',
  unique (user_id, period_key, is_preview)
);
alter table public.notification_deliveries add constraint fk_deliveries_report foreign key (weekly_report_id) references public.weekly_reports(id) on delete cascade;

create table public.assistant_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'New conversation',
  language_code text not null default 'en' check (language_code in ('en','sq')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.assistant_conversations (user_id, updated_at desc);
create trigger trg_conv_updated before update on public.assistant_conversations for each row execute function set_updated_at();

create table public.assistant_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.assistant_conversations(id) on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null check (char_length(content) <= 40000),
  structured jsonb, -- citations, confidence_label, known_unknowns, suggested_next_steps, related_item_ids
  model_metadata jsonb,
  created_at timestamptz not null default now()
);
create index on public.assistant_messages (conversation_id, created_at);

create table public.assistant_feedback (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.assistant_messages(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  helpful boolean not null,
  reason text check (char_length(reason) <= 1000),
  created_at timestamptz not null default now(),
  unique (message_id, user_id)
);

create table public.audit_events (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid,
  action text not null,
  entity_type text,
  entity_id text,
  outcome text not null default 'success',
  request_id text,
  occurred_at timestamptz not null default now(),
  metadata jsonb not null default '{}'
);
create index on public.audit_events (actor_user_id, occurred_at desc);

-- Durable job queue (TD-05): processed by the secured cron worker; idempotent by key.
create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  kind text not null,
  payload jsonb not null default '{}',
  idempotency_key text unique,
  state job_state not null default 'queued',
  attempts integer not null default 0,
  max_attempts integer not null default 5,
  run_after timestamptz not null default now(),
  locked_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);
create index on public.jobs (state, run_after);

create table public.rate_limits (
  bucket text primary key,
  window_start timestamptz not null,
  count integer not null
);

-- Atomic fixed-window rate limiter used by API routes (service role only).
create or replace function public.rate_limit_hit(p_bucket text, p_limit integer, p_window_seconds integer)
returns boolean language plpgsql security definer set search_path = public as $$
declare c integer;
begin
  insert into public.rate_limits as r (bucket, window_start, count) values (p_bucket, now(), 1)
  on conflict (bucket) do update set
    count = case when r.window_start < now() - make_interval(secs => p_window_seconds) then 1 else r.count + 1 end,
    window_start = case when r.window_start < now() - make_interval(secs => p_window_seconds) then now() else r.window_start end
  returning count into c;
  return c <= p_limit;
end $$;

-- Claim due jobs with SKIP LOCKED so concurrent workers never double-process.
create or replace function public.claim_jobs(p_limit integer)
returns setof public.jobs language sql security definer set search_path = public as $$
  update public.jobs j set state = 'running', locked_at = now(), attempts = j.attempts + 1
  where j.id in (
    select id from public.jobs
    where (state = 'queued' and run_after <= now()) or (state = 'running' and locked_at < now() - interval '15 minutes')
    order by run_after limit p_limit for update skip locked
  ) returning j.*
$$;
