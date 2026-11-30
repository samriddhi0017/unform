// Plain Node ESM smoke test for the packed @unform-ai/core tarball.
// Offline part always runs. Set UNFORM_BASE_URL (e.g. http://localhost:3000)
// to also create a session and send one turn to a running Unform engine.
import assert from "node:assert/strict";
import { COMPONENT_TYPES, PROTOCOL_VERSION, createUnformClient, formatInr, parseComponents } from "@unform-ai/core";

const sampleProduct = {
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

const payload = [
  {
    id: "grid-1",
    type: "product_grid",
    props: { title: "Phones under ₹20,000", products: [sampleProduct] },
  },
  { id: "x-1", type: "hologram", props: { html: "<script>alert(1)</script>" } },
];

const parsed = parseComponents(payload);
assert.equal(parsed[0].ok, true, "product_grid should validate");
assert.equal(parsed[1].ok, false, "unknown type should fall back");
assert.equal(parsed[1].type, "hologram");
console.log(`protocol v${PROTOCOL_VERSION}; component types: ${COMPONENT_TYPES.join(", ")}`);
console.log(`offline: validated ${parsed.filter((p) => p.ok).length} component(s), ${parsed.filter((p) => !p.ok).length} fallback(s); price ${formatInr(sampleProduct.priceInr)}`);

const baseUrl = process.env.UNFORM_BASE_URL;
if (!baseUrl) {
  console.log("live: skipped (set UNFORM_BASE_URL=http://localhost:3000 to run against an engine)");
} else {
  const client = createUnformClient({ baseUrl });
  const snap = await client.createSession();
  console.log(`live: session revision ${snap.revision}, mode ${snap.mode}, inference ${snap.capabilities.inference}, storage ${snap.capabilities.storage}`);
  const turn = await client.sendTurn("Mujhe 20,000 rupaye tak ka phone chahiye, battery achhi ho aur camera bhi decent ho");
  console.log(`live: revision ${turn.revision}, inference source ${turn.inference.source}`);
  console.log(`live: speechText: ${turn.speechText}`);
  console.log(`live: component types: ${turn.ui.map((c) => c.type).join(", ") || "(none)"}`);
  console.log("live: actionTrace:");
  for (const t of turn.actionTrace) console.log(`  - ${t.action} [${t.status}] ${t.summary} (${t.durationMs} ms)`);
}
