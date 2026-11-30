import { describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { executeTurn, type EngineDeps } from "@/src/engine/orchestrator";
import { initialState } from "@/src/engine/state";
import { JsonStoreRepository } from "@/src/repositories/json-store";
import { inferIntentWithGemini } from "@/src/providers/gemini";
import type { UiComponent } from "@unform-ai/core";

const key = process.env.GEMINI_API_KEY;
const model = process.env.GEMINI_MODEL;

describe.skipIf(!key || !model)(`live Gemini presentation (${model})`, () => {
  it("chooses interface presentation from how the user asks", async () => {
    const repo = new JsonStoreRepository();
    const deps: EngineDeps = {
      repo,
      mode: "connected",
      inferWithModel: async (t, s, c) => {
        const r = await inferIntentWithGemini({ apiKey: key!, model: model!, transcript: t, state: s, catalog: c, timeoutMs: 20000 });
        return { envelope: r.envelope, model: model!, repaired: r.repaired };
      },
    };
    const id = randomUUID();
    await repo.createSession(id, initialState("hi-IN"));
    let rev = 0;
    const say = async (t: string) => {
      await new Promise((r) => setTimeout(r, 4500));
      const r = await executeTurn(deps, { session: (await repo.getSession(id))!, turnId: randomUUID(), expectedRevision: rev, localePref: "auto", transcript: t });
      rev = r.revision;
      const g = r.ui.find((c) => c.type === "product_grid" || c.type === "comparison_table") as Extract<UiComponent, { type: "product_grid" }> | undefined;
      console.log(`${r.inference.source}${r.inference.fallbackReason ? " FB" : ""} ${r.inference.intentType} ${JSON.stringify(g?.props.presentation)} :: ${t}`);
      return { r, g };
    };
    const a = await say("Mere papa ke liye 15 hazaar tak ka phone chahiye, battery achhi ho, simple rakhna");
    expect(a.r.stateSummary.filters.maxPriceInr).toBe(15000);
    expect(a.g?.props.presentation.density).toBe("simple");
    const b = await say("sirf sabse best wala dikhao");
    expect(b.g?.props.presentation.layout).toBe("spotlight");
    const c = await say("ab list mein dikhao, poori details ke saath");
    expect(c.g?.props.presentation.layout).toBe("list");
  }, 120_000);
});
