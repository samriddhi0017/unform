/** The demo journey with NO UI vocabulary: the interface is inferred from what the user is trying to do. */
import { describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { executeTurn } from "@/src/engine/orchestrator";
import { initialState } from "@/src/engine/state";
import { JsonStoreRepository } from "@/src/repositories/json-store";
import type { TurnResponse, UiComponent } from "@unform-ai/core";

describe("natural intent -> inferred interface", () => {
  it("discover, correct, explore, decide, understand, inspect, decide+quantity, confirm", async () => {
    const repo = new JsonStoreRepository();
    const id = randomUUID();
    await repo.createSession(id, initialState("hi-IN"));
    let rev = 0;
    const say = async (t: string): Promise<TurnResponse> => {
      const r = await executeTurn({ repo, mode: "local" }, { session: (await repo.getSession(id))!, turnId: randomUUID(), expectedRevision: rev, localePref: "auto", transcript: t });
      rev = r.revision;
      return r;
    };
    const has = (r: TurnResponse, t: UiComponent["type"]) => r.ui.some((c) => c.type === t);
    const grid = (r: TurnResponse) => r.ui.find((c) => c.type === "product_grid") as Extract<UiComponent, { type: "product_grid" }>;

    const a = await say("Mujhe 20,000 rupaye tak ka phone chahiye, battery achhi ho aur camera bhi decent ho.");
    expect(grid(a).props.presentation.layout).toBe("grid");
    const b = await say("Budget 25,000 kar do, lekin Samsung ke phones mat dikhana.");
    expect(grid(b).props.changes.length).toBeGreaterThan(0);

    const c = await say("Aur options dikhao, sab dekhna hai");
    expect(c.inference.intentType).toBe("explore");
    expect(grid(c).props.presentation.layout).toBe("list");
    expect(c.stateSummary.visibleProductIds.length).toBeGreaterThan(6);
    expect(c.stateSummary.filters.maxPriceInr).toBe(25000);

    const d = await say("Inme se battery ke liye kaunsa better hai?");
    expect(d.inference.intentType).toBe("decide");
    expect(has(d, "comparison_table")).toBe(true);
    expect(has(d, "explanation")).toBe(true);
    const cmp = d.stateSummary.comparisonIds;
    expect(cmp.length).toBe(3);

    const e = await say("Processor kya hota hai?");
    expect(has(e, "explanation") && has(e, "comparison_table")).toBe(true);
    expect(e.stateSummary.comparisonIds).toEqual(cmp);

    const f = await say("Pehle wale ki photo aur details dikhao");
    expect(has(f, "product_detail")).toBe(true);
    const chosen = (f.ui.find((x) => x.type === "product_detail") as Extract<UiComponent, { type: "product_detail" }>).props.product.id;
    expect(chosen).toBe(cmp[0]);

    const g = await say("Yahi wala le leta hoon, do chahiye.");
    expect(g.stateSummary.selectedProductId).toBe(chosen);
    expect(g.stateSummary.draft?.quantity).toBe(2);
    expect(has(g, "order_summary")).toBe(true);

    const h = await say("Haan, confirm karo.");
    expect(has(h, "receipt")).toBe(true);
    expect(await repo.listOrders(id)).toHaveLength(1);
  });

  it("'aap hi bata do' gives a single recommendation", async () => {
    const repo = new JsonStoreRepository();
    const id = randomUUID();
    await repo.createSession(id, initialState("hi-IN"));
    let rev = 0;
    const say = async (t: string) => {
      const r = await executeTurn({ repo, mode: "local" }, { session: (await repo.getSession(id))!, turnId: randomUUID(), expectedRevision: rev, localePref: "auto", transcript: t });
      rev = r.revision;
      return r;
    };
    await say("20,000 tak ka phone chahiye, camera achha ho");
    const r = await say("Mujhe zyada samajh nahi aata, aap hi bata do kaunsa lu");
    const g = r.ui.find((c) => c.type === "product_grid") as Extract<UiComponent, { type: "product_grid" }>;
    expect(g.props.presentation.layout).toBe("spotlight");
  });
});
