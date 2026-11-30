import type { Metadata } from "next";
import { ComponentExample, type ExampleVariant } from "@/src/components/developer/component-example";
import { A, C, Callout, DocHeader, FieldTable, H2, H3, P, type Field } from "@/src/components/developer/prose";
import { RECORDED_FILE, recordedComponent } from "@/src/components/developer/recorded";

export const metadata: Metadata = { title: "Components — Unform developer docs" };

type JourneyName = "hinglish-journey" | "for-parents" | "english";

function variant(id: string, label: string, journey: JourneyName, index: number, type: string, hint?: string): ExampleVariant {
  const { turn, payload } = recordedComponent(journey, index, type);
  const pres = (payload.props as { presentation?: { layout: string; density: string } }).presentation;
  return {
    id,
    label,
    transcript: turn.transcript,
    source: `${journey} · turn ${index + 1} · rev ${turn.response.revision}${pres ? ` · ${pres.layout}/${pres.density}` : ""}`,
    hint,
    payload,
  };
}

const PRODUCT_VIEW = "ProductView";
const ACTIONS: Field = { name: "actions", type: "ActionDescriptor[]", desc: "Component-level actions: { id, action, label, input, style, requiresConfirmation }." };
const ID: Field = { name: "id", type: "string", required: true, desc: "Stable id (1–120 chars); keeps React keys and animations stable across turns." };

