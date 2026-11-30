"use client";
/**
 * Live views of GET /api/capabilities: runtime, registered actions (with
 * their input JSON Schema as a table and as raw JSON) and endpoints.
 */
import type { ActionInfo } from "@unform-ai/core";
import clsx from "clsx";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CodeBlock, json } from "./code-block";
import { Callout } from "./prose";
import { useCapabilities, type CapabilitiesDoc } from "./use-capabilities";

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
  minLength?: number;
  maxLength?: number;
  description?: string;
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
  if (src.minLength !== undefined) parts.push(`min length ${src.minLength}`);
  if (src.maxLength !== undefined) parts.push(`max length ${src.maxLength}`);
  if (src.items?.maxLength !== undefined) parts.push(`each ≤ ${src.items.maxLength} chars`);
  if (n.default !== undefined) parts.push(`default ${JSON.stringify(n.default)}`);
  return parts.join(", ");
}

const permissionStyle = {
  read: "border-line-strong bg-paper text-ink-2",
  session_write: "border-brand/25 bg-brand-soft text-brand",
  order_commit: "border-warn/30 bg-warn-soft text-warn",
} as const;

function Tag({ children, className, title }: { children: React.ReactNode; className?: string; title?: string }) {
  return (
    <span title={title} className={clsx("inline-flex h-6 items-center rounded-full border px-2.5 text-[11.5px] font-medium", className)}>
      {children}
    </span>
  );
}

