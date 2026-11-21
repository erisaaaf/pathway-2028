import * as z from "zod/v4";
import type { RetrievedRecord } from "./retrieval";

/** Response contract (Doc 08 §4). */
export const AssistantReply = z.object({
  answer_text: z.string().describe("The answer in the user's language. Markdown allowed. Facts must come from the records."),
  language: z.enum(["en", "sq"]),
  facts: z.array(z.string()).describe("Factual statements drawn from records, each one supported by a citation."),
  recommendations: z.array(z.string()).describe("Advice and suggestions, clearly separate from facts."),
  citations: z.array(z.object({ record_id: z.string(), url: z.string(), claim: z.string() })),
  confidence_label: z.enum(["verified_from_official_source", "supported_but_not_official", "needs_manual_review", "insufficient_evidence"]),
  known_unknowns: z.array(z.string()),
  suggested_next_steps: z.array(z.string()),
  related_item_ids: z.array(z.string()),
  profile_update_suggestions: z.array(z.string()).describe("Facts the user mentioned that could be saved to their profile — never saved automatically."),
});
export type AssistantReply = z.infer<typeof AssistantReply>;

/**
 * Post-validation (defense in depth against hallucinated citations): every citation must point
 * at a retrieved record and one of its known URLs; confidence is capped by what was cited.
 */
export function enforceGrounding(reply: AssistantReply, records: RetrievedRecord[]): AssistantReply & { dropped_citations: number } {
  const byId = new Map(records.map((r) => [r.id, r]));
  const allowedUrls = (r: RetrievedRecord) => new Set([r.url, ...r.evidence.map((e) => e.url)].filter(Boolean) as string[]);
  const citations = reply.citations.filter((c) => {
    const r = byId.get(c.record_id);
    return !!r && allowedUrls(r).has(c.url);
  });
  const dropped = reply.citations.length - citations.length;
  const related = reply.related_item_ids.filter((id) => byId.has(id));
  let confidence = reply.confidence_label;
  const cited = citations.map((c) => byId.get(c.record_id)!);
  if (confidence === "verified_from_official_source" && !cited.some((r) => r.verification === "verified")) {
    confidence = cited.length ? "supported_but_not_official" : "insufficient_evidence";
  }
  if (reply.facts.length > 0 && citations.length === 0) confidence = "insufficient_evidence";
  const unknowns = [...reply.known_unknowns];
  if (dropped > 0) unknowns.push("Some statements could not be linked to a stored source and were not cited.");
  return { ...reply, citations, related_item_ids: related, confidence_label: confidence, known_unknowns: unknowns, dropped_citations: dropped };
}
