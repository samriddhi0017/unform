/**
 * Server-side typed action registry. Framework-independent: the host
 * application registers actions with a Zod input schema and a handler;
 * the engine only ever dispatches registered, validated actions.
 */
import { z } from "zod";
import type { ActionInfo } from "./protocol";

export type ActionPermission = "read" | "session_write" | "order_commit";

export interface ActionDefinition<Ctx, Schema extends z.ZodType, Result> {
  name: string;
  description: string;
  input: Schema;
  permission: ActionPermission;
  /** If true, the action may only run against an explicit pending confirmation. */
  requiresConfirmation: boolean;
  /** If true, UI component events may invoke this action directly. */
  exposedToUi: boolean;
  handler: (ctx: Ctx, input: z.infer<Schema>) => Promise<Result> | Result;
}

export type AnyActionDefinition<Ctx, Result> = ActionDefinition<Ctx, z.ZodType, Result>;

export type DispatchResult<Result> =
  | { ok: true; result: Result }
  | { ok: false; code: "unknown_action" | "invalid_input" | "action_denied"; message: string };

export interface ActionRegistry<Ctx, Result> {
  register<S extends z.ZodType>(def: ActionDefinition<Ctx, S, Result>): void;
  has(name: string): boolean;
  get(name: string): AnyActionDefinition<Ctx, Result> | undefined;
  list(): ActionInfo[];
  dispatch(
    name: string,
    rawInput: unknown,
    ctx: Ctx,
    opts?: { origin: "ui" | "engine" },
  ): Promise<DispatchResult<Result>>;
}

export function createActionRegistry<Ctx, Result>(): ActionRegistry<Ctx, Result> {
  const actions = new Map<string, AnyActionDefinition<Ctx, Result>>();

  return {
    register(def) {
      if (!/^[a-z][a-z0-9_]{1,63}$/.test(def.name)) {
        throw new Error(`Invalid action name: ${def.name}`);
      }
      if (actions.has(def.name)) throw new Error(`Action already registered: ${def.name}`);
      actions.set(def.name, def as unknown as AnyActionDefinition<Ctx, Result>);
    },
    has: (name) => actions.has(name),
    get: (name) => actions.get(name),
    list() {
      return [...actions.values()].map((a) => ({
        name: a.name,
        description: a.description,
        permission: a.permission,
        requiresConfirmation: a.requiresConfirmation,
        exposedToUi: a.exposedToUi,
        inputJsonSchema: safeJsonSchema(a.input),
      }));
    },
    async dispatch(name, rawInput, ctx, opts = { origin: "engine" }) {
      const def = actions.get(name);
      if (!def) return { ok: false, code: "unknown_action", message: `Unknown action "${name}"` };
      if (opts.origin === "ui" && !def.exposedToUi) {
        return { ok: false, code: "action_denied", message: `Action "${name}" cannot be invoked from UI` };
      }
      const parsed = def.input.safeParse(rawInput ?? {});
      if (!parsed.success) {
        return {
          ok: false,
          code: "invalid_input",
          message: parsed.error.issues.map((i) => `${i.path.join(".") || "input"}: ${i.message}`).join("; "),
        };
      }
      const result = await def.handler(ctx, parsed.data);
      return { ok: true, result };
    },
  };
}

function safeJsonSchema(schema: z.ZodType): unknown {
  try {
    return z.toJSONSchema(schema, { io: "input", unrepresentable: "any" });
  } catch {
    return { description: "schema not representable as JSON Schema" };
  }
}
