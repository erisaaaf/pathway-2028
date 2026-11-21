import { afterEach, describe, expect, it, vi } from "vitest";
import { getProvider, assistantConfigured, AssistantUnavailable } from "@/modules/assistant/providers";

const valid = { answer_text: "Hi", language: "en", facts: [], recommendations: ["Check the official page"], citations: [], confidence_label: "insufficient_evidence", known_unknowns: [], suggested_next_steps: [], related_item_ids: [], profile_update_suggestions: [] };
const env = { AI_PROVIDER: "openai_compatible", AI_BASE_URL: "https://llm.example/v1", AI_API_KEY: "k", AI_MODEL: "m" } as unknown as NodeJS.ProcessEnv;
const reply = (content: string, status = 200) => new Response(JSON.stringify(status === 200 ? { choices: [{ message: { content }, finish_reason: "stop" }] } : { error: { message: "rate limited" } }), { status });

afterEach(() => vi.unstubAllGlobals());

describe("provider selection", () => {
  it("is unavailable without configuration and never calls the network", () => {
    expect(() => getProvider({} as NodeJS.ProcessEnv)).toThrow(AssistantUnavailable);
    expect(assistantConfigured({} as NodeJS.ProcessEnv)).toBe(false);
    expect(assistantConfigured(env)).toBe(true);
    expect(getProvider({ ANTHROPIC_API_KEY: "x" } as unknown as NodeJS.ProcessEnv).name).toBe("anthropic");
  });
});

describe("OpenAI-compatible adapter", () => {
  it("sends a JSON-schema request with bearer auth and returns a validated reply", async () => {
    const fetchMock = vi.fn().mockResolvedValue(reply(JSON.stringify(valid)));
    vi.stubGlobal("fetch", fetchMock);
    const r = await getProvider(env).generate("sys", [{ role: "user", content: "q" }]);
    expect(r.reply?.answer_text).toBe("Hi");
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("https://llm.example/v1/chat/completions");
    expect(init.headers.Authorization).toBe("Bearer k");
    const body = JSON.parse(init.body);
    expect(body.response_format.type).toBe("json_schema");
    expect(body.messages[0]).toEqual({ role: "system", content: "sys" });
  });

  it("repairs once on invalid JSON, then gives up safely (no fabricated reply)", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(reply("not json")).mockResolvedValueOnce(reply(JSON.stringify(valid)));
    vi.stubGlobal("fetch", fetchMock);
    expect((await getProvider(env).generate("s", [{ role: "user", content: "q" }])).reply?.answer_text).toBe("Hi");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(reply('{"answer_text": 5}')));
    expect((await getProvider(env).generate("s", [{ role: "user", content: "q" }])).reply).toBeNull();
  });

  it("surfaces provider errors (e.g. free-tier rate limit) instead of answering", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(reply("", 429)));
    await expect(getProvider(env).generate("s", [{ role: "user", content: "q" }])).rejects.toThrow(/429/);
  });
});
