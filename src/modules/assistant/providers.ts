import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import * as z from "zod/v4";
import { AssistantReply } from "./contract";

/**
 * LLM provider abstraction (TD-21). Retrieval, rule-engine eligibility and citation validation
 * are provider-independent; adapters only turn (system, messages) into a validated AssistantReply.
 * Every adapter is server-only and reads its key from the server environment.
 */
export interface ChatTurn { role: "user" | "assistant"; content: string }
export interface ProviderResult { reply: AssistantReply | null; refused: boolean; meta: Record<string, unknown> }
export interface LlmProvider { name: string; generate(system: string, turns: ChatTurn[]): Promise<ProviderResult> }

export class AssistantUnavailable extends Error {}

/** Anthropic Claude (paid API; no free tier). Official SDK, structured output, refusal fallback. */
function anthropicProvider(apiKey: string, model: string): LlmProvider {
  const client = new Anthropic({ apiKey, maxRetries: 2, timeout: 90_000 });
  return {
    name: "anthropic",
    async generate(system, turns) {
      const response = await client.beta.messages.parse({
        model,
        max_tokens: 16000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        thinking: { type: "adaptive" },
        output_config: { effort: "medium", format: betaZodOutputFormat(AssistantReply) },
        system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
        messages: turns,
      });
      return {
        reply: response.parsed_output ?? null,
        refused: response.stop_reason === "refusal",
        meta: { provider: "anthropic", model: response.model, stop_reason: response.stop_reason, usage: { input: response.usage.input_tokens, output: response.usage.output_tokens } },
      };
    },
  };
}

/**
 * Any OpenAI-compatible chat-completions endpoint (Groq, Mistral, OpenRouter, self-hosted).
 * Requests JSON-schema output and still validates the result with zod; one repair retry.
 */
function openAiCompatibleProvider(baseUrl: string, apiKey: string, model: string, strictSchema: boolean): LlmProvider {
  const schema = z.toJSONSchema(AssistantReply) as Record<string, unknown>;
  delete schema.$schema;
  async function call(messages: Array<{ role: string; content: string }>) {
    const res = await fetch(`${baseUrl.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(90_000),
      body: JSON.stringify({
        model,
        temperature: 0.2,
        max_tokens: 4096,
        messages,
        response_format: strictSchema
          ? { type: "json_schema", json_schema: { name: "assistant_reply", strict: true, schema } }
          : { type: "json_object" },
      }),
    });
    const body = (await res.json().catch(() => ({}))) as { choices?: Array<{ message?: { content?: string; refusal?: string }; finish_reason?: string }>; usage?: unknown; error?: { message?: string } };
    if (!res.ok) throw new Error(`LLM provider error ${res.status}: ${body.error?.message ?? "unknown"}`);
    return body;
  }
  return {
    name: "openai_compatible",
    async generate(system, turns) {
      const instructions = strictSchema ? system : `${system}\n\nRespond ONLY with a JSON object matching this JSON Schema:\n${JSON.stringify(schema)}`;
      const messages = [{ role: "system", content: instructions }, ...turns];
      let body = await call(messages);
      let choice = body.choices?.[0];
      if (choice?.message?.refusal) return { reply: null, refused: true, meta: { provider: "openai_compatible", model } };
      let parsed = AssistantReply.safeParse(safeJson(choice?.message?.content));
      if (!parsed.success) {
        body = await call([...messages, { role: "assistant", content: choice?.message?.content ?? "" }, { role: "user", content: "That was not valid JSON for the required schema. Return only the corrected JSON object." }]);
        choice = body.choices?.[0];
        parsed = AssistantReply.safeParse(safeJson(choice?.message?.content));
      }
      return { reply: parsed.success ? parsed.data : null, refused: false, meta: { provider: "openai_compatible", model, finish_reason: choice?.finish_reason, usage: body.usage } };
    },
  };
}

function safeJson(text: string | undefined): unknown {
  if (!text) return null;
  try {
    return JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, ""));
  } catch {
    return null;
  }
}

/** Selected by AI_PROVIDER. Nothing is called unless a key for the chosen provider is configured. */
export function getProvider(env: NodeJS.ProcessEnv = process.env): LlmProvider {
  const provider = (env.AI_PROVIDER ?? (env.ANTHROPIC_API_KEY ? "anthropic" : "")).toLowerCase();
  if (provider === "anthropic") {
    if (!env.ANTHROPIC_API_KEY) throw new AssistantUnavailable("ANTHROPIC_API_KEY is not configured");
    return anthropicProvider(env.ANTHROPIC_API_KEY, env.AI_MODEL || "claude-opus-5-5");
  }
  if (provider === "openai_compatible") {
    if (!env.AI_BASE_URL || !env.AI_API_KEY || !env.AI_MODEL) throw new AssistantUnavailable("AI_BASE_URL, AI_API_KEY and AI_MODEL are required");
    return openAiCompatibleProvider(env.AI_BASE_URL, env.AI_API_KEY, env.AI_MODEL, env.AI_STRICT_JSON_SCHEMA !== "false");
  }
  throw new AssistantUnavailable("No AI provider is configured");
}

export function assistantConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  try {
    getProvider(env);
    return true;
  } catch {
    return false;
  }
}
