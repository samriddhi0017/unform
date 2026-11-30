import type { Metadata } from "next";
import { C, DataTable, DocHeader, H2, P, UL } from "@/src/components/developer/prose";

export const metadata: Metadata = { title: "Safety model — Unform developer docs" };

export default function SafetyPage() {
  return (
    <>
      <DocHeader
        eyebrow="Concepts"
        title="Safety model"
        lead="The language model proposes; the server decides. Every step between a sentence and a state change has a deterministic check that does not depend on the model behaving."
      />

      <H2 id="model">What the model can do</H2>
      <UL>
        <li>Gemini returns a JSON intent. It is validated against a Zod schema; one repair attempt is allowed; otherwise the rule parser result is used and the response says so (<C>inference.fallbackReason</C>).</li>
        <li>The model never calls actions, never writes state and never produces UI. Model code is never executed.</li>
        <li>Answers written by the model appear only in <C>explanation</C> components with <C>source: &quot;model&quot;</C>, grounded in catalog context.</li>
      </UL>

      <H2 id="guards">Guards, in request order</H2>
      <DataTable
        caption="Server-side guards"
        head={["Guard", "Where", "Effect"]}
        rows={[
          ["Rate limits", "Every route", "Per IP and per session, per minute. 429 rate_limited."],
          ["Body cap", "readJson", "8 KB max; transcript ≤ 600 chars. 413 payload_too_large."],
          ["Schema validation", "Turn / action routes", "TurnRequestSchema / ActionRequestSchema. 400 bad_request."],
          ["Signed session", "authenticate", "HMAC token from bearer header or HttpOnly cookie. Bare ids are not authorization."],
          ["Ownership", "ownedSession", "Token must own the body sessionId (403), session must exist (404)."],
          ["Same origin", "assertSameOrigin", "Cookie-authenticated writes from another origin are rejected (403)."],
          ["Replay", "executeTurn", "Duplicate turnId returns the stored response; nothing runs twice."],
          ["Revision", "executeTurn + commit", "Stale expectedRevision → 409; commit re-checks atomically."],
          ["Registry", "dispatch", "Unknown names denied; input parsed by Zod; UI origin limited to exposedToUi."],
          ["Confirmation", "confirm_order", "Needs the exact current confirmationId; re-checks stock and price; idempotent by id."],
          ["Grounding", "compose", "Component props come from action results and the catalog, not from model text."],
        ]}
      />

      <H2 id="client">On the client</H2>
      <UL>
        <li>Components are data. Renderers use React text escaping; the SDK and this site never use <C>dangerouslySetInnerHTML</C>.</li>
        <li>Unknown or invalid components render as a readable text fallback, never as raw HTML.</li>
        <li>A button sends its descriptor back to the server, which validates it again. Clients cannot invent actions that the server will run.</li>
      </UL>

      <H2 id="secrets">Secrets and data</H2>
      <UL>
        <li>API keys stay on the server. Health and capability endpoints report which providers are configured, never their values.</li>
        <li>Session tokens are excluded from action traces; the live console redacts them before display.</li>
        <li>No personal information is requested. The catalog is synthetic, prices are not live, and every order is simulated with no payment or delivery.</li>
      </UL>

      <H2 id="honesty">Honest labelling</H2>
      <P>
        Responses carry <C>mode</C> (<C>connected</C> or <C>local</C>) and <C>inference.source</C>, and the UI shows a mode badge. If Gemini is configured but
        fails, the turn still completes with the rule parser and the fallback is visible in the response rather than hidden.
      </P>
    </>
  );
}
