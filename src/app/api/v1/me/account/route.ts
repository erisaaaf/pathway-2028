import { z } from "zod";
import { ApiError, audit, route } from "@/lib/api/handler";
import { createServiceClient } from "@/lib/supabase/server";

/**
 * Permanent account deletion (Doc 07 §9). Storage objects are removed first (database
 * cascades do not delete files), then the auth user — which cascades every owned row.
 */
export const DELETE = route({ body: z.object({ confirm: z.literal("DELETE") }).strict(), rateLimit: { bucket: "delete-account", limit: 3, windowSeconds: 3600 } }, async ({ user, requestId }) => {
  const svc = createServiceClient();
  const { data: docs } = await svc.from("documents").select("storage_path").eq("user_id", user.id);
  if (docs?.length) {
    const { error } = await svc.storage.from("documents").remove(docs.map((d) => d.storage_path));
    if (error) throw new ApiError(503, "STORAGE_UNAVAILABLE", "Could not delete your files; nothing was deleted. Please retry.");
  }
  await audit("account.delete", user.id, "user", user.id, requestId); // audit row holds no personal content
  const { error } = await svc.auth.admin.deleteUser(user.id);
  if (error) throw new ApiError(503, "DELETE_FAILED", "Account deletion failed. Please retry.");
  return null;
});
