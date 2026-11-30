/**
 * A fetch wrapper for createUnformClient({ fetch }) that records every real
 * request/response pair the SDK makes. The inspector log is built only from
 * these entries. Session tokens are redacted before anything is stored.
 */

export interface LogEntry {
  id: number;
  at: string;
  method: string;
  path: string;
  /** HTTP status, or null when the request never got a response. */
  status: number | null;
  durationMs: number;
  request: unknown;
  response: unknown;
  /** Network or parse failure message (no HTTP response body). */
  failure?: string;
}

const SECRET_KEYS = new Set(["sessiontoken", "authorization", "token", "apikey"]);

export function redact(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, SECRET_KEYS.has(k.toLowerCase()) ? "[redacted]" : redact(v)]));
  }
  return value;
}

function parseJson(text: string | null | undefined): unknown {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text.slice(0, 2000);
  }
}

export interface Recorder {
  fetch: typeof fetch;
  subscribe(listener: () => void): () => void;
  getEntries(): readonly LogEntry[];
  clear(): void;
}

const EMPTY: readonly LogEntry[] = [];

export function createRecorder(limit = 100): Recorder {
  let seq = 0;
  let entries: readonly LogEntry[] = EMPTY;
  const listeners = new Set<() => void>();
  const push = (e: LogEntry) => {
    entries = [...entries, e].slice(-limit);
    listeners.forEach((l) => l());
  };

  const recordingFetch: typeof fetch = async (input, init) => {
    const started = performance.now();
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url, window.location.origin);
    const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
    const request = redact(parseJson(typeof init?.body === "string" ? init.body : null));
    const base = { id: ++seq, at: new Date().toISOString(), method, path: url.pathname, request };
    try {
      const res = await fetch(input, init);
      const text = await res.clone().text().catch(() => null);
      push({ ...base, status: res.status, durationMs: Math.round(performance.now() - started), response: redact(parseJson(text)) });
      return res;
    } catch (err) {
      push({ ...base, status: null, durationMs: Math.round(performance.now() - started), response: null, failure: err instanceof Error ? `${err.name}: ${err.message}` : String(err) });
      throw err;
    }
  };

  return {
    fetch: recordingFetch,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getEntries: () => entries,
    clear() {
      entries = EMPTY;
      listeners.forEach((l) => l());
    },
  };
}
