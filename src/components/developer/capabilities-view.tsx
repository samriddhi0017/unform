"use client";
import type { ActionInfo, Capabilities } from "@unform-ai/core";
import { Pill } from "@/src/components/unform/ui";
import { CodeBlock, json } from "./code-block";

export interface CapabilitiesDoc {
  protocolVersion: number;
  componentTypes: string[];
  capabilities: Capabilities;
  actions: ActionInfo[];
  endpoints: { method: string; path: string; description: string }[];
}

interface JsonSchemaNode {
  type?: string | string[];
  enum?: unknown[];
  anyOf?: JsonSchemaNode[];
  items?: JsonSchemaNode;
  properties?: Record<string, JsonSchemaNode>;
  required?: string[];
  default?: unknown;
  minimum?: number;
  maximum?: number;
  exclusiveMinimum?: number;
  minItems?: number;
  maxItems?: number;
  maxLength?: number;
}

function typeOf(n: JsonSchemaNode): string {
  if (n.enum) return n.enum.map((v) => JSON.stringify(v)).join(" | ");
  if (n.anyOf) return n.anyOf.map(typeOf).join(" | ");
  const t = Array.isArray(n.type) ? n.type.join(" | ") : (n.type ?? "any");
  if (t === "array" && n.items) return `${typeOf(n.items)}[]`;
  return t;
}

function constraints(n: JsonSchemaNode): string {
  const parts: string[] = [];
  const src = n.anyOf?.find((a) => a.type !== "null") ?? n;
  if (src.minimum !== undefined) parts.push(`≥ ${src.minimum}`);
  if (src.exclusiveMinimum !== undefined) parts.push(`> ${src.exclusiveMinimum}`);
  if (src.maximum !== undefined) parts.push(`≤ ${src.maximum}`);
  if (src.minItems !== undefined) parts.push(`min ${src.minItems} items`);
  if (src.maxItems !== undefined) parts.push(`max ${src.maxItems} items`);
  if (src.maxLength !== undefined) parts.push(`max length ${src.maxLength}`);
  if (src.items?.maxLength !== undefined) parts.push(`each ≤ ${src.items.maxLength} chars`);
  if (n.default !== undefined) parts.push(`default ${JSON.stringify(n.default)}`);
  return parts.join(", ");
}

const permissionTone = { read: "neutral", session_write: "accent", order_commit: "warn" } as const;

function ActionCard({ a }: { a: ActionInfo }) {
  const schema = (a.inputJsonSchema ?? {}) as JsonSchemaNode;
  const props = Object.entries(schema.properties ?? {});
  const required = new Set(schema.required ?? []);
  return (
    <article className="rounded-2xl border border-line bg-paper p-4" aria-labelledby={`action-${a.name}`}>
      <div className="flex flex-wrap items-center gap-2">
        <h3 id={`action-${a.name}`} className="font-mono text-[15px] font-semibold">
          {a.name}
        </h3>
        <Pill tone={permissionTone[a.permission]} title="Permission level">
          {a.permission}
        </Pill>
        {a.requiresConfirmation && <Pill tone="warn">requires confirmation</Pill>}
        <Pill tone={a.exposedToUi ? "ok" : "neutral"} title={a.exposedToUi ? "Components may invoke it via POST /api/action" : "Only the engine may call it; POST /api/action is denied"}>
          {a.exposedToUi ? "exposed to UI" : "engine only"}
        </Pill>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-ink-2">{a.description}</p>
      {props.length > 0 ? (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[420px] text-left text-[13px]">
            <caption className="sr-only">Input parameters of {a.name}</caption>
            <thead className="text-[11px] uppercase tracking-wider text-subtle">
              <tr>
                <th scope="col" className="py-1.5 pr-3 font-medium">Parameter</th>
                <th scope="col" className="py-1.5 pr-3 font-medium">Type</th>
                <th scope="col" className="py-1.5 font-medium">Constraints</th>
              </tr>
            </thead>
            <tbody>
              {props.map(([name, node]) => (
                <tr key={name} className="border-t border-line align-top">
                  <th scope="row" className="py-1.5 pr-3 font-mono font-medium">
                    {name}
                    {required.has(name) && <span className="ml-1 text-danger" title="required">*</span>}
                  </th>
                  <td className="py-1.5 pr-3 font-mono text-ink-2">{typeOf(node)}</td>
                  <td className="py-1.5 text-subtle">{constraints(node) || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mt-3 text-[13px] text-subtle">No input parameters.</p>
      )}
      <details className="mt-3">
        <summary className="cursor-pointer text-[13px] font-medium text-ink-2">Input JSON Schema</summary>
        <CodeBlock code={json(a.inputJsonSchema)} title={`${a.name}.input.schema.json`} className="mt-2" />
      </details>
    </article>
  );
}

export function CapabilitiesView({ doc }: { doc: CapabilitiesDoc }) {
  const c = doc.capabilities;
  const runtime: [string, string][] = [
    ["Mode", c.mode === "connected" ? "connected" : "local demo"],
    ["Protocol version", String(doc.protocolVersion)],
    ["Intent inference", c.inference === "gemini" ? `Gemini (${c.inferenceModel ?? "model not reported"})` : "deterministic rules"],
    ["Storage", `${c.storage}${c.storageDurable ? " (durable)" : " (ephemeral)"}`],
    ["Spoken replies", c.tts === "sarvam" ? `Sarvam (${c.ttsModel ?? "model not reported"})` : "none configured"],
  ];
  return (
    <div className="space-y-10">
      <section aria-labelledby="runtime">
        <h2 id="runtime" className="font-display text-2xl font-semibold">
          Runtime
        </h2>
        <dl className="mt-4 grid grid-cols-1 gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-5">
          {runtime.map(([k, v]) => (
            <div key={k} className="bg-paper px-4 py-3">
              <dt className="text-[11px] uppercase tracking-wider text-subtle">{k}</dt>
              <dd className="mt-1 font-mono text-sm">{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="actions">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="actions" className="font-display text-2xl font-semibold">
            Registered actions
          </h2>
          <p className="text-sm text-subtle">From registry.list() via GET /api/capabilities. Handlers are never exposed.</p>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
          {doc.actions.map((a) => (
            <ActionCard key={a.name} a={a} />
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
        <section aria-labelledby="components">
          <h2 id="components" className="font-display text-2xl font-semibold">
            Component types
          </h2>
          <p className="mt-1 text-sm text-subtle">Schema v{doc.protocolVersion}, a discriminated union on <code className="font-mono">type</code>. Inspired by A2UI; not an A2UI implementation.</p>
          <ul className="mt-4 flex flex-wrap gap-2">
            {doc.componentTypes.map((t) => (
              <li key={t} className="rounded-full border border-line-strong bg-paper px-3 py-1.5 font-mono text-[13px]">
                {t}
              </li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="endpoints">
          <h2 id="endpoints" className="font-display text-2xl font-semibold">
            Endpoints
          </h2>
          <div className="mt-4 overflow-x-auto rounded-2xl border border-line bg-paper">
            <table className="w-full min-w-[480px] text-left text-sm">
              <caption className="sr-only">HTTP endpoints of this Unform engine</caption>
              <tbody>
                {doc.endpoints.map((e) => (
                  <tr key={`${e.method} ${e.path}`} className="border-t border-line first:border-t-0">
                    <td className="w-20 px-4 py-2.5 font-mono text-xs font-semibold text-brand">{e.method}</td>
                    <th scope="row" className="px-2 py-2.5 font-mono text-[13px] font-medium">
                      {e.path}
                    </th>
                    <td className="px-4 py-2.5 text-[13px] text-ink-2">{e.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
