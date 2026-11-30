import type { Metadata } from "next";
import { CodeBlock } from "@/src/components/developer/code-block";
import { C, Callout, DocHeader, FieldTable, H2, H3, P, UL } from "@/src/components/developer/prose";
import { CUSTOM_MAP, FALLBACK, PROVIDER, RENDER_RECORDED, USE_UNFORM, CLIENT_ERRORS } from "@/src/components/developer/samples";

export const metadata: Metadata = { title: "React SDK — Unform developer docs" };

export default function ReactGuidePage() {
  return (
    <>
      <DocHeader
        eyebrow="Guides"
        title="React SDK"
        lead={
          <>
            <C>@unform-ai/react</C> gives you a provider that owns the session, a hook for sending turns, and a surface that renders schema v1 components through
            your own component map.
          </>
        }
      />

      <H2 id="provider">UnformProvider</H2>
      <P>Wrap the part of your app that talks to the engine. It creates (or receives) a client and, by default, creates or resumes a session on mount.</P>
      <CodeBlock code={PROVIDER} title="providers.tsx" lang="tsx" className="mt-5" maxHeight={false} />
      <FieldTable
        caption="UnformProvider props"
        fields={[
          { name: "client", type: "UnformClient", desc: "A client from createUnformClient(). Use this or baseUrl/sessionToken, not both." },
          { name: "baseUrl", type: "string", desc: 'Engine origin. "" means same origin.' },
          { name: "sessionToken", type: "string", desc: "A token saved from an earlier session." },
          { name: "autoStart", type: "boolean", desc: "Default true: POST /api/session once on mount. false: no request until you call sendTurn, invokeAction or reset." },
          { name: "locale", type: '"auto" | "en-IN" | "hi-IN"', desc: 'Sent with every request. Default "auto".' },
        ]}
      />

      <H2 id="use-unform">useUnform()</H2>
      <P>Reads the nearest provider. Throws if there is none.</P>
      <CodeBlock code={USE_UNFORM} title="composer.tsx" lang="tsx" className="mt-5" maxHeight={false} />
      <FieldTable
        caption="useUnform return value"
        fields={[
          { name: "client", type: "UnformClient", desc: "The underlying client (client.state has sessionId, revision)." },
          { name: "snapshot", type: "SessionSnapshot | null", desc: "From createSession / getSession / reset." },
          { name: "lastTurn", type: "TurnResponse | null", desc: "Latest turn or action response." },
          { name: "components", type: "UiComponent[]", desc: "lastTurn.ui, else snapshot.ui." },
          { name: "speechText", type: "string", desc: "lastTurn.speechText, else snapshot.speechText." },
          { name: "busy", type: "boolean", desc: "A request is in flight." },
          { name: "error", type: "Error | null", desc: "Last failure, usually an UnformApiError." },
          { name: "sendTurn(text)", type: "Promise<TurnResponse | null>", desc: "Creates a session first if needed. null on failure." },
          { name: "invokeAction(descriptor)", type: "Promise<TurnResponse | null>", desc: "Sends descriptor.action and descriptor.input to POST /api/action." },
          { name: "reset()", type: "Promise<SessionSnapshot | null>", desc: "POST /api/session with reset: true." },
        ]}
      />
      <Callout title="Conflicts are handled for you">
        On <C>revision_conflict</C> the provider reloads the session with <C>getSession()</C>, clears <C>lastTurn</C> and sets <C>error</C>. It does not retry
        automatically, so a stale request never overwrites newer state.
      </Callout>

      <H2 id="surface">UnformSurface</H2>
      <P>Renders components through a registry: your map first, then the defaults. Each item is validated; invalid ones go to the fallback.</P>
      <FieldTable
        caption="UnformSurface props"
        fields={[
          { name: "components", type: "UnformComponentMap", desc: "Partial map from type to renderer, typed per type: UnformComponentProps<\"product_grid\">, …" },
          { name: "fallback", type: "ComponentType<UnformFallbackProps>", desc: "Receives { type, error, raw } for unknown or invalid components." },
          { name: "ui", type: "readonly unknown[]", desc: "Render these raw payloads instead of the provider's current UI." },
          { name: "className", type: "string", desc: "Added to the unform-surface container." },
        ]}
      />
      <P>
        The defaults cover all eight types with semantic HTML and <C>unform-</C> class names; no CSS is shipped. Action buttons are disabled while{" "}
        <C>busy</C>. Clarification suggestions call <C>sendTurn</C>.
      </P>

      <H2 id="custom-mapping">Custom component mapping</H2>
      <P>
        A renderer receives the validated <C>component</C> and an <C>onAction(descriptor)</C> callback. Read <C>props.presentation</C> to honour layout and
        density hints; the engine already chose them from the request.
      </P>
      <CodeBlock code={CUSTOM_MAP} title="results.tsx" lang="tsx" className="mt-5" maxHeight={false} />

      <H2 id="fallback">Fallback</H2>
      <CodeBlock code={FALLBACK} title="safe-surface.tsx" lang="tsx" className="mt-5" maxHeight={false} />

      <H2 id="replay">Rendering stored payloads</H2>
      <P>
        With <C>autoStart={"{false}"}</C> and the <C>ui</C> prop, a surface renders recorded JSON without touching the network. The component gallery on this
        site works exactly like this.
      </P>
      <CodeBlock code={RENDER_RECORDED} title="replay.tsx" lang="tsx" className="mt-5" maxHeight={false} />

      <H2 id="client">Using the client directly</H2>
      <P>Outside React, or for server-side calls, use <C>createUnformClient</C> from <C>@unform-ai/core</C>.</P>
      <CodeBlock code={CLIENT_ERRORS} title="client.ts" lang="ts" className="mt-5" maxHeight={false} />
      <H3 id="client-options">Client options</H3>
      <UL>
        <li>
          <C>baseUrl</C>, <C>sessionToken</C>, <C>fetch</C> (inject one for tests or logging, as the live console does), <C>timeoutMs</C> (default 20000),{" "}
          <C>credentials</C> (default <C>&quot;same-origin&quot;</C>).
        </li>
        <li>
          Methods: <C>createSession(opts?)</C>, <C>getSession()</C>, <C>deleteSession()</C>, <C>sendTurn(text, opts?)</C>,{" "}
          <C>invokeAction(action, input?, opts?)</C>; <C>client.state</C> holds <C>sessionId</C>, <C>sessionToken</C>, <C>revision</C>.
        </li>
        <li>Responses are validated with Zod; invalid components are dropped from typed results. Use <C>parseComponents(raw)</C> to inspect raw payloads.</li>
      </UL>

      <H2 id="next">Next.js App Router</H2>
      <P>
        <C>UnformProvider</C> and <C>UnformSurface</C> are client components. A component map holds functions, which cannot cross from a Server Component, so
        build the provider, surface and map inside your own <C>&quot;use client&quot;</C> file.
      </P>
    </>
  );
}
