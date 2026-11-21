import { audit, notFound, route } from "@/lib/api/handler";
import { createServiceClient } from "@/lib/supabase/server";
import { uuid } from "@/lib/validation/schemas";

/** Ownership is checked on EVERY request through the RLS client; URLs live 60 seconds. */
export const GET = route({ rateLimit: { bucket: "download", limit: 60, windowSeconds: 3600 } }, async ({ supabase, user, params, requestId }) => {
  const id = uuid.parse(params.id);
  const { data: doc } = await supabase.from("documents").select("id, storage_path, display_name, status").eq("id", id).eq("user_id", user.id).maybeSingle();
  if (!doc || doc.status !== "ready") throw notFound();
  const { data, error } = await createServiceClient().storage.from("documents").createSignedUrl(doc.storage_path, 60, { download: doc.display_name });
  if (error || !data) throw new Error(error?.message ?? "sign failed");
  await audit("document.download", user.id, "document", id, requestId);
  return { url: data.signedUrl, expires_in: 60 };
});
