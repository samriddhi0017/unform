import type { Metadata } from "next";
import type { ReactNode } from "react";
import { CodeBlock } from "@/src/components/developer/code-block";
import { json } from "@/src/components/developer/json";
import { LiveGet } from "@/src/components/developer/live-get";
import { C, Callout, DataTable, DocHeader, FieldTable, H2, H3, Method, P, Source, type Field } from "@/src/components/developer/prose";
import { RECORDED_FILE, recordedTurn } from "@/src/components/developer/recorded";
import { CURL } from "@/src/components/developer/samples";

export const metadata: Metadata = { title: "HTTP API — Unform developer docs" };

function Endpoint({ id, method, path, children, meta }: { id: string; method: string; path: string; children: ReactNode; meta: [string, ReactNode][] }) {
  return (
    <section aria-labelledby={id} className="mt-16 border-t border-line pt-10 first:mt-8">
      <h2 id={id} data-toc="2" className="scroll-mt-24 flex flex-wrap items-center gap-2.5 font-mono text-[1.15rem] font-semibold text-ink">
        <Method method={method} /> {path}
      </h2>
      <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-1.5 text-[13.5px] sm:grid-cols-[auto_1fr]">
        {meta.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="font-medium text-subtle">{k}</dt>
            <dd className="text-ink-2">{v}</dd>
          </div>
        ))}
      </dl>
      {children}
    </section>
  );
}

const TURN_RESPONSE_FIELDS: Field[] = [
  { name: "sessionId", type: "string", desc: "Opaque session id." },
  { name: "turnId", type: "string", desc: "Echo of the request turnId." },
  { name: "revision", type: "integer", desc: "Session revision after this turn (expectedRevision + 1)." },
  { name: "mode", type: '"connected" | "local"', desc: "Engine mode that produced the response." },
  { name: "locale", type: '"en-IN" | "hi-IN"', desc: "Detected or forced reply language." },
  { name: "speechText", type: "string", desc: "Reply to show or speak (≤ 600 chars)." },
  { name: "ui", type: "UiComponent[]", desc: "Schema v1 components. See Components." },
  { name: "actionTrace", type: "TraceEntry[]", desc: "{ action, status: ok|denied|error|skipped, input, summary, durationMs } for every action actually run." },
  { name: "stateSummary", type: "StateSummary", desc: "view, filters, priorities, visibleProductIds, comparisonIds, selectedProductId, draft, lastOrderReference, locale." },
  { name: "pendingConfirmation", type: "PendingConfirmation | null", desc: "{ confirmationId, draftRevision, productId, quantity, totalInr } while a draft awaits confirmation." },
  { name: "inference", type: "InferenceInfo", desc: "{ source: gemini|rules|ui_action|system, model?, fallbackReason?, intentType?, repaired? }" },
  { name: "replayed", type: "boolean", desc: "true when returned from storage for a duplicate turnId." },
];

const SNAPSHOT_FIELDS: Field[] = [
  { name: "sessionId", type: "string", desc: "Opaque session id." },
  { name: "sessionToken", type: "string", desc: "Signed token. Send as Authorization: Bearer. Treat as a secret." },
  { name: "revision", type: "integer", desc: "Current revision; send as expectedRevision." },
  { name: "mode", type: '"connected" | "local"', desc: "Engine mode." },
  { name: "capabilities", type: "Capabilities", desc: "{ mode, inference, inferenceModel, storage, storageDurable, tts, ttsModel }" },
  { name: "speechText", type: "string", desc: "Greeting (revision 0) or the last reply." },
  { name: "locale", type: '"en-IN" | "hi-IN"', desc: "Session language." },
  { name: "ui", type: "UiComponent[]", desc: "Components for the current state, so a refresh restores the screen." },
  { name: "stateSummary", type: "StateSummary", desc: "Same shape as in turn responses." },
  { name: "pendingConfirmation", type: "PendingConfirmation | null", desc: "Active draft confirmation, if any." },
  { name: "recentTurns", type: "RecentTurn[]", desc: "Up to 12 { turnId, transcript, speechText, at, source }." },
  { name: "resumed", type: "boolean", desc: "true if an existing session was returned." },
];

const ERRORS: [string, string, string, string][] = [
  ["bad_request", "400", "Body is not JSON or fails the request schema; invalid action input.", "no"],
  ["unauthorized", "401", "Missing, invalid or expired session token.", "no"],
  ["forbidden", "403", "Body sessionId does not match the token, or a cross-origin cookie write.", "no"],
  ["action_denied", "403", "Action is not exposedToUi, or the registry denied it.", "no"],
  ["not_found", "404", "Session expired or was reset.", "no"],
  ["revision_conflict", "409", "expectedRevision is stale. Includes currentRevision.", "yes"],
  ["payload_too_large", "413", "Body larger than 8 KB.", "no"],
  ["rate_limited", "429", "Per-IP or per-session limit hit. Retry-After: 10.", "yes"],
  ["unknown_action", "400", "No action registered with that name.", "no"],
  ["internal", "500", "Unexpected server error. Details are logged, not returned.", "yes"],
  ["storage_unavailable", "503", "Storage failed; nothing was saved.", "yes"],
  ["provider_unavailable", "503", "TTS not configured, or connected mode misconfigured.", "varies"],
];

