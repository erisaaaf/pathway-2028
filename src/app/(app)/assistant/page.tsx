import { pageContext } from "@/lib/page";
import { PageHeader, Notice } from "@/components/ui";
import { Chat } from "./chat";

export const metadata = { title: "AI Assistant" };

export default async function Assistant({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const { supabase, user, t } = await pageContext();
  const { c } = await searchParams;
  const { data: convs } = await supabase.from("assistant_conversations").select("id, title, updated_at").eq("user_id", user.id).order("updated_at", { ascending: false }).limit(30);
  const active = c && (convs ?? []).some((x) => x.id === c) ? c : null;
  const { data: messages } = active
    ? await supabase.from("assistant_messages").select("id, role, content, structured, created_at").eq("conversation_id", active).order("created_at")
    : { data: [] };
  const configured = Boolean(process.env.ANTHROPIC_API_KEY);
  return (
    <>
      <PageHeader title={t.assistant.title} subtitle={t.assistant.subtitle} />
      {!configured && <div className="mb-4"><Notice>{t.assistant.notConfigured}</Notice></div>}
      <Chat t={t.assistant} common={t.common} conversations={convs ?? []} activeId={active} initial={(messages ?? []) as any[]} disabled={!configured} />
    </>
  );
}
