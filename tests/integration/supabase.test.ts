/**
 * SupabaseRepository end-to-end against a real Supabase/PostgREST stack.
 * Skipped unless SUPABASE_TEST_URL and SUPABASE_TEST_KEY (secret/service_role)
 * are set. Optional SUPABASE_TEST_ANON_KEY additionally checks that the
 * publishable/anon key cannot read or write any table. See docs/supabase.md.
 *
 * Never point this at production: it creates and deletes test sessions.
 */
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import type { OrderRecord, Product, SessionState } from "@/src/contracts/domain";
import { StorageUnavailableError } from "@/src/repositories/contract";
import { SupabaseRepository } from "@/src/repositories/supabase";

const url = process.env.SUPABASE_TEST_URL;
const key = process.env.SUPABASE_TEST_KEY;
const anonKey = process.env.SUPABASE_TEST_ANON_KEY;

const fixtureProducts = (
  JSON.parse(readFileSync(path.resolve(__dirname, "../../fixtures/products.json"), "utf8")) as { products: Product[] }
).products;

function state(overrides: Partial<SessionState> = {}): SessionState {
  return {
    schemaVersion: 1,
    view: "welcome",
    filters: {
      maxPriceInr: null,
      minPriceInr: null,
      excludedBrands: [],
      includedBrands: [],
      minRamGb: null,
      minStorageGb: null,
    },
    priorities: [],
    visibleProductIds: [],
    comparisonIds: [],
    selectedProductId: null,
    detailProductId: null,
    previousView: null,
    draft: null,
    pendingConfirmation: null,
    pendingQuestion: null,
    lastOrder: null,
    explanation: null,
    notice: null,
    locale: "en-IN",
    recentTurns: [],
    lastSpeechText: "",
    presentation: { layout: "grid", density: "comfortable", comparisonLayout: null, limit: 6 },
    lastChanges: [],
    ...overrides,
  };
}

function order(sessionId: string, confirmationId: string): OrderRecord {
  const p = fixtureProducts[0];
  return {
    id: randomUUID(),
    sessionId,
    confirmationId,
    reference: `UNF-TEST-${confirmationId.slice(0, 6).toUpperCase()}`,
    lines: [
      { productId: p.id, brand: p.brand, model: p.model, unitPriceInr: p.priceInr, quantity: 2, lineTotalInr: p.priceInr * 2 },
    ],
    totalInr: p.priceInr * 2,
    status: "simulated",
    createdAt: new Date().toISOString(),
  };
}

describe("SupabaseRepository without a reachable database", () => {
  it("reports unhealthy and throws StorageUnavailableError", async () => {
    const repo = new SupabaseRepository({ url: "http://127.0.0.1:9", secretKey: "not-a-real-key", timeoutMs: 2000 });
    expect(await repo.health()).toMatchObject({ ok: false });
    await expect(repo.getSession(randomUUID())).rejects.toBeInstanceOf(StorageUnavailableError);
    await expect(repo.listProducts()).rejects.toBeInstanceOf(StorageUnavailableError);
    // supabase-js retries idempotent reads 3x with 1s/2s/4s backoff before failing.
  }, 45_000);
});

