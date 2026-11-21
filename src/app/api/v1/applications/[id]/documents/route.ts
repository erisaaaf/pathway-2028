import { z } from "zod";
import { dbError, notFound, route } from "@/lib/api/handler";
import { uuid } from "@/lib/validation/schemas";

const body = z.object({ document_id: uuid, purpose: z.string().max(200).nullable().optional() }).strict();

export const POST = route({ body }, async ({ supabase, params, body }) => {
  const { error } = await supabase.from("application_documents").insert({ application_id: uuid.parse(params.id), document_id: body.document_id, purpose: body.purpose ?? null });
  dbError(error); // RLS requires both the application and the document to be the caller's
  return { linked: true };
});

export const DELETE = route({}, async ({ supabase, params, req }) => {
  const docId = uuid.parse(req.nextUrl.searchParams.get("document_id"));
  const { data, error } = await supabase.from("application_documents").delete().eq("application_id", uuid.parse(params.id)).eq("document_id", docId).select("document_id");
  dbError(error);
  if (!data?.length) throw notFound();
  return null;
});
