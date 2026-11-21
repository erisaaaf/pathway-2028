import Link from "next/link";
import { notFound } from "next/navigation";
import { pageContext } from "@/lib/page";
import { formatDate } from "@/lib/i18n";
import { Card, Field, PageHeader, SectionTitle, inputClass } from "@/components/ui";
import { DeadlineIndicator } from "@/components/trust";
import { ActionButton, JsonForm } from "@/components/client";
import { allowedNext } from "@/modules/applications/status";
import { uuid } from "@/lib/validation/schemas";
import { StatusSelect } from "./status-select";

export default async function ApplicationWorkspace({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  const { supabase, user, t, locale, today } = await pageContext();
  const { data: a } = await supabase.from("applications")
    .select("*, application_tasks(*), application_documents(document_id, purpose, documents(id, display_name, document_type)), application_status_history(*)")
    .eq("id", id).eq("user_id", user.id).maybeSingle();
  if (!a) notFound();
  const { data: docs } = await supabase.from("documents").select("id, display_name, document_type").eq("user_id", user.id).eq("status", "ready");
  const linked = new Set((a.application_documents ?? []).map((d: any) => d.document_id));
  const tasks = [...(a.application_tasks ?? [])].sort((x: any, y: any) => (x.due_at ?? "9").localeCompare(y.due_at ?? "9"));
  const target = a.program_id ? `/programs/${a.program_id}` : a.scholarship_id ? `/scholarships/${a.scholarship_id}` : a.opportunity_id ? `/opportunities/${a.opportunity_id}` : null;
  const statusLabels = t.applications.statuses as Record<string, string>;

  return (
    <>
      <Link href="/applications" className="mb-3 inline-block text-sm text-brand">← {t.applications.title}</Link>
      <PageHeader title={a.application_name} subtitle={a.academic_year ?? undefined} actions={
        <ActionButton path={`/applications/${id}`} method="DELETE" variant="ghost" confirm={t.common.confirmDelete} redirectTo="/applications">{t.common.delete}</ActionButton>
      } />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <div className="grid gap-4 sm:grid-cols-2">
              <StatusSelect id={id} current={a.status} options={allowedNext(a.status).map((s) => [s, statusLabels[s] ?? s])} label={t.applications.status} confirmSubmitted={t.applications.submittedConfirm} />
              <div><p className="text-sm font-medium text-navy-900">{t.common.deadline}</p><div className="mt-2"><DeadlineIndicator deadline={a.deadline_at} today={today} t={t} locale={locale} /></div></div>
            </div>
            {a.portal_url && <p className="mt-4 text-sm"><span className="text-ink-muted">{t.applications.portal}: </span><a href={a.portal_url} target="_blank" rel="noopener noreferrer" className="break-all text-brand">{a.portal_url} ↗</a></p>}
            {target && <p className="mt-1 text-sm"><Link href={target} className="text-brand">{t.common.viewDetails} →</Link></p>}
          </Card>

          <Card>
            <SectionTitle>{t.applications.tasks} <span className="text-ink-faint">({tasks.filter((x: any) => x.status === "done").length}/{tasks.length})</span></SectionTitle>
            <ul className="divide-y divide-paper-line">
              {tasks.map((task: any) => (
                <li key={task.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                  <div className="min-w-0">
                    <span className={task.status === "done" ? "text-ink-faint line-through" : ""}>{task.title}</span>
                    <span className="ml-2 text-xs text-ink-faint">{task.task_type}{task.due_at ? ` · ${formatDate(task.due_at, locale)}` : ""}</span>
                  </div>
                  <span className="flex shrink-0 gap-1">
                    <ActionButton path={`/applications/${id}/tasks/${task.id}`} method="PATCH" body={{ status: task.status === "done" ? "todo" : "done" }} variant="secondary">{task.status === "done" ? "↺" : "✓"}</ActionButton>
                    <ActionButton path={`/applications/${id}/tasks/${task.id}`} method="DELETE" variant="ghost" confirm={t.common.confirmDelete}>×</ActionButton>
                  </span>
                </li>
              ))}
            </ul>
            <JsonForm path={`/applications/${id}/tasks`} submitLabel={t.applications.addTask} resetOnSuccess className="mt-3 grid gap-2 sm:grid-cols-3">
              <Field label={t.applications.name} htmlFor="tt"><input id="tt" name="title" required className={inputClass} /></Field>
              <Field label={t.documents.type} htmlFor="ty">
                <select id="ty" name="task_type" className={inputClass}>{["essay", "recommendation", "transcript", "language_test", "portfolio", "form", "document", "interview", "other"].map((x) => <option key={x}>{x}</option>)}</select>
              </Field>
              <Field label={t.common.deadline} htmlFor="td"><input id="td" name="due_at" type="date" data-kind="nullable" className={inputClass} /></Field>
            </JsonForm>
          </Card>

          <Card>
            <SectionTitle>{t.applications.notes} & {t.applications.essay}</SectionTitle>
            <JsonForm path={`/applications/${id}`} method="PATCH" submitLabel={t.common.save}>
              <Field label={t.applications.notes} htmlFor="notes"><textarea id="notes" name="notes" data-kind="nullable" defaultValue={a.notes ?? ""} rows={4} className={`${inputClass} py-2`} /></Field>
              <Field label={t.applications.essay} htmlFor="essay" hint="Your own words. The assistant can suggest edits — it never writes achievements for you."><textarea id="essay" name="essay_draft" data-kind="nullable" defaultValue={a.essay_draft ?? ""} rows={10} className={`${inputClass} py-2 font-[inherit]`} /></Field>
              <Field label="Recommendation requirements" htmlFor="rec"><textarea id="rec" name="recommendation_requirements" data-kind="nullable" defaultValue={a.recommendation_requirements ?? ""} rows={2} className={`${inputClass} py-2`} /></Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label={t.common.deadline} htmlFor="dl"><input id="dl" name="deadline_at" type="date" data-kind="nullable" defaultValue={a.deadline_at ?? ""} className={inputClass} /></Field>
                <Field label={t.applications.plannedSubmission} htmlFor="ps"><input id="ps" name="planned_submission_date" type="date" data-kind="nullable" defaultValue={a.planned_submission_date ?? ""} className={inputClass} /></Field>
                <Field label={t.applications.portal} htmlFor="pu"><input id="pu" name="portal_url" type="url" data-kind="nullable" defaultValue={a.portal_url ?? ""} className={inputClass} /></Field>
                <Field label={t.applications.byYear} htmlFor="yr"><input id="yr" name="academic_year" data-kind="nullable" defaultValue={a.academic_year ?? ""} className={inputClass} /></Field>
              </div>
            </JsonForm>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <SectionTitle>{t.applications.documents}</SectionTitle>
            <ul className="space-y-2">
              {(a.application_documents ?? []).map((d: any) => (
                <li key={d.document_id} className="flex items-center justify-between gap-2 text-sm">
                  <span className="truncate">{d.documents?.display_name}</span>
                  <ActionButton path={`/applications/${id}/documents?document_id=${d.document_id}`} method="DELETE" variant="ghost">×</ActionButton>
                </li>
              ))}
            </ul>
            {(docs ?? []).filter((d) => !linked.has(d.id)).length > 0 ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {(docs ?? []).filter((d) => !linked.has(d.id)).map((d) => (
                  <ActionButton key={d.id} path={`/applications/${id}/documents`} body={{ document_id: d.id }}>＋ {d.display_name}</ActionButton>
                ))}
              </div>
            ) : <p className="mt-2 text-xs text-ink-muted"><Link href="/documents" className="text-brand underline">{t.documents.upload}</Link></p>}
          </Card>
          <Card>
            <SectionTitle>{t.applications.history}</SectionTitle>
            <ol className="space-y-1 text-sm">
              {[...(a.application_status_history ?? [])].sort((x: any, y: any) => y.changed_at.localeCompare(x.changed_at)).map((h: any) => (
                <li key={h.id}><span className="text-ink-faint">{formatDate(h.changed_at, locale, undefined, true)}</span> — {statusLabels[h.to_status]}</li>
              ))}
            </ol>
          </Card>
        </div>
      </div>
    </>
  );
}
