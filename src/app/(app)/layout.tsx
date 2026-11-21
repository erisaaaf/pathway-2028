import { redirect } from "next/navigation";
import { AppShell } from "@/components/shell";
import { createServiceClient, getSessionUser } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/server";
import { logger } from "@/lib/logger";

/** Grants admin to emails listed in ADMIN_EMAILS (server env). Never derived from client input. */
async function bootstrapAdmin(userId: string, email: string | undefined, isAdmin: boolean) {
  if (isAdmin || !email) return isAdmin;
  const list = (process.env.ADMIN_EMAILS ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  if (!list.includes(email.toLowerCase())) return false;
  const svc = createServiceClient();
  const { error } = await svc.from("user_roles").insert({ user_id: userId, role: "admin" });
  if (!error) {
    await svc.from("audit_events").insert({ actor_user_id: userId, action: "role.grant_admin_bootstrap", entity_type: "user", entity_id: userId });
    logger.info("admin_bootstrapped", { userId });
  }
  return !error || error.code === "23505";
}

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { supabase, user } = await getSessionUser();
  if (!user) redirect("/login");
  const { t, locale } = await getT();
  const [{ count }, { data: isAdminRole }] = await Promise.all([
    supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", user.id).is("read_at", null),
    supabase.rpc("has_role", { r: "admin" }),
  ]);
  const isAdmin = await bootstrapAdmin(user.id, user.email, isAdminRole === true);
  return (
    <AppShell t={t} locale={locale} unread={count ?? 0} isAdmin={isAdmin}>
      {children}
    </AppShell>
  );
}