describe.skipIf(!url || !key)("SupabaseRepository (live)", () => {
  const repo = () => new SupabaseRepository({ url: url!, secretKey: key! });

  it("is healthy and serves the seeded catalog identical to fixtures", async () => {
    const r = repo();
    expect(r.kind).toBe("supabase");
    expect(r.durable).toBe(true);
    expect(await r.health()).toEqual({ ok: true, detail: "supabase reachable" });
    const products = await r.listProducts();
    const byId = (a: Product, b: Product) => a.id.localeCompare(b.id);
    expect([...products].sort(byId)).toEqual([...fixtureProducts].sort(byId));
    const ids = [fixtureProducts[3].id, "does-not-exist", fixtureProducts[0].id];
    expect((await r.getProductsByIds(ids)).map((p) => p.id)).toEqual([fixtureProducts[3].id, fixtureProducts[0].id]);
  });

  it("creates, reads and commits with optimistic revisions and turn idempotency", async () => {
    const r = repo();
    const id = randomUUID();
    const created = await r.createSession(id, state());
    expect(created).toMatchObject({ id, revision: 0, state: state() });
    expect(await r.getSession(id)).toEqual(created);

    const next = state({ view: "results", visibleProductIds: [fixtureProducts[0].id] });
    const ok = await r.commit({ sessionId: id, expectedRevision: 0, nextState: next, turn: { turnId: "t1", response: { speechText: "hi" } } });
    expect(ok).toEqual({ ok: true, revision: 1, order: null, orderCreated: false });
    const after = await r.getSession(id);
    expect(after?.revision).toBe(1);
    expect(after?.state).toEqual(next);
    expect(await r.getTurn(id, "t1")).toMatchObject({ sessionId: id, turnId: "t1", revision: 1, response: { speechText: "hi" } });

    const dup = await r.commit({ sessionId: id, expectedRevision: 1, nextState: state(), turn: { turnId: "t1", response: { other: true } } });
    expect(dup).toMatchObject({ ok: false, reason: "duplicate_turn", stored: { sessionId: id, turnId: "t1", revision: 1, response: { speechText: "hi" } } });

    const stale = await r.commit({ sessionId: id, expectedRevision: 0, nextState: state(), turn: { turnId: "t2", response: {} } });
    expect(stale).toEqual({ ok: false, reason: "conflict", currentRevision: 1 });
    expect((await r.getSession(id))?.state).toEqual(next);

    expect(await r.commit({ sessionId: randomUUID(), expectedRevision: 0, nextState: state(), turn: { turnId: "t1", response: {} } })).toEqual({
      ok: false,
      reason: "not_found",
    });
    expect(await r.getSession("not-a-uuid")).toBeNull();
    expect(await r.getTurn(id, "missing")).toBeNull();
  });

  it("inserts a simulated order once per confirmationId and cascades on delete", async () => {
    const r = repo();
    const id = randomUUID();
    await r.createSession(id, state());
    const confirmationId = `conf-${randomUUID()}`;
    const first = order(id, confirmationId);

    const c1 = await r.commit({ sessionId: id, expectedRevision: 0, nextState: state({ view: "receipt" }), turn: { turnId: "a", response: { n: 1 } }, order: first });
    expect(c1).toEqual({ ok: true, revision: 1, order: first, orderCreated: true });

    // Retry with a new turn but the same confirmation: no second order.
    const retry = { ...order(id, confirmationId) };
    const c2 = await r.commit({ sessionId: id, expectedRevision: 1, nextState: state({ view: "receipt" }), turn: { turnId: "b", response: { n: 2 } }, order: retry });
    expect(c2).toEqual({ ok: true, revision: 2, order: first, orderCreated: false });

    expect(await r.listOrders(id)).toEqual([first]);
    expect(await r.getOrderByConfirmation(id, confirmationId)).toEqual(first);
    expect(await r.getOrderByConfirmation(randomUUID(), confirmationId)).toBeNull();

    await r.deleteSession(id);
    expect(await r.getSession(id)).toBeNull();
    expect(await r.listOrders(id)).toEqual([]);
    expect(await r.getTurn(id, "a")).toBeNull();
  });

  it("serializes concurrent commits: one wins, the other conflicts or replays", async () => {
    const r = repo();
    const id = randomUUID();
    await r.createSession(id, state());

    const different = await Promise.all(
      ["x1", "x2"].map((turnId) => r.commit({ sessionId: id, expectedRevision: 0, nextState: state(), turn: { turnId, response: { turnId } } })),
    );
    expect(different.filter((c) => c.ok)).toHaveLength(1);
    expect(different.filter((c) => !c.ok && c.reason === "conflict")).toHaveLength(1);

    const same = await Promise.all(
      [0, 1].map(() => r.commit({ sessionId: id, expectedRevision: 1, nextState: state(), turn: { turnId: "y", response: { y: 1 } } })),
    );
    expect(same.filter((c) => c.ok)).toHaveLength(1);
    expect(same.filter((c) => !c.ok && c.reason === "duplicate_turn")).toHaveLength(1);
    expect((await r.getSession(id))?.revision).toBe(2);
    await r.deleteSession(id);
  });

  it.skipIf(!anonKey)("denies the anon/publishable key on every table and RPC", async () => {
    const anon = createClient(url!, anonKey!, { auth: { persistSession: false, autoRefreshToken: false } });
    for (const table of ["products", "sessions", "turns", "orders"]) {
      const { error } = await anon.from(table).select("*").limit(1);
      expect(error?.code, table).toBe("42501");
    }
    const insert = await anon.from("sessions").insert({ id: randomUUID(), state: state() });
    expect(insert.error).not.toBeNull();
    const rpc = await anon.rpc("unform_commit", {
      p_session_id: randomUUID(),
      p_expected_revision: 0,
      p_state: state(),
      p_turn_id: "z",
      p_response: null,
      p_order: null,
    });
    expect(rpc.error).not.toBeNull();
  });
});
