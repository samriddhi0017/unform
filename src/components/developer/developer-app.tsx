"use client";
/**
 * /developer: live capability inspector + console. Everything shown comes from
 * this engine's real responses: GET /api/capabilities and the requests the
 * SDK client on this page makes.
 */
import { useEffect, useState } from "react";
import { createUnformClient } from "@unform-ai/core";
import { UnformProvider } from "@unform-ai/react";
import { CapabilitiesView, type CapabilitiesDoc } from "./capabilities-view";
import { CodeBlock, json } from "./code-block";
import { LiveConsole } from "./live-console";
import { createRecorder } from "./recorder";
import { Snippets } from "./snippets";

type Load = { status: "loading" } | { status: "ok"; doc: CapabilitiesDoc } | { status: "error"; message: string };

export function DeveloperApp() {
  const [recorder] = useState(createRecorder);
  const [client] = useState(() => createUnformClient({ baseUrl: "", fetch: recorder.fetch }));
  const [caps, setCaps] = useState<Load>({ status: "loading" });

  useEffect(() => {
    let alive = true;
    fetch("/api/capabilities", { cache: "no-store" })
      .then(async (res) => {
        const body = (await res.json()) as CapabilitiesDoc & { error?: { message: string } };
        if (!res.ok || !Array.isArray(body.actions)) throw new Error(body.error?.message ?? `HTTP ${res.status}`);
        if (alive) setCaps({ status: "ok", doc: body });
      })
      .catch((err: unknown) => alive && setCaps({ status: "error", message: err instanceof Error ? err.message : String(err) }));
    return () => {
      alive = false;
    };
  }, []);

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 space-y-16 px-4 py-10 sm:px-6">
      <header className="max-w-3xl">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-subtle">Developer</p>
        <h1 className="mt-2 font-display text-4xl font-semibold sm:text-5xl">Live capability inspector</h1>
        <p className="mt-3 text-lg leading-relaxed text-ink-2">
          The registered actions, component schema and endpoints of this running engine, plus a console that shows the exact JSON each turn returns. Nothing
          on this page is mocked.
        </p>
        <nav aria-label="On this page" className="mt-5 flex flex-wrap gap-2 text-sm">
          {[
            ["#runtime", "Runtime"],
            ["#actions", "Actions"],
            ["#components", "Components & endpoints"],
            ["#console", "Live console"],
            ["#integrate", "Integrate"],
          ].map(([href, label]) => (
            <a key={href} href={href} className="inline-flex min-h-10 items-center rounded-full border border-line-strong bg-paper px-3.5 font-medium hover:border-ink">
              {label}
            </a>
          ))}
        </nav>
      </header>

      {caps.status === "loading" && <p className="text-subtle">Loading GET /api/capabilities…</p>}
      {caps.status === "error" && (
        <p role="alert" className="rounded-2xl bg-danger-soft px-4 py-3 text-danger">
          GET /api/capabilities failed: {caps.message}
        </p>
      )}
      {caps.status === "ok" && (
        <>
          <CapabilitiesView doc={caps.doc} />
          <details>
            <summary className="cursor-pointer text-sm font-medium text-ink-2">Raw GET /api/capabilities response</summary>
            <CodeBlock code={json(caps.doc)} title="/api/capabilities" className="mt-2" />
          </details>
        </>
      )}

      <section aria-labelledby="console" className="scroll-mt-6">
        <h2 id="console" className="font-display text-2xl font-semibold">
          Live console
        </h2>
        <p className="mt-1 max-w-3xl text-sm text-ink-2">
          Uses <code className="font-mono">UnformProvider</code> with an SDK client whose <code className="font-mono">fetch</code> is wrapped to record each
          request. It resumes this browser&apos;s cookie session, so it shares state with /experience and /store. Session tokens are redacted from the log.
        </p>
        <div className="mt-5">
          <UnformProvider client={client}>
            <LiveConsole recorder={recorder} actions={caps.status === "ok" ? caps.doc.actions : []} />
          </UnformProvider>
        </div>
      </section>

      <section aria-labelledby="integrate" className="scroll-mt-6">
        <h2 id="integrate" className="font-display text-2xl font-semibold">
          Integrate
        </h2>
        <p className="mt-1 max-w-3xl text-sm text-ink-2">
          These snippets match <code className="font-mono">docs/sdk.md</code>. The packages are version 0.1.0, ESM only, and installed from local tarballs or the
          workspace.
        </p>
        <div className="mt-6">
          <Snippets />
        </div>
      </section>
    </main>
  );
}
