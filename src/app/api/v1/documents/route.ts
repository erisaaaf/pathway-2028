import { dbError, route } from "@/lib/api/handler";

export const GET = route({}, async ({ supabase, user }) => {
  // Metadata only — never storage URLs (Doc 05 §4.8).
  const { data, error } = await supabase.from("documents").select("id, display_name, original_filename, mime_type, file_size, document_type, status, issue_date, expiry_date, created_at, application_documents(application_id)").eq("user_id", user.id).order("created_at", { ascending: false });
  dbError(error);
  return data;
});
