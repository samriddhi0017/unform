import { describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { executeTurn } from "@/src/engine/orchestrator";
import { initialState } from "@/src/engine/state";
import { JsonStoreRepository } from "@/src/repositories/json-store";
import type { TurnResponse, UiComponent } from "@unform-ai/core";

async function session() {
  const repo = new JsonStoreRepository();
  const id = randomUUID();
  await repo.createSession(id, initialState("hi-IN"));
  let rev = 0;
  return async (transcript: string): Promise<TurnResponse> => {
    const r = await executeTurn({ repo, mode: "local" }, { session: (await repo.getSession(id))!, turnId: randomUUID(), expectedRevision: rev, localePref: "auto", transcript });
    rev = r.revision;
    return r;
  };
}
const grid = (r: TurnResponse) => r.ui.find((c) => c.type === "product_grid") as Extract<UiComponent, { type: "product_grid" }>;
const table = (r: TurnResponse) => r.ui.find((c) => c.type === "comparison_table") as Extract<UiComponent, { type: "comparison_table" }>;

describe("the interface adapts to how the user asks", () => {
  it("same data, different interface: spotlight, simple, list", async () => {
    const say = await session();
    const a = await say("Mujhe 20,000 tak ka phone chahiye, camera achha ho");
    expect(grid(a).props.presentation).toMatchObject({ layout: "grid", density: "comfortable", emphasis: ["camera"] });
    const ids = a.stateSummary.visibleProductIds;

    const b = await say("sirf best wala dikhao");
    expect(b.inference.intentType).toBe("set_presentation");
    expect(grid(b).props.presentation.layout).toBe("spotlight");
    expect(b.stateSummary.visibleProductIds).toEqual(ids); // data unchanged

    const c = await say("simple karke dikhao, bade akshar mein");
    expect(grid(c).props.presentation).toMatchObject({ layout: "spotlight", density: "simple" });

    const d = await say("list mein dikhao");
    expect(grid(d).props.presentation.layout).toBe("list");
    expect(d.stateSummary.filters.maxPriceInr).toBe(20000);
  });

  it("who the phone is for changes density alongside the search", async () => {
    const say = await session();
    const r = await say("Mere papa ke liye 15 hazaar tak ka phone chahiye, battery achhi ho");
    expect(r.inference.intentType).toBe("search");
    expect(r.stateSummary.filters.maxPriceInr).toBe(15000);
    expect(grid(r).props.presentation).toMatchObject({ density: "simple", emphasis: ["battery"] });
  });

  it("filter corrections produce a visible change list", async () => {
    const say = await session();
    await say("Mujhe 20,000 rupaye tak ka phone chahiye, battery achhi ho aur camera bhi decent ho.");
    const r = await say("Budget 25,000 kar do, lekin Samsung ke phones mat dikhana.");
    const labels = grid(r).props.changes.map((c) => c.label).join(" | ");
    expect(labels).toMatch(/20,000 → ₹25,000/);
    expect(labels).toMatch(/Samsung/);
  });

  it("comparison defaults to visual bars with scores; table on request", async () => {
    const say = await session();
    await say("20000 tak ka phone, battery important");
    const c = await say("pehle aur dusre ka comparison");
    expect(table(c).props.presentation.layout).toBe("bars");
    expect(table(c).props.scores.battery).toHaveLength(2);
    const t = await say("poori table mein dikhao");
    expect(table(t).props.presentation.layout).toBe("table");
    expect(t.stateSummary.comparisonIds).toEqual(c.stateSummary.comparisonIds);
  });
});
