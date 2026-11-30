import type { Metadata } from "next";
import { CodeBlock } from "@/src/components/developer/code-block";
import { A, C, Callout, DataTable, DocHeader, H2, P, UL } from "@/src/components/developer/prose";
import { SERVER_DISPATCH, SERVER_LIST, SERVER_REGISTER, SET_PRESENTATION_SOURCE } from "@/src/components/developer/samples";

export const metadata: Metadata = { title: "Server actions — Unform developer docs" };

export default function ServerGuidePage() {
  return (
    <>
      <DocHeader
        eyebrow="Guides"
        title="Server actions"
        lead={
          <>
            The registry in <C>@unform-ai/core</C> is the only way anything happens. You register typed actions with a Zod schema; the engine and your routes
            dispatch them by name, and everything else is denied.
          </>
        }
      />

      <H2 id="register">Register an action</H2>
      <P>
        <C>createActionRegistry&lt;Ctx, Result&gt;()</C> is framework-independent. <C>Ctx</C> is whatever your handlers need (session state, repositories);{" "}
        <C>Result</C> is what every handler returns. <C>register()</C> throws on an invalid or duplicate name.
      </P>
      <CodeBlock code={SERVER_REGISTER} title="actions.ts" lang="ts" className="mt-5" maxHeight={false} />
      <DataTable
        caption="ActionDefinition fields"
        head={["Field", "Notes"]}
        rows={[
          [<C key="n">name</C>, "Lowercase snake_case, 2–64 chars, unique."],
          [<C key="i">input</C>, "Any Zod schema. Parsed with safeParse before the handler; defaults apply. Exposed as JSON Schema by list()."],
          [<C key="p">permission</C>, <><C>read</C> · <C>session_write</C> · <C>order_commit</C>. Declarative; use it in your own authorization.</>],
          [<C key="r">requiresConfirmation</C>, "Your handler (or route) must check the exact pending confirmation id and revision."],
          [<C key="e">exposedToUi</C>, <>Enforced by <C>dispatch</C>: <C>origin: &quot;ui&quot;</C> calls to a non-exposed action get <C>action_denied</C>.</>],
          [<C key="h">handler</C>, "(ctx, input) => Result | Promise<Result>. input is the parsed, typed value."],
        ]}
      />

      <H2 id="real-example">A real registration</H2>
      <P>
        This is how Unform registers <C>set_presentation</C>, the action behind layout and density changes. It is exposed to UI, so a renderer can offer its
        own layout switch.
      </P>
      <CodeBlock code={SET_PRESENTATION_SOURCE} title="src/services/commerce/actions.ts" lang="ts" className="mt-5" maxHeight={false} />

      <H2 id="dispatch">Dispatch from a route</H2>
      <P>
        Pass <C>{`{ origin: "ui" }`}</C> for anything that came from a client, and <C>{`{ origin: "engine" }`}</C> (the default) for calls your server planned
        itself.
      </P>
      <CodeBlock code={SERVER_DISPATCH} title="app/api/action/route.ts" lang="ts" className="mt-5" maxHeight={false} />
      <UL>
        <li>
          <C>unknown_action</C>: no action with that name. Nothing runs.
        </li>
        <li>
          <C>action_denied</C>: <C>origin: &quot;ui&quot;</C> and <C>exposedToUi: false</C>.
        </li>
        <li>
          <C>invalid_input</C>: Zod rejected the input. The message lists <C>path: message</C> for each issue.
        </li>
      </UL>

      <H2 id="ownership">Ownership checks</H2>
      <Callout tone="warn" title="The registry does not authenticate">
        Check that the caller&apos;s signed token owns the session before calling <C>dispatch</C>, and for <C>requiresConfirmation</C> actions that the
        confirmation id matches the pending one.
      </Callout>
      <P>
        Unform&apos;s own routes do this in <C>src/server/service.ts</C>: verify the HMAC-signed token from the bearer header or cookie, require it to match the
        body&apos;s <C>sessionId</C> (else 403), enforce same-origin for cookie writes, apply per-session rate limits, then run the turn with an{" "}
        <C>expectedRevision</C> check and an atomic commit.
      </P>

      <H2 id="list">Publish capabilities</H2>
      <P>
        <C>registry.list()</C> returns public metadata only. Unform serves it at <C>GET /api/capabilities</C>; the <A href="/developer/actions">Actions</A> page
        renders that response.
      </P>
      <CodeBlock code={SERVER_LIST} title="app/api/capabilities/route.ts" lang="ts" className="mt-5" maxHeight={false} />
    </>
  );
}
