import { describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { executeTurn } from "@/src/engine/orchestrator";
import { initialState } from "@/src/engine/state";
import { JsonStoreRepository } from "@/src/repositories/json-store";
import type { TurnResponse } from "@unform-ai/core";

async function session() {
  const repo = new JsonStoreRepository();
  const id = randomUUID();
  await repo.createSession(id, initialState("hi-IN"));
  let rev = 0;
  const say = async (transcript: string): Promise<TurnResponse> => {
    const r = await executeTurn({ repo, mode: "local" }, { session: (await repo.getSession(id))!, turnId: randomUUID(), expectedRevision: rev, localePref: "auto", transcript });
    rev = r.revision;
    return r;
  };
  return say;
}
const types = (r: TurnResponse) => r.ui.map((c) => c.type);

describe("each request gets the interface it needs, not always a product list", () => {
  it("help / greeting -> action menu", async () => {
    const say = await session();
    expect(types(await say("Kya kar sakte ho?"))).toContain("action_menu");
    expect(types(await say("what can you do"))).toContain("action_menu");
  });

  it("orders page with no orders, then after a simulated order", async () => {
    const say = await session();
    const empty = await say("Mera order dikhao");
    expect(empty.inference.intentType).toBe("show_orders");
    expect(types(empty)).toEqual(["order_history"]);
    await say("20000 tak ka phone chahiye");
    await say("pehla wala select karo");
    await say("haan confirm karo");
    const r = await say("open my orders");
    const h = r.ui.find((c) => c.type === "order_history");
    expect(h && h.type === "order_history" && h.props.orders.length).toBe(1);
  });

  it("detail page from ordinal, select from detail, back to results", async () => {
    const say = await session();
    const a = await say("Mujhe 20,000 tak ka phone chahiye, camera achha ho");
    const first = a.stateSummary.visibleProductIds[0];
    const d = await say("pehle wale ki details dikhao");
    expect(d.inference.intentType).toBe("show_product");
    const det = d.ui.find((c) => c.type === "product_detail");
    expect(det && det.type === "product_detail" && det.props.product.id).toBe(first);
    expect(det && det.type === "product_detail" && det.props.specs[0].key).toBe("camera"); // the stated priority leads
    const s = await say("yeh wala select karo");
    expect(s.stateSummary.selectedProductId).toBe(first);
    const b = await say("wapas jao");
    expect(types(b)).toContain("product_grid");
    expect(b.stateSummary.filters.maxPriceInr).toBe(20000);
  });

  it("memory surface shows remembered preferences with remove actions", async () => {
    const say = await session();
    await say("Mujhe 20,000 rupaye tak ka phone chahiye, battery achhi ho, Samsung nahi");
    const r = await say("maine kya bola tha?");
    const p = r.ui.find((c) => c.type === "preference_summary");
    expect(p && p.type === "preference_summary" && p.props.items.map((i) => i.key)).toEqual(expect.arrayContaining(["maxPrice", "ex-Samsung", "pri-battery"]));
  });

  it("order page navigation: draft -> checkout surface", async () => {
    const say = await session();
    await say("20000 tak ka phone chahiye");
    await say("pehla wala select karo");
    await say("mera order dikhao");
    const r = await say("order page kholo");
    expect(types(r)).toContain("order_summary");
  });
});

describe("seeing a phone big / leaving a comparison", () => {
  it("cards request during a comparison returns to the result cards", async () => {
    const say = await session();
    await say("Mujhe 20,000 tak ka phone chahiye, battery achhi ho");
    await say("pehle aur teesre phone ka comparison dikhao");
    const r = await say("Cards ki tarah show karo, thoda detail mein");
    expect(types(r)).toContain("product_grid");
    expect(r.stateSummary.view).toBe("results");
  });
  it("photo of an ordinal opens the big detail page; ambiguous during comparison asks", async () => {
    const say = await session();
    const a = await say("Mujhe 20,000 tak ka phone chahiye, battery achhi ho");
    const d = await say("pehle wale phone ki photo dikhao");
    expect(types(d)).toContain("product_detail");
    expect(d.stateSummary.view).toBe("detail");
    void a;
    await say("wapas jao");
    await say("pehle aur dusre ka comparison");
    const q = await say("phone ki photo dikhao");
    expect(types(q)).toContain("clarification");
    const ok2 = await say("dusre wale ki photo bada karke dikhao");
    expect(types(ok2)).toContain("product_detail");
  });
  it("camera-quality search is not mistaken for a photo request", async () => {
    const say = await session();
    const r = await say("Aisa phone dikhao jo achhi photo kheenchta ho, 20000 tak");
    expect(r.inference.intentType).toBe("search");
  });
});
