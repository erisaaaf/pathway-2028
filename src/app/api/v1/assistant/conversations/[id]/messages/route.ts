import { ApiError, dbError, notFound, route } from "@/lib/api/handler";
import { createServiceClient } from "@/lib/supabase/server";
import { assistantMessage, uuid } from "@/lib/validation/schemas";
import { answer, AssistantUnavailable, detectLanguage } from "@/modules/assistant/service";
import { logger } from "@/lib/logger";

export const maxDuration = 120;

export const POST = route({ body: assistantMessage, rateLimit: { bucket: "assistant", limit: 20, windowSeconds: 600 } }, async ({ supabase, user, params, body, requestId }) => {
  const id = uuid.parse(params.id);
  const { data: conv } = await supabase.from("assistant_conversations").select("id, title").eq("id", id).eq("user_id", user.id).maybeSingle();
  if (!conv) throw notFound();
  const { data: q, error } = await supabase.from("assistant_messages").insert({ conversation_id: id, role: "user", content: body.content }).select("id, role, content, created_at").single();
  dbError(error);
  let result;
  try {
    result = await answer(supabase, user.id, id, body.content);
  } catch (e) {
    if (e instanceof AssistantUnavailable) throw new ApiError(503, "ASSISTANT_UNAVAILABLE", "The AI assistant is not configured.");
    logger.error("assistant_failed", { requestId, err: e });
    throw new ApiError(503, "ASSISTANT_ERROR", "The assistant could not answer right now. Please try again.");
  }
  // Assistant replies are written server-side only (clients cannot forge assistant messages).
  const svc = createServiceClient();
  const { data: a, error: aErr } = await svc.from("assistant_messages").insert({ conversation_id: id, role: "assistant", content: result.reply.answer_text, structured: result.reply, model_metadata: result.meta }).select("id, role, content, structured, created_at").single();
  if (aErr) throw new Error(aErr.message);
  const patch: Record<string, unknown> = { updated_at: new Date().toISOString(), language_code: detectLanguage(body.content) };
  if (conv.title === "New conversation") patch.title = body.content.slice(0, 80);
  await svc.from("assistant_conversations").update(patch).eq("id", id).eq("user_id", user.id);
  return { question: q, answer: a };
});
