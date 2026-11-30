import type { Metadata } from "next";
import { C, DataTable, DocHeader, H2, UL } from "@/src/components/developer/prose";

export const metadata: Metadata = { title: "Limitations & roadmap — Unform developer docs" };

export default function RoadmapPage() {
  return (
    <>
      <DocHeader eyebrow="Project" title="Limitations & roadmap" lead="What exists today, what does not, and what is planned. Nothing on the roadmap is implemented unless it says so." />

      <H2 id="limitations">Current limitations</H2>
      <UL>
        <li>
          The SDK packages are version 0.1.0 and <strong className="font-semibold text-ink">not published to npm</strong>. Install them from tarballs built with{" "}
          <C>npm run packages:pack</C> or use the workspace.
        </li>
        <li>One domain: a synthetic phone catalog with fictional models. Prices are not live and every order is simulated.</li>
        <li>Two reply languages (<C>en-IN</C>, <C>hi-IN</C>), with Hinglish input. Local demo mode uses a rule parser, which covers the documented phrasings but not open-ended language.</li>
        <li>Speech input comes from Wispr Flow (or any dictation) into a normal text field; there is no in-browser speech recognition. Spoken replies need a Sarvam key.</li>
        <li>No CORS headers: browser clients must be same-origin with the engine, or call it from a server.</li>
        <li>Rate limits are in-memory per server instance, not shared across serverless instances.</li>
        <li>
          <C>product_card</C> and <C>error</C> components are defined and renderable but not emitted by the current composer.
        </li>
        <li>Storage without Supabase is a local JSON file, or memory (labelled ephemeral) on Vercel.</li>
      </UL>

      <H2 id="roadmap">Roadmap</H2>
      <DataTable
        caption="Planned work"
        head={["Item", "Status"]}
        rows={[
          ["Publish @unform-ai/core and @unform-ai/react after scope verification", "Planned"],
          ["OpenAPI document generated from the Zod schemas", "Planned"],
          ["MCP tool server exposing the action registry", "Planned"],
          ["Native mobile renderers (same protocol)", "Planned"],
          ["Pluggable domains beyond the demo catalog", "Planned"],
          ["Shared rate-limit store for multi-instance deployments", "Planned"],
        ]}
      />
    </>
  );
}
