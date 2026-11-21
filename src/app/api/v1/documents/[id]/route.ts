import { z } from "zod";
import { audit, dbError, notFound, route } from "@/lib/api/handler";
import { createServiceClient } from "@/lib/supabase/server";
import { isoDate, uuid } from "@/lib/validation/schemas";
import { safeDisplayName } from "@/modules/documents/validate";

const patch = z.object({
  display_name: z.string().min(1).max(200).transform(safeDisplayName),
  document_type: z.enum(["cv", "transcript", "certificate", "toefl", "recommendation", "motivation_letter", "essay", "passport_related", "other"]),
  issue_date: isoDate.nullable(), expiry_date: isoDate.nullable(),
}).partial().strict();

export const PATCH = route({ body: patch }, async ({ supabase, user, params, body }) => {
  const { data, error } = await supabase.from("documents").update(body).eq("id", uuid.parse(params.id)).eq("user_id", user.id).select("id, display_name, document_type").maybeSingle();
  dbError(error);
  if (!data) throw notFound();
  return data;
});

export const DELETE = route({}, async ({ supabase, user, params, requestId }) => {
  const id = uuid.parse(params.id);
  const { data: doc } = await supabase.from("documents").select("id, storage_path").eq("id", id).eq("user_id", user.id).maybeSingle();
  if (!doc) throw notFound();
  await createServiceClient().storage.from("documents").remove([doc.storage_path]);
  const { error } = await supabase.from("documents").delete().eq("id", id).eq("user_id", user.id);
  dbError(error);
  await audit("document.deleted", user.id, "document", id, requestId);
  return null;
});
