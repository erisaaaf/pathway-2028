import "server-only";
import type { ZodTypeAny } from "zod";
import { dbError, notFound, route } from "./handler";
import { uuid } from "@/lib/validation/schemas";

/**
 * Owner-scoped collection routes for tables with a direct user_id column. user_id is always
 * set from the session (never the body), and RLS re-checks ownership in the database.
 */
export function ownedCollection(table: string, createSchema: ZodTypeAny, order = "created_at") {
  return {
    GET: route({}, async ({ supabase, user }) => {
      const { data, error } = await supabase.from(table).select("*").eq("user_id", user.id).order(order);
      dbError(error);
      return data;
    }),
    POST: route({ body: createSchema, rateLimit: { bucket: `create:${table}`, limit: 60, windowSeconds: 60 } }, async ({ supabase, user, body }) => {
      const { data, error } = await supabase.from(table).insert({ ...(body as object), user_id: user.id }).select().single();
      dbError(error);
      return data;
    }),
  };
}

export function ownedItem(table: string, updateSchema: ZodTypeAny) {
  return {
    PATCH: route({ body: updateSchema }, async ({ supabase, user, body, params }) => {
      const id = uuid.parse(params.id);
      const { data, error } = await supabase.from(table).update(body as object).eq("id", id).eq("user_id", user.id).select().maybeSingle();
      dbError(error);
      if (!data) throw notFound();
      return data;
    }),
    DELETE: route({}, async ({ supabase, user, params }) => {
      const id = uuid.parse(params.id);
      const { data, error } = await supabase.from(table).delete().eq("id", id).eq("user_id", user.id).select("id");
      dbError(error);
      if (!data?.length) throw notFound();
      return null;
    }),
  };
}
