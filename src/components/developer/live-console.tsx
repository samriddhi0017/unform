"use client";
/**
 * Live console: sends real turns/actions through the SDK and shows the exact
 * JSON the engine returned next to what UnformSurface renders from it. The
 * log lists only requests the SDK actually made (see recorder.ts).
 */
import { useMemo, useState, useSyncExternalStore } from "react";
import clsx from "clsx";
import type { ActionInfo, JsonInput, PendingConfirmation, StateSummary } from "@unform-ai/core";
import { UnformSurface, useUnform } from "@unform-ai/react";
import { Info, RefreshCw, RotateCcw, Send, Trash2, Zap } from "lucide-react";
import { SafeFallback, unformComponents } from "@/src/components/unform/renderers";
import { Button, Pill } from "@/src/components/unform/ui";
import { CodeBlock, json } from "./code-block";
import type { LogEntry, Recorder } from "./recorder";

const NO_ENTRIES: readonly LogEntry[] = [];
const VIEWS = ["full", "ui", "actionTrace", "stateSummary", "inference", "pendingConfirmation", "request"] as const;
type View = (typeof VIEWS)[number];

type Obj = Record<string, unknown>;
const asObj = (v: unknown): Obj | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : null);

function errorOf(e: LogEntry): { code: string; message: string } | null {
  const err = asObj(asObj(e.response)?.error);
  return err ? { code: String(err.code ?? "error"), message: String(err.message ?? "") } : null;
}

function revisionOf(e: LogEntry): number | null {
  const r = asObj(e.response);
  if (typeof r?.revision === "number") return r.revision;
  const cur = asObj(r?.error)?.currentRevision;
  return typeof cur === "number" ? cur : null;
}

function detailOf(e: LogEntry): string {
  if (e.failure) return e.failure;
  const err = errorOf(e);
  if (err) return `${err.code}: ${err.message}`;
  const r = asObj(e.response);
  if (!r) return "";
  const inf = asObj(r.inference);
  if (inf) {
    const trace = Array.isArray(r.actionTrace) ? r.actionTrace.map((t) => `${asObj(t)?.action}:${asObj(t)?.status}`).join(", ") : "";
    return [`${inf.source}${inf.model ? ` (${inf.model})` : ""}`, inf.intentType ? `intent ${inf.intentType}` : null, trace || "no action", r.replayed ? "replayed" : null]
      .filter(Boolean)
      .join(" · ");
  }
  if (typeof r.resumed === "boolean") return r.resumed ? "session resumed" : "new session";
  return "";
}

/** A starting input for an action, from its schema plus current session state. */
function exampleInput(a: ActionInfo | undefined, state: StateSummary | undefined, pending: PendingConfirmation | null | undefined): string {
  if (!a) return "{}";
  const schema = asObj(a.inputJsonSchema);
  const props = asObj(schema?.properties) ?? {};
  const required = Array.isArray(schema?.required) ? (schema.required as string[]) : [];
  const list = state ? (state.view === "comparison" && state.comparisonIds.length ? state.comparisonIds : state.visibleProductIds) : [];
  const out: Obj = {};
  for (const key of required) {
    const node = asObj(props[key]) ?? {};
    if (key === "productId") out[key] = list[0] ?? "";
    else if (key === "productIds") out[key] = list.slice(0, 2);
    else if (key === "confirmationId") out[key] = pending?.confirmationId ?? "";
    else if (Array.isArray(node.enum)) out[key] = node.enum[0];
    else if (node.type === "integer" || node.type === "number") out[key] = typeof node.minimum === "number" ? Math.max(node.minimum, 1) : 1;
    else if (node.type === "array") out[key] = [];
    else if (node.type === "boolean") out[key] = false;
    else out[key] = "";
  }
  return JSON.stringify(out, null, 2);
}

