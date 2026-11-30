import { describe, expect, it } from "vitest";
import { createUnformClient, UnformApiError } from "../src/index";
import { productGrid, snapshot, turn } from "./fixtures";

type Call = { url: string; method: string; headers: Record<string, string>; body: Record<string, unknown> | null };
type Reply = (call: Call) => Response | Promise<Response>;

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

/** Fake fetch that answers from a queue of replies and records every request. */
function fakeFetch(replies: Reply[]) {
  const calls: Call[] = [];
  const fn = async (input: RequestInfo | URL, init?: RequestInit) => {
    const call: Call = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: (init?.headers ?? {}) as Record<string, string>,
      body: typeof init?.body === "string" ? JSON.parse(init.body) : null,
    };
    calls.push(call);
    const reply = replies.shift();
    if (!reply) throw new Error(`unexpected request ${call.method} ${call.url}`);
    return reply(call);
  };
  return { fetch: fn as typeof fetch, calls };
}

describe("createUnformClient", () => {
  it("creates a session, then uses its token and tracks revisions across turns", async () => {
    const { fetch, calls } = fakeFetch([
      () => json(200, snapshot({ revision: 3 })),
      (c) => json(200, turn({ turnId: c.body?.turnId, revision: 4 })),
      (c) => json(200, turn({ turnId: c.body?.turnId, revision: 5 })),
    ]);
    const client = createUnformClient({ baseUrl: "https://engine.example/", fetch });

    const snap = await client.createSession({ locale: "hi-IN" });
    expect(snap.sessionId).toBe("sess_0123456789");
    expect(calls[0]).toMatchObject({ url: "https://engine.example/api/session", method: "POST", body: { reset: false, locale: "hi-IN" } });
    expect(calls[0].headers.authorization).toBeUndefined();
    expect(client.state).toMatchObject({ sessionToken: "tok.signed.value", revision: 3 });

    await client.sendTurn("Mujhe 20,000 tak ka phone chahiye");
    expect(calls[1]).toMatchObject({
      url: "https://engine.example/api/turn",
      body: { sessionId: "sess_0123456789", expectedRevision: 3, transcript: "Mujhe 20,000 tak ka phone chahiye", locale: "auto" },
    });
    expect(calls[1].headers.authorization).toBe("Bearer tok.signed.value");
    expect(client.state.revision).toBe(4);

    await client.invokeAction("select_product", { productId: "demo-phone-01" });
    expect(calls[2]).toMatchObject({
      url: "https://engine.example/api/action",
      body: { expectedRevision: 4, action: "select_product", input: { productId: "demo-phone-01" } },
    });
    expect(client.state.revision).toBe(5);
  });

  it("uses a provided sessionToken for getSession", async () => {
    const { fetch, calls } = fakeFetch([() => json(200, snapshot({ revision: 2 }))]);
    const client = createUnformClient({ sessionToken: "given.token", fetch });
    await client.getSession();
    expect(calls[0]).toMatchObject({ url: "/api/session", method: "GET" });
    expect(calls[0].headers.authorization).toBe("Bearer given.token");
    expect(client.state.revision).toBe(2);
  });

  it("retries once on a network failure with the same turnId", async () => {
    const { fetch, calls } = fakeFetch([
      () => json(200, snapshot()),
      () => {
        throw new TypeError("fetch failed");
      },
      (c) => json(200, turn({ turnId: c.body?.turnId, replayed: true })),
    ]);
    const client = createUnformClient({ fetch });
    await client.createSession();
    const res = await client.sendTurn("haan, confirm karo");
    expect(calls).toHaveLength(3);
    expect(calls[1].body?.turnId).toBeTruthy();
    expect(calls[2].body?.turnId).toBe(calls[1].body?.turnId);
    expect(calls[2].body?.expectedRevision).toBe(calls[1].body?.expectedRevision);
    expect(res.replayed).toBe(true);
  });

  it("surfaces a network error after the single retry also fails", async () => {
    const fail = () => {
      throw new TypeError("offline");
    };
    const { fetch, calls } = fakeFetch([() => json(200, snapshot()), fail, fail]);
    const client = createUnformClient({ fetch });
    await client.createSession();
    const err = await client.sendTurn("hello").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(UnformApiError);
    expect(err).toMatchObject({ code: "network", status: 0, retryable: true });
    expect(calls).toHaveLength(3);
  });

  it("maps server error bodies to UnformApiError without retrying", async () => {
    const { fetch, calls } = fakeFetch([
      () => json(200, snapshot({ revision: 6 })),
      () => json(409, { error: { code: "revision_conflict", message: "Session changed", currentRevision: 7, retryable: false } }),
    ]);
    const client = createUnformClient({ fetch });
    await client.createSession();
    const err = await client.sendTurn("budget 25,000 kar do").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(UnformApiError);
    expect(err).toMatchObject({ code: "revision_conflict", status: 409, retryable: false, currentRevision: 7, message: "Session changed" });
    expect(calls).toHaveLength(2);
    expect(client.state.revision).toBe(6);
  });

  it("maps rate limits and non-JSON failures", async () => {
    const { fetch } = fakeFetch([
      () => json(429, { error: { code: "rate_limited", message: "Slow down", retryable: true } }),
      () => new Response("<html>Bad gateway</html>", { status: 502 }),
      () => json(500, { unexpected: true }),
    ]);
    const client = createUnformClient({ fetch });
    await expect(client.getSession()).rejects.toMatchObject({ code: "rate_limited", status: 429, retryable: true });
    await expect(client.getSession()).rejects.toMatchObject({ code: "invalid_response", status: 502, retryable: true });
    await expect(client.getSession()).rejects.toMatchObject({ code: "invalid_response", status: 500 });
  });

  it("rejects a turn before a session exists", async () => {
    const { fetch, calls } = fakeFetch([]);
    const client = createUnformClient({ fetch });
    await expect(client.sendTurn("hi")).rejects.toMatchObject({ code: "unauthorized" });
    expect(calls).toHaveLength(0);
  });

  it("drops components that fail validation from the returned ui", async () => {
    const { fetch } = fakeFetch([
      () => json(200, snapshot()),
      () => json(200, turn({ ui: [productGrid, { id: "z", type: "hologram", props: {} }] })),
    ]);
    const client = createUnformClient({ fetch });
    await client.createSession();
    const res = await client.sendTurn("phones");
    expect(res.ui.map((c) => c.type)).toEqual(["product_grid"]);
  });

  it("rejects a malformed success payload", async () => {
    const { fetch } = fakeFetch([() => json(200, { sessionId: "x" })]);
    const client = createUnformClient({ fetch });
    await expect(client.createSession()).rejects.toMatchObject({ code: "invalid_response" });
  });

  it("clears local state on deleteSession", async () => {
    const { fetch, calls } = fakeFetch([() => json(200, snapshot({ revision: 2 })), () => json(200, { ok: true })]);
    const client = createUnformClient({ fetch });
    await client.createSession();
    await client.deleteSession();
    expect(calls[1]).toMatchObject({ method: "DELETE", url: "/api/session" });
    expect(client.state).toEqual({ sessionId: null, sessionToken: null, revision: 0 });
  });
});
