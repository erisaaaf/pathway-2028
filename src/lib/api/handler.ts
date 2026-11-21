import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { ZodError, type ZodTypeAny, type z } from "zod";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { getSessionUser, createServiceClient } from "@/lib/supabase/server";
import { logger } from "@/lib/logger";
import { ConfigError } from "@/lib/env";

/** Standard error envelope (Doc 05 §3). */
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public fieldErrors?: Record<string, string[]>,
    public headers?: Record<string, string>,
  ) {
    super(message);
  }
}

export const notFound = () => new ApiError(404, "NOT_FOUND", "The resource does not exist or is not accessible.");
export const forbidden = () => new ApiError(403, "FORBIDDEN", "You do not have permission to perform this action.");

export interface Ctx {
  req: NextRequest;
  requestId: string;
  user: User;
  supabase: SupabaseClient; // user-scoped, RLS enforced
  params: Record<string, string>;
}

type RateLimit = { bucket: string; limit: number; windowSeconds: number };

interface Options<B extends ZodTypeAny | undefined, Q extends ZodTypeAny | undefined> {
  body?: B;
  query?: Q;
  rateLimit?: RateLimit;
  maxBodyBytes?: number;
}

type Inferred<T> = T extends ZodTypeAny ? z.infer<T> : undefined;

function errorResponse(err: unknown, requestId: string) {
  if (err instanceof ApiError) {
    return NextResponse.json(
      { error: { code: err.code, message: err.message, field_errors: err.fieldErrors, request_id: requestId } },
      { status: err.status, headers: err.headers },
    );
  }
  if (err instanceof ZodError) {
    const fe: Record<string, string[]> = {};
    for (const i of err.issues) (fe[i.path.join(".") || "_"] ??= []).push(i.message);
    return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "The request contains invalid fields.", field_errors: fe, request_id: requestId } }, { status: 400 });
  }
  if (err instanceof ConfigError) {
    logger.error("configuration_error", { requestId, err });
    return NextResponse.json({ error: { code: "NOT_CONFIGURED", message: "The service is not configured yet.", request_id: requestId } }, { status: 503 });
  }
  logger.error("unhandled_api_error", { requestId, err });
  return NextResponse.json({ error: { code: "INTERNAL_ERROR", message: "Something went wrong. Please try again.", request_id: requestId } }, { status: 500 });
}

export async function enforceRateLimit(rl: RateLimit, key: string) {
  const { data, error } = await createServiceClient().rpc("rate_limit_hit", { p_bucket: `${rl.bucket}:${key}`, p_limit: rl.limit, p_window_seconds: rl.windowSeconds });
  if (error) {
    logger.warn("rate_limit_unavailable", { bucket: rl.bucket, error: error.message });
    return; // fail open on limiter outage, but log it
  }
  if (data === false) throw new ApiError(429, "RATE_LIMITED", "Too many requests. Please wait and try again.", undefined, { "Retry-After": String(rl.windowSeconds) });
}

/**
 * Authenticated JSON route handler. The owner is ALWAYS the session user; handlers never
 * accept a user_id from the client (Doc 05 §1).
 */
export function route<B extends ZodTypeAny | undefined = undefined, Q extends ZodTypeAny | undefined = undefined>(
  opts: Options<B, Q>,
  fn: (ctx: Ctx & { body: Inferred<B>; query: Inferred<Q> }) => Promise<unknown>,
) {
  return async (req: NextRequest, segment: { params: Promise<Record<string, string>> }) => {
    const requestId = req.headers.get("x-request-id") ?? crypto.randomUUID();
    const started = Date.now();
    try {
      // CSRF defense in depth: state-changing requests must come from this origin.
      if (req.method !== "GET" && req.method !== "HEAD") {
        const origin = req.headers.get("origin");
        if (origin && new URL(origin).host !== req.nextUrl.host) throw new ApiError(403, "FORBIDDEN", "Cross-origin request rejected.");
      }
      const { supabase, user } = await getSessionUser();
      if (!user) throw new ApiError(401, "UNAUTHORIZED", "Please sign in.");
      if (opts.rateLimit) await enforceRateLimit(opts.rateLimit, user.id);

      let body: unknown = undefined;
      if (opts.body) {
        const text = await req.text();
        if (text.length > (opts.maxBodyBytes ?? 100_000)) throw new ApiError(413, "PAYLOAD_TOO_LARGE", "Request body is too large.");
        body = opts.body.parse(text ? JSON.parse(text) : {});
      }
      const query = opts.query ? opts.query.parse(Object.fromEntries(req.nextUrl.searchParams)) : undefined;
      const params = (await segment?.params) ?? {};
      const result = await fn({ req, requestId, user, supabase, params, body: body as Inferred<B>, query: query as Inferred<Q> });
      logger.info("api_request", { requestId, method: req.method, path: req.nextUrl.pathname, status: 200, ms: Date.now() - started, actor: user.id });
      if (result instanceof Response) return result;
      if (result === null) return new NextResponse(null, { status: 204 });
      return NextResponse.json({ data: result, meta: { request_id: requestId } });
    } catch (err) {
      if (err instanceof SyntaxError) return errorResponse(new ApiError(400, "BAD_REQUEST", "Malformed JSON."), requestId);
      logger.info("api_request_failed", { requestId, method: req.method, path: req.nextUrl.pathname, code: err instanceof ApiError ? err.code : "INTERNAL_ERROR" });
      return errorResponse(err, requestId);
    }
  };
}

export function list<T>(data: T[], page: number, pageSize: number, total: number | null) {
  return NextResponse.json({ data, meta: { page, page_size: pageSize, total: total ?? data.length, has_more: total != null ? page * pageSize < total : false } });
}

/** Map a PostgREST error to an API error without leaking internals. */
export function dbError(error: { code?: string; message: string } | null): never | void {
  if (!error) return;
  if (error.code === "23505") throw new ApiError(409, "CONFLICT", "This record already exists.");
  if (error.code === "42501" || /row-level security/.test(error.message)) throw forbidden();
  if (error.code === "23514" || error.code === "22P02" || error.code === "23503") throw new ApiError(422, "UNPROCESSABLE", "The request violates a data rule.");
  if (error.code === "PGRST116") throw notFound();
  throw new Error(error.message);
}

export async function audit(action: string, actor: string | null, entityType: string, entityId: string | null, requestId: string, metadata: Record<string, unknown> = {}) {
  const { error } = await createServiceClient().from("audit_events").insert({ action, actor_user_id: actor, entity_type: entityType, entity_id: entityId, request_id: requestId, metadata });
  if (error) logger.warn("audit_write_failed", { action, error: error.message });
}

export async function requireRole(supabase: SupabaseClient, role: "admin" | "verifier") {
  const { data, error } = await supabase.rpc("has_role", { r: role });
  if (error || data !== true) throw forbidden();
}
