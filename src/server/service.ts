/**
 * Glue between HTTP route handlers and the engine: config, repository,
 * session ownership, rate limits and error mapping.
 */
import { ActionRequestSchema, TurnRequestSchema, type ApiErrorCode, type Capabilities, type LocalePreference, type SessionSnapshot } from "@unform-ai/core";
import { executeTurn, EngineError, type EngineDeps } from "@/src/engine/orchestrator";
import { composeUi } from "@/src/engine/compose";
import { initialState, summarize } from "@/src/engine/state";
import { inferIntentWithGemini, ProviderError } from "@/src/providers/gemini";
import { getRepository } from "@/src/repositories";
import { StorageUnavailableError, type UnformRepository } from "@/src/repositories/contract";
import { getConfig, type RuntimeConfig } from "./config";
import { rateLimit } from "./rate-limit";
import { getSigningSecret, issueToken, newSessionId, SESSION_COOKIE, TOKEN_TTL_SECONDS, verifyToken } from "./session-token";

export const MAX_BODY_BYTES = 8 * 1024;

export class HttpError extends Error {
  constructor(public status: number, public code: ApiErrorCode, message: string, public retryable = false, public currentRevision?: number) {
    super(message);
  }
}

export function errorResponse(err: unknown): Response {
  if (err instanceof HttpError) {
    return Response.json(
      { error: { code: err.code, message: err.message, retryable: err.retryable, ...(err.currentRevision !== undefined ? { currentRevision: err.currentRevision } : {}) } },
      { status: err.status, headers: err.code === "rate_limited" ? { "retry-after": "10" } : undefined },
    );
  }
  if (err instanceof EngineError) {
    const status = { revision_conflict: 409, not_found: 404, unknown_action: 400, action_denied: 403, bad_request: 400 }[err.code];
    return errorResponse(new HttpError(status, err.code, err.message, err.code === "revision_conflict", err.currentRevision));
  }
  if (err instanceof StorageUnavailableError) {
    return errorResponse(new HttpError(503, "storage_unavailable", "Storage is unavailable. Your request was not saved; please retry.", true));
  }
  console.error("[unform] internal error", err instanceof Error ? err.message : err);
  return errorResponse(new HttpError(500, "internal", "Internal error", true));
}

export interface Runtime {
  cfg: RuntimeConfig;
  repo: UnformRepository;
  secret: string;
  deps: EngineDeps;
  capabilities: Capabilities;
}

export async function getRuntime(): Promise<Runtime> {
  const cfg = getConfig();
  if (cfg.modeSetting === "connected" && cfg.problems.some((p) => p.startsWith("UNFORM_MODE=connected"))) {
    throw new HttpError(503, "provider_unavailable", "Connected mode is misconfigured. See /api/health.", false);
  }
  const repo = await getRepository(cfg);
  const secret = await getSigningSecret(cfg);
  const mode = cfg.gemini && cfg.supabase ? "connected" : "local";
  const deps: EngineDeps = {
    repo,
    mode,
    inferWithModel: cfg.gemini
      ? async (transcript, state, catalog) => {
          const r = await inferIntentWithGemini({ apiKey: cfg.gemini!.apiKey, model: cfg.gemini!.model, transcript, state, catalog });
          return { envelope: r.envelope, model: cfg.gemini!.model, repaired: r.repaired };
        }
      : undefined,
  };
  const capabilities: Capabilities = {
    mode,
    inference: cfg.gemini ? "gemini" : "rules",
    inferenceModel: cfg.gemini?.model ?? null,
    storage: repo.kind,
    storageDurable: repo.durable,
    tts: cfg.sarvam ? "sarvam" : "none",
    ttsModel: cfg.sarvam?.model ?? null,
  };
  return { cfg, repo, secret, deps, capabilities };
}

void ProviderError;

/* ----------------------------- Request guards ----------------------------- */

export function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  return (fwd?.split(",")[0] ?? req.headers.get("x-real-ip") ?? "local").trim().slice(0, 64);
}

/** Cookie-authenticated writes must come from the same origin (CSRF). */
export function assertSameOrigin(req: Request, usingCookie: boolean) {
  if (!usingCookie) return;
  const origin = req.headers.get("origin");
  if (!origin) return; // same-origin fetches from older browsers / curl without cookies
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    if (new URL(origin).host !== host) throw new HttpError(403, "forbidden", "Cross-origin request rejected");
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw new HttpError(403, "forbidden", "Bad origin");
  }
}

export function limit(key: string, max: number, windowMs: number) {
  const r = rateLimit(key, max, windowMs);
  if (!r.ok) throw new HttpError(429, "rate_limited", `Too many requests. Try again in ${r.retryAfterSec}s.`, true);
}

export async function readJson(req: Request): Promise<unknown> {
  const len = Number(req.headers.get("content-length") ?? "0");
  if (len > MAX_BODY_BYTES) throw new HttpError(413, "payload_too_large", "Request body too large");
  const text = await req.text();
  if (text.length > MAX_BODY_BYTES) throw new HttpError(413, "payload_too_large", "Request body too large");
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    throw new HttpError(400, "bad_request", "Body must be JSON");
  }
}

