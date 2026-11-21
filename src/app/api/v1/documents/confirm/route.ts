import { z } from "zod";
import { ApiError, audit, notFound, route } from "@/lib/api/handler";
import { createServiceClient } from "@/lib/supabase/server";
import { uuid, MAX_UPLOAD_BYTES } from "@/lib/validation/schemas";
import { sniffMatches } from "@/modules/documents/validate";

/** Step 2: verify the uploaded object belongs to the caller, matches declared size/type, then mark ready. */
export const POST = route({ body: z.object({ document_id: uuid }).strict() }, async ({ supabase, user, body, requestId }) => {
  const { data: doc } = await supabase.from("documents").select("*").eq("id", body.document_id).eq("user_id", user.id).maybeSingle();
  if (!doc) throw notFound();
  if (!doc.storage_path.startsWith(user.id + "/")) throw notFound();
  const svc = createServiceClient();
  const { data: blob, error } = await svc.storage.from("documents").download(doc.storage_path);
  if (error || !blob) throw new ApiError(409, "UPLOAD_MISSING", "The file was not received. Please upload again.");
  const head = new Uint8Array(await blob.slice(0, 4096).arrayBuffer());
  const valid = blob.size > 0 && blob.size <= MAX_UPLOAD_BYTES && sniffMatches(doc.mime_type, head);
  if (!valid) {
    await svc.storage.from("documents").remove([doc.storage_path]);
    await svc.from("documents").delete().eq("id", doc.id);
    await audit("document.rejected", user.id, "document", doc.id, requestId, { reason: "content_mismatch" });
    throw new ApiError(422, "INVALID_FILE", "The file content does not match its type or exceeds 10 MB.");
  }
  await svc.from("documents").update({ status: "ready", file_size: blob.size }).eq("id", doc.id).eq("user_id", user.id);
  await audit("document.uploaded", user.id, "document", doc.id, requestId);
  return { id: doc.id, status: "ready" };
});
