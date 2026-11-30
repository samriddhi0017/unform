import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  COMPONENT_TYPES,
  createActionRegistry,
  parseComponents,
  TurnResponseSchema,
  UiComponentSchema,
} from "../src/index";
import { clarification, productGrid, turn } from "./fixtures";

describe("component schema v1", () => {
  it("parses a product grid and applies defaults", () => {
    const parsed = UiComponentSchema.parse(productGrid);
    expect(parsed.type).toBe("product_grid");
    if (parsed.type !== "product_grid") throw new Error("unreachable");
    const action = parsed.props.productActions["demo-phone-01"][0];
    expect(action.style).toBe("secondary");
    expect(action.requiresConfirmation).toBe(false);
  });

  it("rejects a product that is not marked as demo data", () => {
    const bad = structuredClone(productGrid);
    (bad.props.products[0] as { isDemo: unknown }).isDemo = false;
    expect(UiComponentSchema.safeParse(bad).success).toBe(false);
  });

  it("lists every discriminant in COMPONENT_TYPES", () => {
    expect(COMPONENT_TYPES).toHaveLength(12);
  });

  it("validates a full turn response", () => {
    expect(TurnResponseSchema.safeParse(turn()).success).toBe(true);
  });
});

describe("parseComponents fallback", () => {
  it("keeps valid components and marks unknown types as fallbacks", () => {
    const result = parseComponents([productGrid, { id: "x1", type: "hologram", props: {} }, clarification, 42]);
    expect(result.map((r) => r.ok)).toEqual([true, false, true, false]);
    const unknown = result[1];
    if (unknown.ok) throw new Error("expected fallback");
    expect(unknown.type).toBe("hologram");
    expect(unknown.raw).toEqual({ id: "x1", type: "hologram", props: {} });
    expect(unknown.error.length).toBeGreaterThan(0);
    const prim = result[3];
    if (prim.ok) throw new Error("expected fallback");
    expect(prim.type).toBe("unknown");
  });

  it("marks a known type with invalid props as a fallback", () => {
    const [r] = parseComponents([{ id: "e1", type: "explanation", props: { title: "x" } }]);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.type).toBe("explanation");
  });
});

describe("action registry", () => {
  type Ctx = { calls: string[] };
  function setup() {
    const registry = createActionRegistry<Ctx, string>();
    registry.register({
      name: "select_product",
      description: "Select a product",
      input: z.object({ productId: z.string().min(1) }),
      permission: "session_write",
      requiresConfirmation: false,
      exposedToUi: true,
      handler: (ctx, input) => {
        ctx.calls.push(input.productId);
        return `selected ${input.productId}`;
      },
    });
    registry.register({
      name: "confirm_order",
      description: "Commit a simulated order",
      input: z.object({ confirmationId: z.string() }),
      permission: "order_commit",
      requiresConfirmation: true,
      exposedToUi: false,
      handler: () => "committed",
    });
    return registry;
  }

  it("dispatches a registered action with validated input", async () => {
    const ctx: Ctx = { calls: [] };
    const res = await setup().dispatch("select_product", { productId: "p1" }, ctx, { origin: "ui" });
    expect(res).toEqual({ ok: true, result: "selected p1" });
    expect(ctx.calls).toEqual(["p1"]);
  });

  it("denies unknown actions without running anything", async () => {
    const res = await setup().dispatch("delete_everything", {}, { calls: [] });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe("unknown_action");
  });

  it("rejects invalid input before the handler runs", async () => {
    const ctx: Ctx = { calls: [] };
    const res = await setup().dispatch("select_product", { productId: 7 }, ctx, { origin: "ui" });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.code).toBe("invalid_input");
      expect(res.message).toContain("productId");
    }
    expect(ctx.calls).toEqual([]);
  });

  it("denies UI-origin calls to actions not exposed to UI, but allows engine origin", async () => {
    const registry = setup();
    const ui = await registry.dispatch("confirm_order", { confirmationId: "c1" }, { calls: [] }, { origin: "ui" });
    expect(ui.ok).toBe(false);
    if (!ui.ok) expect(ui.code).toBe("action_denied");
    const engine = await registry.dispatch("confirm_order", { confirmationId: "c1" }, { calls: [] }, { origin: "engine" });
    expect(engine).toEqual({ ok: true, result: "committed" });
  });

  it("rejects duplicate and malformed action names", () => {
    const registry = setup();
    const def = {
      name: "select_product",
      description: "dup",
      input: z.object({}),
      permission: "read" as const,
      requiresConfirmation: false,
      exposedToUi: false,
      handler: () => "x",
    };
    expect(() => registry.register(def)).toThrow(/already registered/);
    expect(() => registry.register({ ...def, name: "Bad-Name" })).toThrow(/Invalid action name/);
  });

  it("lists public action info with a JSON schema and no handler", () => {
    const info = setup().list();
    expect(info.map((a) => a.name)).toEqual(["select_product", "confirm_order"]);
    expect(info[0]).not.toHaveProperty("handler");
    expect(info[0].inputJsonSchema).toMatchObject({ type: "object", properties: { productId: { type: "string" } } });
  });
});
