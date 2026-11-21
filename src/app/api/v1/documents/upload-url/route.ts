import { audit, dbError, route } from "@/lib/api/handler";
import { createServiceClient } from "@/lib/supabase/server";
import { ALLOWED_MIME, uploadRequest } from "@/lib/validation/schemas";
import { safeDisplayName } from "@/modules/documents/validate";

/** Step 1: validate metadata, create a server-generated key under the user's folder, sign an upload URL. */
export const POST = route({ body: uploadRequest, rateLimit: { bucket: "upload", limit: 20, windowSeconds: 3600 } }, async ({ supabase, user, body, requestId }) => {
  const ext = ALLOWED_MIME[body.mime_type];
  const declaredExt = body.filename.split(".").pop()?.toLowerCase();
  const okExt = declaredExt === ext || (ext === "jpg" && declaredExt === "jpeg");
  if (!okExt) return Response.json({ error: { code: "VALIDATION_ERROR", message: "File extension does not match its type.", request_id: requestId } }, { status: 400 });
  const storagePath = `${user.id}/${crypto.randomUUID()}.${ext}`;
  const name = safeDisplayName(body.filename);
  const { data: doc, error } = await supabase.from("documents").insert({
    user_id: user.id, storage_path: storagePath, original_filename: name, display_name: name,
    mime_type: body.mime_type, file_size: body.file_size, document_type: body.document_type, status: "pending",
  }).select("id").single();
  dbError(error);
  const { data: signed, error: sErr } = await createServiceClient().storage.from("documents").createSignedUploadUrl(storagePath);
  if (sErr || !signed) throw new Error(sErr?.message ?? "could not sign upload");
  await audit("document.upload_requested", user.id, "document", doc!.id, requestId, { mime: body.mime_type, size: body.file_size });
  return { document_id: doc!.id, path: storagePath, token: signed.token };
});
