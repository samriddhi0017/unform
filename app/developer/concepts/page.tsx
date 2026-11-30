import type { Metadata } from "next";
import { CodeBlock } from "@/src/components/developer/code-block";
import { json } from "@/src/components/developer/json";
import { A, C, Callout, DataTable, DocHeader, H2, H3, P, Source, UL } from "@/src/components/developer/prose";
import { RECORDED_FILE, recordedTurn, type Json } from "@/src/components/developer/recorded";

export const metadata: Metadata = { title: "Core concepts — Unform developer docs" };

function presOf(ui: Json[]): string {
  const c = ui.find((x) => x.type === "product_grid" || x.type === "comparison_table") as { type: string; props: { presentation: { layout: string; density: string } } } | undefined;
  return c ? `${c.type === "product_grid" ? "results" : "comparison"}: ${c.props.presentation.layout} · ${c.props.presentation.density}` : "—";
}

export default function ConceptsPage() {
  const journey = Array.from({ length: 11 }, (_, i) => recordedTurn("hinglish-journey", i));
  const changesTurn = journey[1];
  const changes = (changesTurn.response.ui[0] as { props: { changes: unknown } }).props.changes;
  const tableTurn = recordedTurn("english", 1);
  const parents = recordedTurn("for-parents", 0);
  const select = journey[8];
  const qty = journey[9];
  const confirm = journey[10];
  const receipt = confirm.response.ui[0] as { props: { reference: string; orderId: string; status: string } };

  return (
    <>
      <DocHeader
        eyebrow="Concepts"
        title="Core concepts"
        lead="The few ideas the whole engine rests on: who owns a session, how a turn runs, how concurrent edits are caught, and how a request decides what the interface looks like."
      />

      <H2 id="sessions">Sessions and signed tokens</H2>
      <P>
        <C>POST /api/session</C> creates an anonymous session with an opaque random <C>sessionId</C> and returns a signed <C>sessionToken</C> (HMAC over the
        id, valid 7 days). The token is the credential. A bare <C>sessionId</C> in a request body is only checked against the token, never trusted on its own.
      </P>
      <UL>
        <li>
          Browsers on the same origin get the token as the <C>unform_session</C> cookie: <C>HttpOnly</C>, <C>SameSite=Lax</C>, <C>Secure</C> over HTTPS.
          Cookie-authenticated writes must pass a same-origin check.
        </li>
        <li>
          Other clients send <C>Authorization: Bearer &lt;sessionToken&gt;</C>. <C>createUnformClient</C> does this automatically after{" "}
          <C>createSession()</C>.
        </li>
        <li>
          No personal data is requested. <C>DELETE /api/session</C> removes the session, its turns and simulated orders.
        </li>
      </UL>

      <H2 id="turns">Turns</H2>
      <P>
        A turn is one utterance (<C>POST /api/turn</C>) or one component event (<C>POST /api/action</C>). Both run the same pipeline in{" "}
        <C>src/engine/orchestrator.ts</C>:
      </P>
      <ol className="mt-5 max-w-[46rem] space-y-2.5">
        {[
          ["Replay check", "If this (sessionId, turnId) was already committed, return the stored response with replayed: true."],
          ["Revision check", "expectedRevision must equal the session's revision, otherwise 409 revision_conflict."],
          ["Intent", "Gemini (connected) or the rule parser returns a typed intent, validated with Zod; one repair attempt; on failure the rules result is used and labelled."],
          ["Plan", "The intent becomes a list of action calls. References like “pehla wala” resolve against the list on screen."],
          ["Dispatch", "registry.dispatch runs each call: unknown names denied, input validated, UI-origin calls limited to exposedToUi actions."],
          ["Compose", "Schema v1 components are built from the new state and the action results."],
          ["Commit", "State, the turn response and any simulated order are written atomically with revision + 1."],
        ].map(([t, d], i) => (
          <li key={t} className="flex gap-3 text-[15px] leading-[1.65] text-ink-2">
            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-line-strong bg-paper font-mono text-[11px] font-semibold text-ink">{i + 1}</span>
            <span>
              <strong className="font-semibold text-ink">{t}.</strong> {d}
            </span>
          </li>
        ))}
      </ol>

      <H2 id="revisions">Revisions and optimistic concurrency</H2>
      <P>
        Every committed turn increments the session <C>revision</C> by one. Clients send the revision they last saw as <C>expectedRevision</C>. If another tab or
        request changed the session first, the server answers <C>409</C> with <C>{`{ code: "revision_conflict", currentRevision, retryable: true }`}</C> and
        writes nothing. <C>UnformProvider</C> reloads the session on a conflict and exposes the error, so nothing is silently overwritten.
      </P>

      <H2 id="idempotency">Idempotent turnId replay</H2>
      <P>
        Each request carries a client-generated <C>turnId</C> (8–80 chars). The storage layer keeps one response per <C>(sessionId, turnId)</C>. Sending the
        same turn again, for example after a network timeout, returns the stored response with <C>replayed: true</C> instead of running it twice. The SDK
        client retries once on network failure with the same <C>turnId</C>. This is what makes confirming an order safe to retry.
      </P>

      <H2 id="intents">Intents and their source</H2>
      <P>
        The intent is a discriminated union: <C>search</C>, <C>update_filters</C>, <C>compare</C>, <C>explain</C>, <C>select</C>, <C>update_quantity</C>,{" "}
        <C>set_presentation</C>, <C>prepare_checkout</C>, <C>confirm</C>, <C>cancel</C>, <C>clarify</C>. Every response reports who produced it in{" "}
        <C>inference</C>:
      </P>
      <DataTable
        caption="inference.source values"
        head={["source", "When"]}
        rows={[
          [<C key="r">rules</C>, "Local demo mode, or Gemini failed. A fallback sets fallbackReason, so the client can show that live inference did not succeed."],
          [<C key="g">gemini</C>, "Connected mode. Includes model and repaired (true if the one repair attempt was needed)."],
          [<C key="u">ui_action</C>, "POST /api/action. No model involved; intentType is the action name."],
        ]}
      />
      <CodeBlock code={json(journey[0].response.inference)} title={`inference · ${journey[0].journey} turn 1 (Local demo)`} lang="json" className="mt-4" maxHeight={false} />
      <P>
        Hard filters (budget, excluded brands, stock) are applied deterministically. Soft preferences such as battery or camera are an explicit ranking with a
        stable tie-break by product id.
      </P>

      <H2 id="registry">Action registry</H2>
      <P>
        Actions are registered on the server with a name, description, Zod input schema, permission, two flags and a handler. Nothing else can run. See the{" "}
        <A href="/developer/actions">live list</A> and the <A href="/developer/server">server guide</A>.
      </P>
      <DataTable
        caption="Action metadata"
        head={["Field", "Meaning"]}
        rows={[
          [<C key="p">permission</C>, <>Declared scope: <C>read</C> (no state change), <C>session_write</C> (changes session state), <C>order_commit</C> (creates a simulated order).</>],
          [<C key="e">exposedToUi</C>, <>If false, <C>dispatch(…, {"{ origin: \"ui\" }"})</C> and <C>POST /api/action</C> answer <C>action_denied</C>. Only the engine may call it (for example <C>explain_topic</C>).</>],
          [<C key="c">requiresConfirmation</C>, <>The action only runs against the exact pending <C>confirmationId</C> (for example <C>confirm_order</C>).</>],
        ]}
      />

      <H2 id="protocol">Component protocol v1</H2>
      <P>
        <C>ui</C> is an array of components, a Zod discriminated union on <C>type</C>: <C>product_grid</C>, <C>product_card</C>, <C>comparison_table</C>,{" "}
        <C>explanation</C>, <C>clarification</C>, <C>order_summary</C>, <C>receipt</C>, <C>error</C>. Each has a stable <C>id</C>, validated <C>props</C> and
        an <C>actions</C> array of descriptors <C>{"{ id, action, label, input, style, requiresConfirmation }"}</C>. A descriptor is a request the client may
        send back; the server validates it again. Unknown or invalid components render as a readable fallback, never as HTML. It is inspired by A2UI-style
        declarative payloads but is not an A2UI implementation. Browse them in the <A href="/developer/components">component gallery</A>.
      </P>

      <H2 id="presentation">Presentation hints</H2>
      <P>
        <C>product_grid</C> and <C>comparison_table</C> carry a <C>presentation</C> object that tells a renderer how to lay the data out. The data does not
        change; only the shape of the interface does.
      </P>
      <DataTable
        caption="Presentation fields"
        head={["Field", "Values", "Meaning"]}
        rows={[
          [<C key="l">layout</C>, <><C>spotlight</C> · <C>grid</C> · <C>list</C> (results); <C>bars</C> · <C>table</C> (comparison)</>, "One hero pick with runners-up, cards, or dense rows. Bars use props.scores (0..1 per row and product)."],
          [<C key="d">density</C>, <><C>comfortable</C> · <C>simple</C></>, "simple: larger type, fewer specs, plain-language labels for low digital literacy or older users."],
          [<C key="e">emphasis</C>, <>up to 6 of <C>battery camera performance display storage price</C></>, "Spec dimensions to highlight, most important first. Taken from the user's stated priorities."],
        ]}
      />
      <H3 id="how-chosen">How the intent chooses them</H3>
      <P>
        The parser detects presentation phrases independently of the main intent. A pure presentation request (“list mein dikhao”) becomes a{" "}
        <C>set_presentation</C> intent. A phrase inside another request (“compare the first two in a table”) prepends a <C>set_presentation</C> call with{" "}
        <C>announce: false</C> to the plan. The choice persists in session state until changed.
      </P>
      <DataTable
        caption="Recorded presentation journey"
        minWidth="min-w-[640px]"
        head={["Said", "Intent", "Actions run", "Result"]}
        rows={[...journey.slice(0, 7), tableTurn, parents].map((t) => [
          <span key="s" className="font-normal">“{t.transcript}”</span>,
          <C key="i">{String(t.response.inference.intentType)}</C>,
          <span key="a" className="font-mono text-[12px]">{t.response.actionTrace.map((x) => String(x.action)).join(" → ")}</span>,
          <span key="r" className="font-mono text-[12px]">{presOf(t.response.ui)}</span>,
        ])}
      />
      <Source>{`${RECORDED_FILE} · hinglish-journey turns 1–7, english turn 2, for-parents turn 1`}</Source>
      <P>
        The <C>set_presentation</C> action is exposed to UI, so a renderer can also offer its own layout switch. Renderers that ignore the hints still work; the
        hints are advisory.
      </P>

      <H2 id="changes">Change diffs</H2>
      <P>
        When a turn edits an existing result list, <C>product_grid.props.changes</C> lists what changed (up to 8 entries of{" "}
        <C>{`{ kind: "added" | "removed" | "changed", label }`}</C>) so the interface can show the delta instead of silently swapping results. It is empty on a
        fresh search.
      </P>
      <CodeBlock code={json(changes)} title={`changes · “${changesTurn.transcript}”`} lang="json" className="mt-4" maxHeight={false} />

      <H2 id="orders">Simulated orders and confirmation ids</H2>
      <P>
        Selecting a product creates a draft and a <C>pendingConfirmation</C> with a fresh <C>confirmationId</C> and the <C>draftRevision</C> it belongs to.
        Any change to the draft (for example the quantity) issues a new id, so a stale confirmation cannot place the wrong order. <C>confirm_order</C> needs the
        exact current id, is idempotent by that id, and writes the simulated order in the same atomic commit as the state. No payment or delivery happens.
      </P>
      <DataTable
        caption="Recorded order sequence"
        head={["Said", "pendingConfirmation", "revision"]}
        rows={[select, qty, confirm].map((t) => [
          <span key="s" className="font-normal">“{t.transcript}”</span>,
          <span key="p" className="font-mono text-[12px]">
            {t.response.pendingConfirmation ? json(t.response.pendingConfirmation).replace(/\s+/g, " ") : `null · receipt ${receipt.props.reference}`}
          </span>,
          <C key="r">{t.response.revision}</C>,
        ])}
      />
      <Callout title="Order reference">
        The reference shown to the user (<C>{receipt.props.reference}</C>) is derived from the confirmation id with SHA-256. The receipt has{" "}
        <C>status: &quot;{receipt.props.status}&quot;</C> and a note saying no payment was taken.
      </Callout>
    </>
  );
}
