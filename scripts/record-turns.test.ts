/**
 * Records REAL responses from Unform's engine (rule-based Local demo mode,
 * in-memory store) for the landing page and docs. Re-run with:
 *   npx vitest run --config vitest.record.config.ts
 */
import { it } from "vitest";
import { writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { executeTurn } from "@/src/engine/orchestrator";
import { initialState } from "@/src/engine/state";
import { JsonStoreRepository } from "@/src/repositories/json-store";

async function record(name: string, lines: string[]) {
  const repo = new JsonStoreRepository();
  const id = randomUUID();
  await repo.createSession(id, initialState("hi-IN"));
  let rev = 0;
  const turns = [];
  for (const transcript of lines) {
    const r = await executeTurn({ repo, mode: "local" }, { session: (await repo.getSession(id))!, turnId: randomUUID(), expectedRevision: rev, localePref: "auto", transcript });
    rev = r.revision;
    turns.push({ transcript, response: { ...r, sessionId: "recorded-session", turnId: `recorded-${turns.length + 1}` } });
  }
  return { name, turns };
}

it("records", async () => {
  const journeys = [
    await record("hinglish-journey", [
      "Mujhe 20,000 rupaye tak ka phone chahiye, battery achhi ho aur camera bhi decent ho.",
      "Budget 25,000 kar do, lekin Samsung ke phones mat dikhana.",
      "sirf best wala dikhao",
      "simple karke dikhao, bade akshar mein",
      "list mein dikhao",
      "cards mein dikhao, full details",
      "Pehle aur teesre phone ka comparison dikhao.",
      "Processor kya hota hai?",
      "Pehla wala select karo",
      "Do chahiye",
      "Haan, confirm karo.",
    ]),
    await record("for-parents", ["Mere papa ke liye 15 hazaar tak ka phone chahiye, battery achhi ho"]),
    await record("english", ["I need a phone under 25k with a great camera, no Samsung please", "compare the first two in a table"]),
  ];
  writeFileSync(
    path.resolve(__dirname, "../src/recorded/turns.json"),
    JSON.stringify({ _notice: "Real responses recorded from Unform's rule-based engine (Local demo mode). Regenerate: npx vitest run --config vitest.record.config.ts", journeys }, null, 1),
  );
});