function readCookie(req: Request, name: string): string | null {
  const raw = req.headers.get("cookie");
  if (!raw) return null;
  for (const part of raw.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return decodeURIComponent(v.join("="));
  }
  return null;
}

/** Resolve the caller's session id from a signed bearer token or cookie. */
export function authenticate(req: Request, secret: string): { sessionId: string | null; viaCookie: boolean } {
  const auth = req.headers.get("authorization");
  if (auth?.startsWith("Bearer ")) {
    const sid = verifyToken(secret, auth.slice(7).trim());
    if (sid) return { sessionId: sid, viaCookie: false };
  }
  const sid = verifyToken(secret, readCookie(req, SESSION_COOKIE));
  return { sessionId: sid, viaCookie: !!sid };
}

export function sessionCookie(token: string, secure: boolean): string {
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${TOKEN_TTL_SECONDS}${secure ? "; Secure" : ""}`;
}

export function clearCookie(secure: boolean): string {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure ? "; Secure" : ""}`;
}

export function isSecureRequest(req: Request): boolean {
  const proto = req.headers.get("x-forwarded-proto");
  if (proto) return proto.split(",")[0].trim() === "https";
  return new URL(req.url).protocol === "https:";
}

/* ------------------------------- Operations ------------------------------- */

function greeting(locale: "hi-IN" | "en-IN") {
  return locale === "hi-IN"
    ? "नमस्ते! मैं Unform हूँ। बताइए, कैसा फ़ोन चाहिए? बजट और ज़रूरत बोलिए।"
    : "Hello! I'm Unform. Tell me what kind of phone you need, with a budget and what matters to you.";
}

export async function snapshotFor(rt: Runtime, sessionId: string, resumed: boolean): Promise<SessionSnapshot> {
  const rec = await rt.repo.getSession(sessionId);
  if (!rec) throw new HttpError(404, "not_found", "Session not found");
  const catalog = await rt.repo.listProducts();
  const byId = new Map(catalog.map((p) => [p.id, p]));
  return {
    sessionId: rec.id,
    sessionToken: issueToken(rt.secret, rec.id),
    revision: rec.revision,
    mode: rt.capabilities.mode,
    capabilities: rt.capabilities,
    speechText: rec.revision === 0 ? greeting(rec.state.locale) : rec.state.lastSpeechText,
    locale: rec.state.locale,
    ui: composeUi(rec.state, byId, rec.state.locale, { orders: rec.state.view === "orders" ? await rt.repo.listOrders(rec.id) : undefined }),
    stateSummary: summarize(rec.state),
    pendingConfirmation: rec.state.pendingConfirmation,
    recentTurns: rec.state.recentTurns,
    resumed,
  };
}

export async function createOrResume(rt: Runtime, req: Request, opts: { reset: boolean; locale: LocalePreference }): Promise<SessionSnapshot> {
  const { sessionId } = authenticate(req, rt.secret);
  if (sessionId && !opts.reset) {
    const existing = await rt.repo.getSession(sessionId);
    if (existing) return snapshotFor(rt, sessionId, true);
  }
  if (sessionId && opts.reset) await rt.repo.deleteSession(sessionId);
  const id = newSessionId();
  const locale = opts.locale === "auto" ? "hi-IN" : opts.locale;
  await rt.repo.createSession(id, initialState(locale));
  return snapshotFor(rt, id, false);
}

async function ownedSession(rt: Runtime, req: Request, bodySessionId: string) {
  const { sessionId, viaCookie } = authenticate(req, rt.secret);
  if (!sessionId) throw new HttpError(401, "unauthorized", "Missing or invalid session token. Create a session first.");
  if (sessionId !== bodySessionId) throw new HttpError(403, "forbidden", "Session does not belong to this caller");
  assertSameOrigin(req, viaCookie);
  const rec = await rt.repo.getSession(sessionId);
  if (!rec) throw new HttpError(404, "not_found", "Session expired or was reset. Start a new session.");
  return rec;
}

export async function handleTurn(rt: Runtime, req: Request) {
  const body = TurnRequestSchema.safeParse(await readJson(req));
  if (!body.success) throw new HttpError(400, "bad_request", body.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  const session = await ownedSession(rt, req, body.data.sessionId);
  limit(`turn:s:${session.id}`, 30, 60_000);
  return executeTurn(rt.deps, {
    session,
    turnId: body.data.turnId,
    expectedRevision: body.data.expectedRevision,
    localePref: body.data.locale,
    transcript: body.data.transcript,
  });
}

export async function handleAction(rt: Runtime, req: Request) {
  const body = ActionRequestSchema.safeParse(await readJson(req));
  if (!body.success) throw new HttpError(400, "bad_request", body.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  const session = await ownedSession(rt, req, body.data.sessionId);
  limit(`action:s:${session.id}`, 60, 60_000);
  return executeTurn(rt.deps, {
    session,
    turnId: body.data.turnId,
    expectedRevision: body.data.expectedRevision,
    localePref: body.data.locale,
    uiAction: { action: body.data.action, input: body.data.input },
  });
}
