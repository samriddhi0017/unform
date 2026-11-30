// Server-render UnformSurface from the packed @unform-ai/react tarball with a
// custom component mapping. No JSX, so it runs in plain Node without a build.
import assert from "node:assert/strict";
import { createElement as h } from "react";
import { renderToString } from "react-dom/server";
import { UnformProvider, UnformSurface } from "@unform-ai/react";

// A stand-in client: rendering does not make requests (autoStart is off).
const unused = () => Promise.reject(new Error("not used"));
const client = {
  state: { sessionId: null, sessionToken: null, revision: 0 },
  createSession: unused,
  getSession: unused,
  deleteSession: unused,
  sendTurn: unused,
  invokeAction: unused,
};

const product = {
  id: "demo-phone-01",
  brand: "Novex",
  model: "Pulse 5G",
  priceInr: 18999,
  batteryMah: 6000,
  rearCameraMp: 50,
  ramGb: 8,
  storageGb: 128,
  chipset: "Demo octa-core",
  display: '6.6" 120 Hz LCD',
  stock: 12,
  performanceScore: 72,
  accent: "#5b4bff",
  isDemo: true,
};

function MyProductCard({ component }) {
  const p = component.props.product;
  return h("div", { className: "my-card" }, `${p.brand} ${p.model} (custom renderer)`);
}

const ui = [
  { id: "card-1", type: "product_card", props: { product } },
  { id: "exp-1", type: "explanation", props: { topic: "mp", title: "About megapixels", body: "MP is a spec, not proof of camera quality.", source: "glossary" } },
  { id: "x-1", type: "hologram", props: { html: "<script>alert(1)</script>" } },
];

const html = renderToString(
  h(UnformProvider, { client, autoStart: false }, h(UnformSurface, { ui, components: { product_card: MyProductCard } })),
);

assert.ok(html.includes('<div class="my-card">Novex Pulse 5G (custom renderer)</div>'), "custom mapping used");
assert.ok(html.includes("About megapixels"), "default explanation renderer used");
assert.ok(html.includes("unform-fallback") && html.includes("hologram"), "unknown type rendered as fallback");
assert.ok(!html.includes("<script>"), "no HTML injection");
console.log(html);
console.log("render-check: ok (custom mapping, default renderer, escaped fallback)");