export function ActionEntry({ a }: { a: ActionInfo }) {
  const schema = (a.inputJsonSchema ?? {}) as JsonSchemaNode;
  const props = Object.entries(schema.properties ?? {});
  const required = new Set(schema.required ?? []);
  return (
    <article className="mt-10 first:mt-6" aria-labelledby={a.name}>
      <h3 id={a.name} data-toc="3" className="scroll-mt-24 font-mono text-[17px] font-semibold text-ink">
        {a.name}
      </h3>
      <div className="mt-2.5 flex flex-wrap gap-1.5">
        <Tag className={permissionStyle[a.permission]} title="Permission level">
          permission: {a.permission}
        </Tag>
        <Tag
          className={a.exposedToUi ? "border-ok/25 bg-ok-soft text-ok" : "border-line-strong bg-paper text-subtle"}
          title={a.exposedToUi ? "Components may invoke it via POST /api/action" : "Only the engine may call it; POST /api/action answers action_denied"}
        >
          {a.exposedToUi ? "exposedToUi" : "engine only"}
        </Tag>
        {a.requiresConfirmation && (
          <Tag className="border-warn/30 bg-warn-soft text-warn" title="Runs only against the exact pending confirmationId">
            requiresConfirmation
          </Tag>
        )}
      </div>
      <p className="mt-3 max-w-[46rem] text-[15px] leading-[1.7] text-ink-2">{a.description}</p>
      <Tabs defaultValue="params" className="mt-4">
        <TabsList>
          <TabsTrigger value="params" className="px-3 text-[13px]">
            Parameters
          </TabsTrigger>
          <TabsTrigger value="schema" className="px-3 text-[13px]">
            JSON Schema
          </TabsTrigger>
        </TabsList>
        <TabsContent value="params">
          {props.length > 0 ? (
            <div className="overflow-x-auto rounded-xl border border-line bg-paper">
              <table className="w-full min-w-[520px] text-left text-[13.5px]">
                <caption className="sr-only">Input parameters of {a.name}</caption>
                <thead className="border-b border-line bg-porcelain/70 text-[11.5px] uppercase tracking-[0.06em] text-subtle">
                  <tr>
                    <th scope="col" className="px-4 py-2.5 font-medium">Parameter</th>
                    <th scope="col" className="px-4 py-2.5 font-medium">Type</th>
                    <th scope="col" className="px-4 py-2.5 font-medium">Constraints</th>
                  </tr>
                </thead>
                <tbody>
                  {props.map(([name, node]) => (
                    <tr key={name} className="border-t border-line align-top first:border-t-0">
                      <th scope="row" className="whitespace-nowrap px-4 py-2.5 font-mono text-[13px] font-medium text-ink">
                        {name}
                        {required.has(name) && <span className="ml-1.5 font-sans text-[10px] font-semibold uppercase tracking-wider text-danger">required</span>}
                      </th>
                      <td className="px-4 py-2.5 font-mono text-[12.5px] text-brand">{typeOf(node)}</td>
                      <td className="px-4 py-2.5 text-ink-2">{constraints(node) || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="rounded-xl border border-dashed border-line-strong px-4 py-3 text-[13.5px] text-subtle">No input parameters. Send {"{}"}.</p>
          )}
        </TabsContent>
        <TabsContent value="schema">
          <CodeBlock code={json(a.inputJsonSchema)} title={`${a.name} · input (z.toJSONSchema, io: "input")`} lang="json" maxHeight="max-h-80" />
        </TabsContent>
      </Tabs>
    </article>
  );
}

export function RuntimeGrid({ doc }: { doc: CapabilitiesDoc }) {
  const c = doc.capabilities;
  const runtime: [string, string][] = [
    ["Mode", c.mode === "connected" ? "Connected" : "Local demo"],
    ["Intent", c.inference === "gemini" ? `Gemini · ${c.inferenceModel ?? "model not reported"}` : "Rule parser"],
    ["Storage", `${c.storage}${c.storageDurable ? " · durable" : " · ephemeral"}`],
    ["Speech", c.tts === "sarvam" ? `Sarvam · ${c.ttsModel ?? "?"}` : "None configured"],
    ["Protocol", `v${doc.protocolVersion} · ${doc.componentTypes.length} types`],
  ];
  return (
    <dl className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-3 lg:grid-cols-5">
      {runtime.map(([k, v]) => (
        <div key={k} className="bg-paper px-4 py-3">
          <dt className="text-[11px] font-medium uppercase tracking-[0.07em] text-subtle">{k}</dt>
          <dd className="mt-1 text-[13.5px] font-medium text-ink">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function LoadingState() {
  return (
    <div className="mt-6 space-y-3" aria-busy="true" aria-label="Loading GET /api/capabilities">
      <Skeleton className="h-16 w-full rounded-xl" />
      <Skeleton className="h-40 w-full rounded-xl" />
      <Skeleton className="h-40 w-full rounded-xl" />
    </div>
  );
}

/** Runtime + every registered action, read live from this engine. */
export function ActionsReference() {
  const caps = useCapabilities();
  if (caps.status === "loading") return <LoadingState />;
  if (caps.status === "error")
    return (
      <Callout tone="warn" title="GET /api/capabilities failed">
        {caps.message}
      </Callout>
    );
  const { doc } = caps;
  const uiCount = doc.actions.filter((a) => a.exposedToUi).length;
  return (
    <>
      <h2 id="runtime" data-toc="2" className="mt-12 scroll-mt-24 font-display text-[1.6rem] font-semibold tracking-[-0.015em] text-ink">
        This engine
      </h2>
      <RuntimeGrid doc={doc} />
      <h2 id="registered" data-toc="2" className="mt-16 scroll-mt-24 font-display text-[1.6rem] font-semibold tracking-[-0.015em] text-ink">
        Registered actions
      </h2>
      <p className="mt-3 text-[15px] leading-[1.7] text-ink-2">
        {doc.actions.length} actions, {uiCount} exposed to UI. Rendered from <code className="font-mono text-[0.9em]">registry.list()</code>; handlers are never sent.
      </p>
      {doc.actions.map((a) => (
        <ActionEntry key={a.name} a={a} />
      ))}
      <h2 id="raw" data-toc="2" className="mt-16 scroll-mt-24 font-display text-[1.6rem] font-semibold tracking-[-0.015em] text-ink">
        Raw response
      </h2>
      <CodeBlock code={json(doc)} title="GET /api/capabilities" lang="json" className="mt-5" />
    </>
  );
}
