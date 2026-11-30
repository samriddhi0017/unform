/** The exact natural lines used in the demo video, via the rule parser (keyless fallback path). */
import { expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { executeTurn } from "@/src/engine/orchestrator";
import { initialState } from "@/src/engine/state";
import { JsonStoreRepository } from "@/src/repositories/json-store";
import type { TurnResponse } from "@unform-ai/core";

it("demo lines with fillers still produce the right interfaces", async () => {
  const repo = new JsonStoreRepository();
  const id = randomUUID();
  await repo.createSession(id, initialState("hi-IN"));
  let rev = 0;
  const say = async (t: string): Promise<TurnResponse> => {
    const r = await executeTurn({ repo, mode: "local" }, { session: (await repo.getSession(id))!, turnId: randomUUID(), expectedRevision: rev, localePref: "auto", transcript: t });
    rev = r.revision;
    return r;
  };
  const a = await say("Hi! Mujhe ek naya phone lena hai, budget around 20k hai. Battery achhi chahiye, aur camera bhi theek-thaak ho.");
  expect(a.stateSummary.filters.maxPriceInr).toBe(20000);
  expect(a.stateSummary.priorities.slice(0, 2)).toEqual(["battery", "camera"]);
  const b = await say("Actually budget 25 hazaar tak chalega, aur Samsung wale mat dikhao yaar.");
  expect(b.stateSummary.filters).toMatchObject({ maxPriceInr: 25000, excludedBrands: ["Samsung"] });
  const c = await say("Aur options dikhao na, sab dekhna hai.");
  expect(c.inference.intentType).toBe("explore");
  const d = await say("Hmm, inme se battery ke liye kaunsa better hai?");
  expect(d.inference.intentType).toBe("decide");
  const e = await say("Processor kya hota hai waise?");
  expect(e.inference.intentType).toBe("explain");
  const f = await say("Pehle wale ki photo dikhao na, details bhi.");
  expect(f.ui.some((x) => x.type === "product_detail")).toBe(true);
  const g = await say("Okay, yahi wala le leti hoon. Do chahiye.");
  expect(g.stateSummary.draft?.quantity).toBe(2);
  const h = await say("Haan haan, confirm kar do.");
  expect(h.ui.some((x) => x.type === "receipt")).toBe(true);
});
