import { pageContext } from "@/lib/page";
import { formatDate } from "@/lib/i18n";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";
import { ActionButton } from "@/components/client";
import { UploadForm, DownloadButton } from "./upload";

export const metadata = { title: "Documents" };

const size = (b: number) => (b > 1_048_576 ? `${(b / 1_048_576).toFixed(1)} MB` : `${Math.ceil(b / 1024)} KB`);

export default async function Documents() {
  const { supabase, user, t, locale } = await pageContext();
  const { data } = await supabase.from("documents").select("id, display_name, mime_type, file_size, document_type, status, created_at, application_documents(application_id, applications(application_name))").eq("user_id", user.id).order("created_at", { ascending: false });
  const docs = (data ?? []) as any[];
  return (
    <>
      <PageHeader title={t.documents.title} subtitle={t.documents.subtitle} />
      <Card className="mb-4"><UploadForm t={t} /></Card>
      {docs.length === 0 ? <EmptyState title={t.documents.empty} /> : (
        <ul className="grid gap-3 md:grid-cols-2">
          {docs.map((d) => (
            <Card as="li" key={d.id}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-medium text-navy-900">{d.display_name}</p>
                  <p className="text-xs text-ink-muted">{t.documents.types[d.document_type as keyof typeof t.documents.types]} · {d.mime_type.split("/").pop()} · {size(d.file_size)} · {t.documents.uploaded} {formatDate(d.created_at, locale)}</p>
                  {(d.application_documents ?? []).map((l: any) => <Badge key={l.application_id} tone="brand">{l.applications?.application_name}</Badge>)}
                </div>
                {d.status !== "ready" && <Badge tone="warn">{d.status}</Badge>}
              </div>
              <div className="mt-3 flex gap-2">
                {d.status === "ready" && <DownloadButton id={d.id} label={t.documents.download} />}
                <ActionButton path={`/documents/${d.id}`} method="DELETE" variant="ghost" confirm={t.common.confirmDelete}>{t.common.delete}</ActionButton>
              </div>
            </Card>
          ))}
        </ul>
      )}
    </>
  );
}