export default function ApiPage() {
  const t = recordedTurn("hinglish-journey", 0);
  const r = t.response;
  const turnRequest = { sessionId: r.sessionId, turnId: r.turnId, expectedRevision: r.revision - 1, transcript: t.transcript, locale: "auto" };
  const select = recordedTurn("hinglish-journey", 8);
  const qtyDescriptor = (select.response.ui[0] as { actions: { action: string; input: unknown }[] }).actions.find((a) => a.action === "update_quantity");
  const actionRequest = { sessionId: select.response.sessionId, turnId: "<new turn id>", expectedRevision: select.response.revision, action: qtyDescriptor?.action, input: qtyDescriptor?.input, locale: "auto" };

  return (
    <>
      <DocHeader
        eyebrow="Reference"
        title="HTTP API"
        lead="JSON over HTTP. All bodies are validated with the Zod schemas exported by @unform-ai/core, so the SDK types are the reference types."
      />

      <H2 id="basics">Basics</H2>
      <DataTable
        caption="Transport rules"
        head={["Rule", "Detail"]}
        rows={[
          ["Auth", <>Signed <C>unform_session</C> HttpOnly cookie (same origin) or <C>Authorization: Bearer &lt;sessionToken&gt;</C>. The token must own the body&apos;s <C>sessionId</C>.</>],
          ["Same origin", "Cookie-authenticated writes with a foreign Origin header are rejected (403 forbidden). The engine sends no CORS headers; call it from the same origin or a server."],
          ["Body cap", "8 KB per request (413 payload_too_large). transcript ≤ 600 characters."],
          ["Rate limits", "Per IP and per session, per minute: turn 60/IP and 30/session; action 120/IP and 60/session; session 120/IP, 40 new sessions/IP; TTS 30/IP and 20/session."],
          ["Caching", <>Session, turn and action responses are <C>cache-control: no-store</C>.</>],
          ["Errors", <><C>{`{ "error": { "code", "message", "retryable", "currentRevision"? } }`}</C>. See the table at the end.</>],
        ]}
      />
      <H3 id="curl">Try it with curl</H3>
      <CodeBlock code={CURL} title="shell" lang="sh" className="mt-4" maxHeight={false} />

      <Endpoint
        id="post-session"
        method="POST"
        path="/api/session"
        meta={[
          ["Purpose", "Create a new anonymous session, or resume the caller's existing one."],
          ["Auth", "Optional. With a valid token/cookie and reset: false, the existing session is resumed."],
          ["Sets", "unform_session cookie (HttpOnly, SameSite=Lax, 7 days)."],
        ]}
      >
        <FieldTable
          caption="POST /api/session body"
          fields={[
            { name: "reset", type: "boolean", desc: "Default false. true deletes the current session and starts a fresh one." },
            { name: "locale", type: '"auto" | "en-IN" | "hi-IN"', desc: 'Default "auto" (starts in hi-IN, then follows the user).' },
          ]}
        />
        <P>Returns a session snapshot:</P>
        <FieldTable caption="Session snapshot" fields={SNAPSHOT_FIELDS} />
      </Endpoint>

      <Endpoint id="get-session" method="GET" path="/api/session" meta={[["Purpose", "Read the current snapshot (survives refresh)."], ["Auth", "Required. 401 unauthorized without a session."]]}>
        <P>Response: the session snapshot above. Try it: this sends your browser&apos;s cookie, so you get your session or a real 401.</P>
        <LiveGet path="/api/session" note="Live request from this page." />
      </Endpoint>

      <Endpoint id="delete-session" method="DELETE" path="/api/session" meta={[["Purpose", "Delete the session, its turns and simulated orders; clears the cookie."], ["Auth", "Token or cookie (same-origin)."]]}>
        <P>
          Response: <C>{`{ "deleted": true }`}</C>, or <C>false</C> if there was no session.
        </P>
      </Endpoint>

      <Endpoint
        id="post-turn"
        method="POST"
        path="/api/turn"
        meta={[
          ["Purpose", "Submit one utterance (dictated or typed)."],
          ["Auth", "Required; token must own sessionId."],
          ["Timeout", "30 s server maximum; the SDK client times out at 20 s by default."],
        ]}
      >
        <FieldTable
          caption="POST /api/turn body"
          fields={[
            { name: "sessionId", type: "string (8–80)", required: true, desc: "From the session snapshot." },
            { name: "turnId", type: "string (8–80)", required: true, desc: "Client-generated, unique per turn. Reuse it only to retry the same turn." },
            { name: "expectedRevision", type: "integer ≥ 0", required: true, desc: "The revision you last saw." },
            { name: "transcript", type: "string (≤ 600)", required: true, desc: "What the user said or typed. Empty asks for clarification." },
            { name: "locale", type: '"auto" | "en-IN" | "hi-IN"', desc: 'Default "auto": the reply follows the detected language.' },
          ]}
        />
        <P>Response fields (shared with POST /api/action):</P>
        <FieldTable caption="Turn response" fields={TURN_RESPONSE_FIELDS} />
        <H3 id="turn-example">Recorded example</H3>
        <P>
          The request is reconstructed from the recorded response&apos;s <C>sessionId</C>, <C>turnId</C> and <C>revision</C>. The response is exactly as
          recorded.
        </P>
        <CodeBlock code={json(turnRequest)} title="request" lang="json" className="mt-4" maxHeight={false} />
        <CodeBlock code={json(r)} title={`200 response · ${t.journey} turn 1`} lang="json" className="mt-3" />
        <Source>{RECORDED_FILE}</Source>
      </Endpoint>

      <Endpoint
        id="post-action"
        method="POST"
        path="/api/action"
        meta={[
          ["Purpose", "Invoke a registered, UI-exposed action from a component's action descriptor."],
          ["Auth", "Required; token must own sessionId."],
          ["Denied", "Unknown names (400 unknown_action), engine-only actions (403 action_denied), invalid input (400 bad_request)."],
        ]}
      >
        <FieldTable
          caption="POST /api/action body"
          fields={[
            { name: "sessionId", type: "string (8–80)", required: true, desc: "From the session snapshot." },
            { name: "turnId", type: "string (8–80)", required: true, desc: "Unique per invocation; same replay rules as turns." },
            { name: "expectedRevision", type: "integer ≥ 0", required: true, desc: "The revision you last saw." },
            { name: "action", type: "string (≤ 64)", required: true, desc: "descriptor.action" },
            { name: "input", type: "Record<string, primitive | primitive[]>", desc: "descriptor.input, validated against the action's Zod schema. Default {}." },
            { name: "locale", type: '"auto" | "en-IN" | "hi-IN"', desc: 'Default "auto".' },
          ]}
        />
        <P>
          Response: the turn response shape, with <C>{`inference: { source: "ui_action", intentType: <action> }`}</C>. The request below uses a real descriptor
          (<C>+1</C> quantity) from the recorded order summary; the recordings contain no action responses, so send one from the live console to see it.
        </P>
        <CodeBlock code={json(actionRequest)} title={`request · descriptor from ${select.journey} turn 9`} lang="json" className="mt-4" maxHeight={false} />
      </Endpoint>

      <Endpoint id="get-capabilities" method="GET" path="/api/capabilities" meta={[["Purpose", "Mode, providers, protocol version, component types, registered actions (no handlers) and endpoints."], ["Auth", "None."]]}>
        <LiveGet path="/api/capabilities" />
      </Endpoint>

      <Endpoint id="get-health" method="GET" path="/api/health" meta={[["Purpose", "Liveness and configuration status; never includes secret values."], ["Auth", "None."], ["Status", "200 ok, or 503 when storage is degraded."]]}>
        <LiveGet path="/api/health" />
      </Endpoint>

      <Endpoint id="get-products" method="GET" path="/api/products" meta={[["Purpose", "Synthetic demo catalog for the conventional storefront."], ["Auth", "None."]]}>
        <LiveGet path="/api/products" note="Fictional models; not live retailer prices." />
      </Endpoint>

      <Endpoint
        id="post-tts"
        method="POST"
        path="/api/tts"
        meta={[
          ["Purpose", "Sarvam Bulbul text-to-speech for a reply."],
          ["Auth", "Required (session)."],
          ["Returns", "audio/mpeg, or 503 provider_unavailable when Sarvam is not configured."],
        ]}
      >
        <FieldTable
          caption="POST /api/tts body"
          fields={[
            { name: "text", type: "string (1–500)", required: true, desc: "Usually the turn's speechText." },
            { name: "locale", type: '"hi-IN" | "en-IN"', required: true, desc: "Voice language." },
          ]}
        />
      </Endpoint>

      <H2 id="errors" className="border-t border-line pt-10">
        Error codes
      </H2>
      <P>
        The SDK raises these as <C>UnformApiError</C> with <C>code</C>, <C>status</C>, <C>retryable</C> and <C>currentRevision</C>. It adds two client-side
        codes: <C>network</C> (no response; retried once with the same turnId) and <C>invalid_response</C> (a response failed schema validation).
      </P>
      <DataTable
        caption="API error codes"
        head={["code", "HTTP", "When", "retryable"]}
        rows={ERRORS.map(([c, s, w, rt]) => [<C key="c">{c}</C>, <span key="s" className="font-mono">{s}</span>, w, rt])}
      />
      <Callout tone="note">Error bodies never include tokens, keys or stack traces.</Callout>
    </>
  );
}
