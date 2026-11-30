/**
 * Framework-independent HTTP client for an Unform engine.
 * Works in browsers and Node 18+ (uses global fetch unless one is injected).
 */
import {
  ApiErrorSchema,
  parseComponents,
  SessionSnapshotSchema,
  TurnResponseSchema,
  type ApiErrorCode,
  type JsonInput,
  type LocalePreference,
  type ParsedComponent,
  type SessionSnapshot,
  type TurnResponse,
  type UiComponent,
} from "./protocol";

export interface UnformClientOptions {
  /** Base URL of the Unform engine, e.g. "https://example.com" or "" for same origin. */
  baseUrl?: string;
  /** Signed session token returned by createSession(). Optional for same-origin cookie sessions. */
  sessionToken?: string;
  fetch?: typeof fetch;
  /** Request timeout in milliseconds (default 20000). */
  timeoutMs?: number;
  /** Send cookies (same-origin cookie sessions). Default "same-origin". */
  credentials?: RequestCredentials;
}

export class UnformApiError extends Error {
  constructor(
    public readonly code: ApiErrorCode | "network" | "invalid_response",
    message: string,
    public readonly status: number,
    public readonly retryable: boolean,
    public readonly currentRevision?: number,
  ) {
    super(message);
    this.name = "UnformApiError";
  }
}

export interface ClientState {
  sessionId: string | null;
  sessionToken: string | null;
  revision: number;
}

export interface UnformClient {
  readonly state: Readonly<ClientState>;
  createSession(opts?: { reset?: boolean; locale?: LocalePreference }): Promise<SessionSnapshot>;
  getSession(): Promise<SessionSnapshot>;
  deleteSession(): Promise<void>;
  sendTurn(transcript: string, opts?: { locale?: LocalePreference; turnId?: string }): Promise<TurnResponse>;
  invokeAction(action: string, input?: JsonInput, opts?: { locale?: LocalePreference; turnId?: string }): Promise<TurnResponse>;
}

export function newTurnId(): string {
  const c = globalThis.crypto;
  if (c && "randomUUID" in c) return c.randomUUID();
  return `t_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
}

/** Split validated components from ones the client could not validate. */
export function splitComponents(raw: unknown[]): { valid: UiComponent[]; parsed: ParsedComponent[] } {
  const parsed = parseComponents(raw);
  return { valid: parsed.flatMap((p) => (p.ok ? [p.component] : [])), parsed };
}

export function createUnformClient(options: UnformClientOptions = {}): UnformClient {
  const baseUrl = (options.baseUrl ?? "").replace(/\/+$/, "");
  const doFetch = options.fetch ?? globalThis.fetch.bind(globalThis);
  const timeoutMs = options.timeoutMs ?? 20000;
  const state: ClientState = {
    sessionId: null,
    sessionToken: options.sessionToken ?? null,
    revision: 0,
  };

  async function request(method: string, path: string, body?: unknown): Promise<unknown> {
    const headers: Record<string, string> = { accept: "application/json" };
    if (body !== undefined) headers["content-type"] = "application/json";
    if (state.sessionToken) headers.authorization = `Bearer ${state.sessionToken}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let res: Response;
    try {
      res = await doFetch(`${baseUrl}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        credentials: options.credentials ?? "same-origin",
        signal: controller.signal,
      });
    } catch (err) {
      throw new UnformApiError("network", err instanceof Error ? err.message : "Network error", 0, true);
    } finally {
      clearTimeout(timer);
    }
    const text = await res.text();
    let json: unknown = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      throw new UnformApiError("invalid_response", `Non-JSON response (${res.status})`, res.status, res.status >= 500);
    }
    if (!res.ok) {
      const parsed = ApiErrorSchema.safeParse(json);
      if (parsed.success) {
        const e = parsed.data.error;
        throw new UnformApiError(e.code, e.message, res.status, e.retryable, e.currentRevision);
      }
      throw new UnformApiError("invalid_response", `HTTP ${res.status}`, res.status, res.status >= 500);
    }
    return json;
  }

  function acceptSnapshot(json: unknown): SessionSnapshot {
    const parsed = SessionSnapshotSchema.safeParse(json);
    if (!parsed.success) throw new UnformApiError("invalid_response", "Invalid session payload", 200, false);
    const snap = parsed.data;
    state.sessionId = snap.sessionId;
    state.sessionToken = snap.sessionToken;
    state.revision = snap.revision;
    return { ...snap, ui: splitComponents(snap.ui).valid };
  }

  function acceptTurn(json: unknown): TurnResponse {
    const parsed = TurnResponseSchema.safeParse(json);
    if (!parsed.success) throw new UnformApiError("invalid_response", "Invalid turn payload", 200, false);
    const turn = parsed.data;
    state.revision = Math.max(state.revision, turn.revision);
    return { ...turn, ui: splitComponents(turn.ui).valid };
  }

  function requireSession(): string {
    if (!state.sessionId) throw new UnformApiError("unauthorized", "Call createSession() first", 401, false);
    return state.sessionId;
  }

  /**
   * Retries once on network failure with the SAME turnId, so the server can
   * replay the stored response instead of executing the turn twice.
   */
  async function postIdempotent(path: string, body: Record<string, unknown>): Promise<TurnResponse> {
    try {
      return acceptTurn(await request("POST", path, body));
    } catch (err) {
      if (err instanceof UnformApiError && err.code === "network") {
        return acceptTurn(await request("POST", path, body));
      }
      throw err;
    }
  }

  return {
    get state() {
      return state;
    },
    async createSession(opts = {}) {
      return acceptSnapshot(await request("POST", "/api/session", { reset: opts.reset ?? false, locale: opts.locale ?? "auto" }));
    },
    async getSession() {
      return acceptSnapshot(await request("GET", "/api/session"));
    },
    async deleteSession() {
      await request("DELETE", "/api/session");
      state.sessionId = null;
      state.sessionToken = null;
      state.revision = 0;
    },
    async sendTurn(transcript, opts = {}) {
      const sessionId = requireSession();
      return postIdempotent("/api/turn", {
        sessionId,
        turnId: opts.turnId ?? newTurnId(),
        expectedRevision: state.revision,
        transcript,
        locale: opts.locale ?? "auto",
      });
    },
    async invokeAction(action, input = {}, opts = {}) {
      const sessionId = requireSession();
      return postIdempotent("/api/action", {
        sessionId,
        turnId: opts.turnId ?? newTurnId(),
        expectedRevision: state.revision,
        action,
        input,
        locale: opts.locale ?? "auto",
      });
    },
  };
}
