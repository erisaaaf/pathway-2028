-- Row Level Security (Doc 07). RLS is enabled on EVERY public table; the service role
-- (server-only) bypasses RLS for background jobs. Clients get least privilege.

do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
  end loop;
end $$;

-- Baseline: revoke everything from client roles, then grant precisely.
revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public from anon, authenticated, public;
grant usage on schema public to anon, authenticated;
grant execute on function public.has_role(app_role) to authenticated;

-- ───── 1. Owner-private tables with a direct user_id column ─────
do $$
declare t text;
begin
  foreach t in array array[
    'education_records','profile_items','language_skills','degree_combination_preferences',
    'saved_items','applications','documents','roadmap_milestones','assistant_conversations',
    'push_subscriptions','assistant_feedback'
  ] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy %I on public.%I for select to authenticated using (user_id = auth.uid())', t || '_select_own', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (user_id = auth.uid())', t || '_insert_own', t);
    execute format('create policy %I on public.%I for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t || '_update_own', t);
    execute format('create policy %I on public.%I for delete to authenticated using (user_id = auth.uid())', t || '_delete_own', t);
  end loop;
end $$;

-- ───── 2. One-row-per-user tables (created by trigger; no client insert/delete) ─────
grant select on public.student_profiles to authenticated;
-- Column allow-list: a table-level UPDATE grant would override column REVOKEs, so system-managed
-- columns (id, profile_version, profile_visibility, timestamps) are simply never granted.
grant update (display_name, date_of_birth, citizenship_codes, residence_country, education_country, education_level,
  school_name, school_program, current_grade, expected_graduation, target_intake, target_year, grading_scale,
  average_grade, bio, skills, onboarding_completed) on public.student_profiles to authenticated;
create policy profiles_select_own on public.student_profiles for select to authenticated using (id = auth.uid());
create policy profiles_update_own on public.student_profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

do $$
declare t text;
begin
  foreach t in array array['user_preferences','notification_preferences'] loop
    execute format('grant select, update on public.%I to authenticated', t);
    execute format('create policy %I on public.%I for select to authenticated using (user_id = auth.uid())', t || '_select_own', t);
    execute format('create policy %I on public.%I for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t || '_update_own', t);
  end loop;
end $$;

-- ───── 3. Read-only personal results (written by server/service role only) ─────
do $$
declare t text;
begin
  foreach t in array array['eligibility_evaluations','match_results','weekly_reports'] loop
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy %I on public.%I for select to authenticated using (user_id = auth.uid())', t || '_select_own', t);
  end loop;
end $$;
grant update (read_at) on public.weekly_reports to authenticated;
create policy weekly_reports_mark_read on public.weekly_reports for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
create policy notifications_select_own on public.notifications for select to authenticated using (user_id = auth.uid());
create policy notifications_update_own on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Roles: a user may see their own roles, never write them.
grant select on public.user_roles to authenticated;
create policy user_roles_select_own on public.user_roles for select to authenticated using (user_id = auth.uid());

-- ───── 4. Parent-child protection (Doc 07 §6) ─────
grant select, insert, update, delete on public.application_tasks to authenticated;
create policy tasks_all_own on public.application_tasks for all to authenticated
  using (exists (select 1 from public.applications a where a.id = application_id and a.user_id = auth.uid()))
  with check (exists (select 1 from public.applications a where a.id = application_id and a.user_id = auth.uid()));

grant select, insert, delete on public.application_documents to authenticated;
create policy app_docs_all_own on public.application_documents for all to authenticated
  using (exists (select 1 from public.applications a where a.id = application_id and a.user_id = auth.uid()))
  with check (
    exists (select 1 from public.applications a where a.id = application_id and a.user_id = auth.uid())
    and exists (select 1 from public.documents d where d.id = document_id and d.user_id = auth.uid())
  );

grant select on public.application_status_history to authenticated;
create policy app_history_select_own on public.application_status_history for select to authenticated
  using (exists (select 1 from public.applications a where a.id = application_id and a.user_id = auth.uid()));

grant select, insert, delete on public.assistant_messages to authenticated;
create policy messages_select_own on public.assistant_messages for select to authenticated
  using (exists (select 1 from public.assistant_conversations c where c.id = conversation_id and c.user_id = auth.uid()));
-- Clients may only insert their own user-role messages; assistant replies are written server-side.
create policy messages_insert_own on public.assistant_messages for insert to authenticated
  with check (role = 'user' and exists (select 1 from public.assistant_conversations c where c.id = conversation_id and c.user_id = auth.uid()));
create policy messages_delete_own on public.assistant_messages for delete to authenticated
  using (exists (select 1 from public.assistant_conversations c where c.id = conversation_id and c.user_id = auth.uid()));

-- Personal saved/rule data cannot point the profile's evidence document at another user's file.
create or replace function public.check_profile_item_document() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.evidence_document_id is not null and not exists (
    select 1 from public.documents d where d.id = new.evidence_document_id and d.user_id = new.user_id
  ) then raise exception 'evidence document must belong to the same user'; end if;
  return new;
end $$;
create trigger trg_profile_item_doc before insert or update on public.profile_items for each row execute function check_profile_item_document();

-- ───── 5. Public catalogue: read published records; writes via service role only ─────
do $$
declare t text;
begin
  foreach t in array array['countries','fields_of_study','opportunity_categories','campuses','program_languages','program_components','scholarship_coverage','scholarship_program_links','eligibility_rules'] loop
    execute format('grant select on public.%I to anon, authenticated', t);
    execute format('create policy %I on public.%I for select to anon, authenticated using (true)', t || '_read', t);
  end loop;
  foreach t in array array['universities','academic_programs','scholarships','opportunities'] loop
    execute format('grant select on public.%I to anon, authenticated', t);
    execute format($p$create policy %I on public.%I for select to anon, authenticated using (verification_status <> 'rejected')$p$, t || '_read_published', t);
  end loop;
end $$;

-- Evidence: public excerpts readable; raw payloads are never granted to clients.
grant select (id, source_id, item_kind, item_id, claim_type, source_url, page_title, captured_at, published_at, excerpt, authority) on public.source_evidence to anon, authenticated;
create policy evidence_read on public.source_evidence for select to anon, authenticated using (true);
grant select (id, item_kind, item_id, status, checked_at, method, policy, claims_checked, reason, next_review_at) on public.verification_records to anon, authenticated;
create policy verification_read on public.verification_records for select to anon, authenticated using (true);
grant select (id, item_kind, item_id, field_name, old_value, new_value, changed_at) on public.item_change_log to anon, authenticated;
create policy changes_read on public.item_change_log for select to anon, authenticated using (true);

-- Sources: public name/URL info; operational fields only for verifiers/admins.
grant select (id, name, provider_name, domain, base_url, source_type, authority, country_code, enabled) on public.sources to anon, authenticated;
create policy sources_read on public.sources for select to anon, authenticated using (true);

-- Internal tables: verifier/admin read; no client writes at all.
grant select on public.ingestion_runs, public.source_checks to authenticated;
create policy runs_admin_read on public.ingestion_runs for select to authenticated using (public.has_role('admin') or public.has_role('verifier'));
create policy checks_admin_read on public.source_checks for select to authenticated using (public.has_role('admin') or public.has_role('verifier'));
grant select on public.audit_events to authenticated;
create policy audit_admin_read on public.audit_events for select to authenticated using (public.has_role('admin'));
-- jobs, rate_limits, notification_deliveries: no grants => inaccessible to anon/authenticated.

-- ───── 6. Private document storage (Doc 07 §7) ─────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documents', 'documents', false, 10485760,
  array['application/pdf','image/png','image/jpeg','application/vnd.openxmlformats-officedocument.wordprocessingml.document','text/plain'])
on conflict (id) do update set public = false;

create policy documents_objects_select_own on storage.objects for select to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = auth.uid()::text);
create policy documents_objects_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'documents' and (storage.foldername(name))[1] = auth.uid()::text);
create policy documents_objects_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = auth.uid()::text);
