import type { Metadata } from "next";
import { CodeBlock } from "@/src/components/developer/code-block";
import { A, C, Callout, DataTable, DocHeader, P, Step } from "@/src/components/developer/prose";
import { FIRST_REACT, FIRST_TURN, INSTALL, PACK, PACKAGE_JSON, RUN_DOCKER, RUN_NPM } from "@/src/components/developer/samples";

export const metadata: Metadata = { title: "Quickstart — Unform developer docs" };

export default function QuickstartPage() {
  return (
    <>
      <DocHeader
        eyebrow="Get started"
        title="Quickstart"
        lead="Run the engine without any API keys, build the SDK tarballs, and send your first turn. About five minutes on a machine with Docker or Node 22."
      />
      <div>
        <Step n={1} id="run" title="Run the engine">
          <P>
            Docker Compose starts <strong className="font-semibold text-ink">Local demo</strong> mode with no <C>.env</C>: a deterministic rule parser for
            Hindi, English and Hinglish, a JSON file store in the <C>unform-data</C> volume, and text-only replies.
          </P>
          <CodeBlock code={RUN_DOCKER} title="Docker (keyless)" lang="sh" className="mt-4" maxHeight={false} />
          <P>Or run it with npm. Without keys this is also Local demo mode, storing data in <C>./.data</C>.</P>
          <CodeBlock code={RUN_NPM} title="npm" lang="sh" className="mt-4" maxHeight={false} />
          <DataTable
            caption="Modes"
            className="mt-5"
            head={["", "Local demo (keyless)", "Connected"]}
            rows={[
              ["Intent", "Rule parser", "Gemini, validated, one repair attempt, labelled rules fallback"],
              ["Storage", "JSON file or memory", "Supabase Postgres"],
              ["Replies", "Text", "Text, plus optional Sarvam Bulbul speech"],
            ]}
          />
          <P>
            Port 3000 busy? <C>UNFORM_PORT=3300 docker compose up</C>. Check <C>GET /api/health</C> for the active mode and providers.
          </P>
        </Step>

        <Step n={2} id="pack" title="Build the SDK tarballs">
          <P>The SDK is two ESM packages at version 0.1.0. Build and pack them from the Unform repository root:</P>
          <CodeBlock code={PACK} title="shell" lang="sh" className="mt-4" maxHeight={false} />
          <Callout tone="warn" title="Not published to npm">
            The <C>@unform-ai</C> scope is not verified as ours on the public registry. Whatever <C>npm install @unform-ai/core</C> would fetch from there is
            not this code.
          </Callout>
        </Step>

        <Step n={3} id="install" title="Install in your project">
          <CodeBlock code={INSTALL} title="shell" lang="sh" className="mt-4" maxHeight={false} />
          <P>
            <C>@unform-ai/react</C> depends on <C>@unform-ai/core@0.1.0</C>. The override below makes npm use your tarball for that dependency instead of
            looking it up on the registry. <C>examples/sdk-consumer</C> is a working project set up this way.
          </P>
          <CodeBlock code={PACKAGE_JSON} title="package.json" lang="json" className="mt-4" maxHeight={false} />
        </Step>

        <Step n={4} id="first-turn" title="Send a first turn">
          <P>
            Save as <C>first-turn.mjs</C> and run <C>node first-turn.mjs</C>. Comments show what the Local demo engine returns for this sentence.
          </P>
          <CodeBlock code={FIRST_TURN} title="first-turn.mjs" lang="ts" className="mt-4" maxHeight={false} />
          <P>
            <C>createSession()</C> stores the signed token; every later request sends <C>Authorization: Bearer &lt;sessionToken&gt;</C>.{" "}
            <C>sendTurn()</C> sends the tracked <C>expectedRevision</C> and a fresh <C>turnId</C>.
          </P>
        </Step>

        <Step n={5} id="render" title="Render it in React">
          <P>
            <C>UnformSurface</C> renders the current components with the default renderers. Both are client components, so in the App Router put them in a{" "}
            <C>&quot;use client&quot;</C> file.
          </P>
          <CodeBlock code={FIRST_REACT} title="app/shop/shop.tsx" lang="tsx" className="mt-4" maxHeight={false} />
          <P>
            Next: the <A href="/developer/concepts">core concepts</A>, or try turns in the <A href="/developer/console">live console</A>.
          </P>
        </Step>
      </div>
    </>
  );
}