export function LiveConsole({ recorder, actions }: { recorder: Recorder; actions: ActionInfo[] }) {
  const { client, snapshot, lastTurn, busy, error, sendTurn, invokeAction, reset } = useUnform();
  const entries = useSyncExternalStore(recorder.subscribe, recorder.getEntries, () => NO_ENTRIES);
  const [pinnedId, setPinnedId] = useState<number | null>(null);
  const [view, setView] = useState<View>("full");
  const [renderer, setRenderer] = useState<"app" | "sdk">("app");
  const [text, setText] = useState("");
  const [actionName, setActionName] = useState("");
  const [actionInput, setActionInput] = useState<string | null>(null);
  const [inputError, setInputError] = useState<string | null>(null);

  const latest = entries.at(-1);
  const selected = (pinnedId !== null ? entries.find((e) => e.id === pinnedId) : undefined) ?? latest;
  const isLatest = selected?.id === latest?.id;
  const response = asObj(selected?.response);
  const ui = Array.isArray(response?.ui) ? (response.ui as unknown[]) : [];
  const state = lastTurn?.stateSummary ?? snapshot?.stateSummary;
  const pending = lastTurn ? lastTurn.pendingConfirmation : snapshot?.pendingConfirmation;
  const revision = lastTurn?.revision ?? snapshot?.revision;
  const sessionId = client.state.sessionId;

  const action = actions.find((a) => a.name === (actionName || actions[0]?.name));
  const inputText = actionInput ?? exampleInput(action, state, pending);

  const viewValue = useMemo(() => {
    if (!selected) return "";
    if (view === "full") return json(selected.response ?? { failure: selected.failure });
    if (view === "request") return json(selected.request ?? null);
    if (!response || !(view in response)) return `// "${view}" is not present in this response`;
    return json(response[view]);
  }, [selected, response, view]);

  const send = async () => {
    const t = text.trim();
    if (!t || busy) return;
    setPinnedId(null);
    if (await sendTurn(t)) setText("");
  };

  const invoke = async () => {
    if (!action || busy) return;
    let parsed: unknown;
    try {
      parsed = JSON.parse(inputText);
    } catch (err) {
      setInputError(`Not sent: input is not valid JSON (${(err as Error).message}).`);
      return;
    }
    if (!asObj(parsed)) {
      setInputError("Not sent: input must be a JSON object.");
      return;
    }
    setInputError(null);
    setPinnedId(null);
    await invokeAction({ action: action.name, input: parsed as JsonInput });
    setActionInput(null);
  };

  const errorCount = entries.filter((e) => e.failure || (e.status ?? 0) >= 400).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-paper px-4 py-3 text-sm">
        <p className="font-mono text-[13px] text-ink-2">
          session {sessionId ? `${sessionId.slice(0, 8)}…` : "—"} · revision {revision ?? "—"} · view {state?.view ?? "—"}
        </p>
        <div className="flex flex-wrap gap-1">
          <Button size="sm" variant="ghost" disabled={busy || !sessionId} onClick={() => void client.getSession().catch(() => undefined)} title="GET /api/session (recorded in the log)">
            <RefreshCw size={14} aria-hidden /> GET session
          </Button>
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => void reset()} title="POST /api/session {reset:true}. Also resets /experience and /store in this browser.">
            <RotateCcw size={14} aria-hidden /> New session
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <form
          className="rounded-2xl border border-line bg-paper p-4"
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
        >
          <label htmlFor="dev-utterance" className="flex items-start gap-1.5 text-[13px] text-ink-2">
            <Info size={14} aria-hidden className="mt-0.5 shrink-0 text-brand" />
            <span>
              <strong>Send a turn.</strong> Focus the input, activate Wispr Flow, speak, then send. Typing also works.
            </span>
          </label>
          <textarea
            id="dev-utterance"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void send();
              }
            }}
            rows={3}
            maxLength={600}
            placeholder="Budget 25,000 kar do, lekin Samsung ke phones mat dikhana"
            className="mt-2 w-full resize-y rounded-xl border border-line-strong bg-porcelain px-3 py-2 text-base outline-none focus:border-ink"
          />
          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] text-subtle">POST /api/turn</span>
            <Button type="submit" variant="primary" size="sm" disabled={busy || !text.trim()}>
              <Send size={14} aria-hidden /> {busy ? "Working" : "Send turn"}
            </Button>
          </div>
        </form>

        <form
          className="rounded-2xl border border-line bg-paper p-4"
          onSubmit={(e) => {
            e.preventDefault();
            void invoke();
          }}
        >
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="dev-action" className="text-[13px] font-semibold text-ink-2">
              Invoke an action
            </label>
            <select
              id="dev-action"
              value={action?.name ?? ""}
              onChange={(e) => {
                setActionName(e.target.value);
                setActionInput(null);
                setInputError(null);
              }}
              className="min-h-9 w-full min-w-0 rounded-full border border-line-strong bg-porcelain px-3 font-mono text-[13px] sm:w-auto sm:flex-1"
            >
              {actions.map((a) => (
                <option key={a.name} value={a.name}>
                  {a.name}
                  {a.exposedToUi ? "" : " (engine only)"}
                </option>
              ))}
            </select>
          </div>
          {action && !action.exposedToUi && (
            <p className="mt-1.5 text-xs text-warn">Not exposed to UI: the server should answer action_denied.</p>
          )}
          <label htmlFor="dev-action-input" className="sr-only">
            Action input JSON
          </label>
          <textarea
            id="dev-action-input"
            value={inputText}
            onChange={(e) => setActionInput(e.target.value)}
            rows={3}
            spellCheck={false}
            className="mt-2 w-full resize-y rounded-xl border border-line-strong bg-porcelain px-3 py-2 font-mono text-[13px] outline-none focus:border-ink"
          />
          {inputError && (
            <p role="alert" className="text-xs text-danger">
              {inputError}
            </p>
          )}
          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] text-subtle">POST /api/action · validated server-side</span>
            <Button type="submit" size="sm" disabled={busy || !action}>
              <Zap size={14} aria-hidden /> Invoke
            </Button>
          </div>
        </form>
      </div>

      {error && (
        <p role="alert" className="rounded-xl bg-danger-soft px-4 py-2 text-sm text-danger">
          Last request failed: {error.message}
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <section aria-labelledby="dev-json" className="min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 id="dev-json" className="font-display text-lg font-semibold">
              Returned JSON
            </h3>
            {selected && (
              <p className="font-mono text-[12px] text-subtle">
                #{selected.id} {selected.method} {selected.path} · {selected.status ?? "no response"} · {selected.durationMs} ms
              </p>
            )}
          </div>
          <div className="mt-2 flex flex-wrap gap-1" role="group" aria-label="JSON section">
            {VIEWS.map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={view === v}
                onClick={() => setView(v)}
                className={clsx("min-h-8 rounded-full px-3 font-mono text-xs", view === v ? "bg-ink text-white" : "text-ink-2 hover:bg-black/5")}
              >
                {v}
              </button>
            ))}
          </div>
          {selected ? (
            <CodeBlock code={viewValue} title={`${selected.path} · ${view}${view === "full" ? " (session tokens redacted)" : ""}`} className="mt-2" />
          ) : (
            <p className="mt-2 rounded-2xl border border-dashed border-line-strong p-6 text-sm text-subtle">No requests yet.</p>
          )}
        </section>

        <section aria-labelledby="dev-render" className="min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 id="dev-render" className="font-display text-lg font-semibold">
              Rendered by UnformSurface
            </h3>
            <div className="flex gap-1" role="group" aria-label="Renderer">
              {(
                [
                  ["app", "App renderers"],
                  ["sdk", "SDK defaults"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={renderer === id}
                  onClick={() => setRenderer(id)}
                  className={clsx("min-h-8 rounded-full px-3 text-xs font-medium", renderer === id ? "bg-ink text-white" : "text-ink-2 hover:bg-black/5")}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <p className="mt-1 text-xs text-subtle">
            {ui.length} component{ui.length === 1 ? "" : "s"} from response #{selected?.id ?? "—"}
            {selected && !isLatest ? ". This is an earlier response; its buttons act on the current session state." : "."}
          </p>
          <div className="mt-2 max-h-[34rem] overflow-auto rounded-2xl border border-line bg-porcelain p-4">
            {ui.length ? (
              <UnformSurface ui={ui} components={renderer === "app" ? unformComponents : undefined} fallback={renderer === "app" ? SafeFallback : undefined} />
            ) : (
              <p className="text-sm text-subtle">This response has no ui components.</p>
            )}
          </div>
        </section>
      </div>

      <section aria-labelledby="dev-log">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 id="dev-log" className="font-display text-lg font-semibold">
            Request log{" "}
            <span className="font-sans text-sm font-normal text-subtle">
              · {entries.length} request{entries.length === 1 ? "" : "s"}
              {errorCount ? ` · ${errorCount} failed` : ""}
            </span>
          </h3>
          <div className="flex gap-1">
            {pinnedId !== null && (
              <Button size="sm" variant="ghost" onClick={() => setPinnedId(null)}>
                Follow latest
              </Button>
            )}
            <Button size="sm" variant="ghost" disabled={!entries.length} onClick={() => (recorder.clear(), setPinnedId(null))}>
              <Trash2 size={14} aria-hidden /> Clear
            </Button>
          </div>
        </div>
        <p className="mt-1 text-xs text-subtle">Every row is a real request made by this page&apos;s SDK client. Select a row to inspect it.</p>
        <div className="mt-2 overflow-x-auto rounded-2xl border border-line bg-paper">
          <table className="w-full min-w-[640px] text-left text-[13px]">
            <caption className="sr-only">Requests made by the live console</caption>
            <thead className="text-[11px] uppercase tracking-wider text-subtle">
              <tr>
                <th scope="col" className="px-3 py-2 font-medium">#</th>
                <th scope="col" className="px-3 py-2 font-medium">Time</th>
                <th scope="col" className="px-3 py-2 font-medium">Request</th>
                <th scope="col" className="px-3 py-2 font-medium">Status</th>
                <th scope="col" className="px-3 py-2 font-medium">Rev</th>
                <th scope="col" className="px-3 py-2 font-medium">Detail</th>
              </tr>
            </thead>
            <tbody>
              {entries.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-3 py-4 text-subtle">
                    No requests yet.
                  </td>
                </tr>
              )}
              {[...entries].reverse().map((e) => {
                const failed = Boolean(e.failure) || (e.status ?? 0) >= 400;
                return (
                  <tr key={e.id} className={clsx("border-t border-line", selected?.id === e.id && "bg-brand-soft/60")}>
                    <td className="px-3 py-1.5 font-mono">
                      <button
                        type="button"
                        onClick={() => setPinnedId(e.id)}
                        aria-pressed={selected?.id === e.id}
                        aria-label={`Inspect request ${e.id}`}
                        className="min-h-8 min-w-8 rounded-md font-semibold text-brand hover:bg-brand-soft"
                      >
                        {e.id}
                      </button>
                    </td>
                    <td className="px-3 py-1.5 font-mono text-subtle">{new Date(e.at).toLocaleTimeString("en-IN", { hour12: false })}</td>
                    <td className="px-3 py-1.5 font-mono">
                      {e.method} {e.path}
                    </td>
                    <td className="px-3 py-1.5">
                      <Pill tone={failed ? "danger" : "ok"}>{e.status ?? "network"}</Pill>
                    </td>
                    <td className="px-3 py-1.5 font-mono">{revisionOf(e) ?? "—"}</td>
                    <td className={clsx("px-3 py-1.5", failed ? "text-danger" : "text-ink-2")}>{detailOf(e)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