export default function ComponentsPage() {
  const grid = [
    variant("grid", "Grid", "hinglish-journey", 0, "product_grid", "Fresh search: cards, comfortable density, emphasis from the stated priorities (battery, camera)."),
    variant("changes", "With changes", "hinglish-journey", 1, "product_grid", "Editing the search fills props.changes with what moved, so the UI can show the delta."),
    variant("spotlight", "Spotlight", "hinglish-journey", 2, "product_grid", "“sirf best wala” sets layout: spotlight. Same products, one hero pick."),
    variant("simple", "Simple", "for-parents", 0, "product_grid", "“papa ke liye” sets density: simple: larger type, fewer specs, plain labels."),
    variant("list", "List", "hinglish-journey", 4, "product_grid", "“list mein dikhao” sets layout: list. Density stays simple from the previous turn."),
  ];
  const comparison = [
    variant("bars", "Bars", "hinglish-journey", 6, "comparison_table", "Default comparison layout: head-to-head bars from props.scores."),
    variant("table", "Table", "english", 1, "comparison_table", "“…in a table” prepends set_presentation { comparisonLayout: \"table\" } to the compare call."),
  ];
  const explanation = [variant("glossary", "Glossary answer", "hinglish-journey", 7, "explanation")];
  const order = [
    variant("draft", "Draft", "hinglish-journey", 8, "order_summary", "Select creates a draft and a pending confirmation id."),
    variant("qty", "Quantity 2", "hinglish-journey", 9, "order_summary", "Changing quantity issues a new confirmation id; the old one is now stale."),
  ];
  const receipt = [variant("receipt", "Receipt", "hinglish-journey", 10, "receipt")];

  return (
    <>
      <DocHeader
        eyebrow="Reference"
        title="Components"
        lead={
          <>
            The eight component types of protocol v1. Each example is a real payload from <C>{RECORDED_FILE}</C>, rendered by this app&apos;s own renderers
            through <C>UnformSurface</C>. Buttons are inert here; use the <A href="/developer/console">live console</A> to act on a real session.
          </>
        }
      />
      <Callout title="How these previews are rendered">
        <C>{"<UnformProvider autoStart={false}><UnformSurface ui={[payload]} components={unformComponents} fallback={SafeFallback} /></UnformProvider>"}</C>.
        No session is created and nothing is sent.
      </Callout>

      <H2 id="product_grid">product_grid</H2>
      <P>The ranked result list for a search. The engine fills it from the search action&apos;s result; position is the 1-based order the user sees, so “pehla wala” always means the first card shown.</P>
      <FieldTable
        caption="product_grid props"
        fields={[
          ID,
          { name: "props.title", type: "string", required: true, desc: "Heading in the reply language." },
          { name: "props.subtitle", type: "string", desc: "Context line, e.g. demo-data notice." },
          { name: "props.filters", type: "{ key, label }[]", desc: "Active filter chips (budget, exclusions, priorities)." },
          { name: "props.products", type: `${PRODUCT_VIEW}[]`, required: true, desc: "Brand, model, priceInr, battery, camera, RAM, storage, chipset, display, stock, performanceScore, accent, isDemo: true, position, reasons." },
          { name: "props.productActions", type: "Record<productId, ActionDescriptor[]>", desc: "Per-product actions (e.g. select_product)." },
          { name: "props.presentation", type: "{ layout, density, emphasis }", desc: <>layout <C>spotlight | grid | list</C>, density <C>comfortable | simple</C>, emphasis up to 6 spec keys.</> },
          { name: "props.changes", type: "{ kind, label }[]", desc: "≤ 8 changes caused by the latest turn; empty on a fresh search." },
          ACTIONS,
        ]}
      />
      <H3 id="product_grid-examples">Recorded variants</H3>
      <ComponentExample label="product_grid" variants={grid} />

      <H2 id="comparison_table">comparison_table</H2>
      <P>Side-by-side comparison of 2–4 products. Rows carry display strings and the index of the best column; scores carry normalised 0..1 values for bar layouts.</P>
      <FieldTable
        caption="comparison_table props"
        fields={[
          ID,
          { name: "props.title", type: "string", required: true, desc: "Heading." },
          { name: "props.products", type: `${PRODUCT_VIEW}[2..4]`, required: true, desc: "Products in column order." },
          { name: "props.rows", type: "{ key, label, values[], bestIndex }[]", required: true, desc: "bestIndex is null when “best” is not meaningful." },
          { name: "props.scores", type: "Record<rowKey, number[]>", desc: "0..1 per product, for bars." },
          { name: "props.presentation", type: "{ layout, density, emphasis }", desc: <>layout <C>bars | table</C>.</> },
          { name: "props.note", type: "string", desc: "Caveat, e.g. MP is not camera quality." },
          { name: "props.productActions", type: "Record<productId, ActionDescriptor[]>", desc: "Per-column actions." },
          ACTIONS,
        ]}
      />
      <ComponentExample label="comparison_table" variants={comparison} />

      <H2 id="explanation">explanation</H2>
      <P>Answers a question without changing filters, comparison or draft. <C>source</C> says where the text came from.</P>
      <FieldTable
        caption="explanation props"
        fields={[
          ID,
          { name: "props.topic", type: "string", required: true, desc: "Topic key, e.g. processor." },
          { name: "props.title", type: "string", required: true, desc: "Heading." },
          { name: "props.body", type: "string (≤ 1200)", required: true, desc: "Plain text answer." },
          { name: "props.source", type: '"glossary" | "model" | "catalog"', required: true, desc: "Built-in glossary, Gemini (grounded in catalog context), or computed from the catalog." },
        ]}
      />
      <ComponentExample label="explanation" variants={explanation} />

      <H2 id="order_summary">order_summary</H2>
      <P>A simulated order draft awaiting confirmation. Its confirm descriptor carries the exact pending <C>confirmationId</C>.</P>
      <FieldTable
        caption="order_summary props"
        fields={[
          ID,
          { name: "props.confirmationId", type: "string", required: true, desc: "Must match pendingConfirmation for confirm_order to run." },
          { name: "props.product", type: PRODUCT_VIEW, required: true, desc: "The selected product." },
          { name: "props.quantity", type: "integer ≥ 1", required: true, desc: "1–5 via update_quantity." },
          { name: "props.unitPriceInr / totalInr", type: "integer", required: true, desc: "Rupees." },
          { name: "props.status", type: '"draft"', required: true, desc: "Always draft." },
          { name: "props.note", type: "string", required: true, desc: "Simulation notice." },
          ACTIONS,
        ]}
      />
      <ComponentExample label="order_summary" variants={order} />

      <H2 id="receipt">receipt</H2>
      <P>Shown after a simulated order is committed. <C>status</C> is always <C>simulated</C>.</P>
      <FieldTable
        caption="receipt props"
        fields={[
          ID,
          { name: "props.orderId", type: "string", required: true, desc: "Stored order id." },
          { name: "props.reference", type: "string", required: true, desc: "User-facing UNF-XXXXXXXX reference." },
          { name: "props.lines", type: "{ productId, brand, model, unitPriceInr, quantity, lineTotalInr }[]", required: true, desc: "At least one line." },
          { name: "props.totalInr", type: "integer", required: true, desc: "Rupees." },
          { name: "props.status", type: '"simulated"', required: true, desc: "No payment, no delivery." },
          { name: "props.createdAt / note", type: "string", required: true, desc: "ISO timestamp; simulation notice." },
          ACTIONS,
        ]}
      />
      <ComponentExample label="receipt" variants={receipt} />

      <H2 id="clarification">clarification</H2>
      <P>
        A question back to the user when the request is empty, incomplete, ambiguous (“which phone?”), off-topic, or names an amount that needs confirming.
        Suggestions are sent as new turns, not actions.
      </P>
      <FieldTable
        caption="clarification props"
        fields={[
          ID,
          { name: "props.question", type: "string", required: true, desc: "Question in the reply language." },
          { name: "props.suggestions", type: "string[] (≤ 6)", desc: "Suggested replies, e.g. [\"हाँ\", \"नहीं\"]." },
        ]}
      />
      <Callout tone="warn" title="No recorded payload">
        The recorded journeys contain no clarification. To get a real one, start a new session in the <A href="/developer/console">live console</A> and send
        “Pehla wala select karo” before any search.
      </Callout>

      <H2 id="product_card">product_card</H2>
      <P>A single product with an optional highlight line. Defined in schema v1 and supported by both the default and the app renderers.</P>
      <FieldTable
        caption="product_card props"
        fields={[ID, { name: "props.product", type: PRODUCT_VIEW, required: true, desc: "The product." }, { name: "props.highlight", type: "string", desc: "Why it is shown." }, ACTIONS]}
      />
      <Callout tone="warn" title="Not emitted by this engine yet">
        The current composer does not produce <C>product_card</C>, so there is no real payload to show.
      </Callout>

      <H2 id="error">error</H2>
      <P>A user-facing error inside the UI stream. Transport errors use the HTTP error body instead.</P>
      <FieldTable
        caption="error props"
        fields={[
          ID,
          { name: "props.code", type: "string", required: true, desc: "Machine-readable code." },
          { name: "props.message", type: "string", required: true, desc: "Text shown to the user." },
          { name: "props.retryable", type: "boolean", desc: "Default false." },
        ]}
      />
      <Callout tone="warn" title="Not emitted by this engine yet">
        Failures currently come back as HTTP errors (see <A href="/developer/api#errors">error codes</A>) or as a clarification, so there is no recorded payload.
      </Callout>

      <H2 id="fallback">Unknown and invalid components</H2>
      <P>
        <C>parseComponents()</C> keeps anything that fails validation as <C>{"{ ok: false, type, raw, error }"}</C>, and <C>UnformSurface</C> passes it to your{" "}
        <C>fallback</C>. Both built-in fallbacks render text only. The SDK client drops invalid components from typed responses; pass raw payloads through the{" "}
        <C>ui</C> prop to see fallbacks.
      </P>
    </>
  );
}
