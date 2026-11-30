import type { Metadata } from "next";
import { CodeBlock } from "@/src/components/developer/code-block";
import { Pipeline } from "@/src/components/developer/pipeline";
import { C, Callout, CardLink, DataTable, DocHeader, H2, P, Source } from "@/src/components/developer/prose";
import { RECORDED_FILE, recordedTurn } from "@/src/components/developer/recorded";
import { FIRST_TURN } from "@/src/components/developer/samples";
import { DOC_PAGES } from "@/src/components/developer/nav";

export const metadata: Metadata = { title: "Developer docs — Unform" };

export default function OverviewPage() {
  const t = recordedTurn("hinglish-journey", 0);
  const trace = t.response.actionTrace[0] as { action: string; input: unknown };
  const grid = t.response.ui[0] as { type: string; props: { products: unknown[]; presentation: unknown } };
  const stages = [
    { step: "Utterance", title: "Speech or text", value: `“${t.transcript}”`, caption: "Dictated with Wispr Flow or typed. Hindi, English or Hinglish." },
    { step: "Intent", title: "Validated intent", value: `${String(t.response.inference.intentType)} · via ${String(t.response.inference.source)}`, caption: "Gemini or the rule parser produces a typed intent. Zod validates it." },
    { step: "Actions", title: "Typed action calls", value: `${trace.action}(${JSON.stringify(trace.input)})`, caption: "Only registered actions run, with schema-checked input." },
    { step: "Components", title: "Schema v1 UI", value: `${grid.type} · ${grid.props.products.length} products · ${JSON.stringify(grid.props.presentation)}`, caption: "Composed from state, grounded in action results." },
    { step: "Commit", title: "Atomic revision", value: `revision ${t.response.revision} · turn ${String(t.response.turnId)}`, caption: "State, turn and any order are written together, or not at all." },
  ];

  return (
    <>
      <DocHeader
        eyebrow="Developer docs"
        title="Interfaces that reshape themselves around what people say"
        lead={
          <>
            Unform turns a spoken or typed request into a validated intent, runs typed server actions, and returns interface components as versioned JSON. Your
            app renders them with its own components. The same request always goes through the same checks, whatever renders the result.
          </>
        }
      />

      <H2 id="how-it-works">How a turn becomes an interface</H2>
      <P>
        Every value below comes from one real recorded response in <C>{RECORDED_FILE}</C>, produced by the engine in Local demo mode.
      </P>
      <Pipeline stages={stages} />
      <Source>{`${t.journey} · turn 1 · inference ${JSON.stringify(t.response.inference)}`}</Source>

      <H2 id="why">Why it is built this way</H2>
      <DataTable
        caption="Design properties"
        head={["Property", "What it means for you"]}
        rows={[
          ["The model never acts", "Gemini (or the rule parser) only proposes an intent. The server maps it to registered actions, validates every input, and denies unknown actions."],
          ["The UI is data", "Components are a Zod-validated discriminated union. Clients render them; nothing executes on the client and no HTML is sent."],
          ["Same state for voice and taps", "A button on a component calls POST /api/action, which goes through the same turn pipeline and revision checks as speech."],
          ["The request shapes the layout", "Phrases like “sirf best wala” or “papa ke liye” set presentation hints (spotlight, simple density), so the same results render differently."],
          ["Honest by default", "Responses say whether Gemini or rules produced the intent, and why a fallback happened. Orders are simulated and labelled as such."],
        ]}
      />

      <H2 id="one-engine">One engine, many renderers</H2>
      <P>
        The engine is a set of JSON HTTP endpoints. Today there are three consumers in this repository: the <C>/experience</C> voice surface, the{" "}
        <C>/store</C> storefront with an embedded <C>UnformSurface</C>, and this page&apos;s live console. All of them share one session through the same
        signed cookie.
      </P>
      <DataTable
        caption="Supported and planned renderers"
        head={["Renderer", "Status"]}
        rows={[
          ["React (web) via @unform-ai/react", "Available. Default semantic-HTML renderers plus custom mapping."],
          ["Any HTTP client via @unform-ai/core", "Available. Browser and Node 18+, Zod-validated responses."],
          ["Native mobile, voice-only devices, MCP tool server", "Roadmap only. Not built, not claimed."],
        ]}
      />

      <H2 id="ten-lines">A first turn in ten lines</H2>
      <P>
        With the engine running locally (see Quickstart), this is a complete Node ESM script. The client stores the signed session token and sends it as a
        bearer token.
      </P>
      <CodeBlock code={FIRST_TURN} title="first-turn.mjs" lang="ts" className="mt-5" maxHeight={false} />
      <Callout tone="warn" title="Install from local tarballs">
        <C>@unform-ai/core</C> and <C>@unform-ai/react</C> are not published to npm. Build them with <C>npm run packages:pack</C> and install the
        tarballs. Do not install those names from the public registry.
      </Callout>

      <H2 id="explore">Explore the docs</H2>
      <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {DOC_PAGES.slice(1).map((p) => (
          <CardLink key={p.href} href={p.href} title={p.title}>
            {p.blurb}
          </CardLink>
        ))}
      </div>
    </>
  );
}
