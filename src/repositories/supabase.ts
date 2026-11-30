/**
 * Supabase (Postgres) repository. Server-side only: it uses the Supabase
 * secret / service_role key, which bypasses RLS, so callers must verify
 * session ownership before calling any method.
 *
 * Schema: supabase/migrations/*_init.sql. The atomic turn commit is the
 * `unform_commit` RPC (one PostgREST request = one transaction).
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  OrderRecordSchema,
  ProductSchema,
  SessionStateSchema,
  type OrderRecord,
  type Product,
  type SessionRecord,
  type SessionState,
  type StoredTurn,
} from "@/src/contracts/domain";
import {
  StorageUnavailableError,
  type CommitInput,
  type CommitResult,
  type StorageKind,
  type UnformRepository,
} from "@/src/repositories/contract";

export interface SupabaseRepositoryOptions {
  url: string;
  secretKey: string;
  /** Catalog cache lifetime. The catalog is read-only for the app. */
  productCacheMs?: number;
  /** Per-request network timeout. */
  timeoutMs?: number;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isUuid = (id: string) => UUID_RE.test(id);

const PRODUCT_COLUMNS =
  "id,brand,model,price_inr,battery_mah,rear_camera_mp,front_camera_mp,ram_gb,storage_gb,chipset,display,refresh_rate_hz,five_g,stock,performance_score,accent,is_demo";
const SESSION_COLUMNS = "id,revision,state,created_at,updated_at";
const TURN_COLUMNS = "session_id,turn_id,revision,response,created_at";
const ORDER_COLUMNS = "id,session_id,confirmation_id,reference,lines,total_inr,status,created_at";

type Row = Record<string, unknown>;
interface DbError {
  message: string;
  code?: string;
}

/** Postgres timestamptz text -> canonical ISO-8601. */
function iso(value: unknown, where: string): string {
  const d = new Date(String(value));
  if (Number.isNaN(d.getTime())) throw new StorageUnavailableError(`Supabase returned an invalid timestamp (${where})`);
  return d.toISOString();
}

function parseOrFail<T>(schema: { safeParse(v: unknown): { success: true; data: T } | { success: false } }, value: unknown, where: string): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new StorageUnavailableError(`Supabase returned an invalid ${where} row`);
  return result.data;
}

function toProduct(row: Row): Product {
  return parseOrFail(
    ProductSchema,
    {
      id: row.id,
      brand: row.brand,
      model: row.model,
      priceInr: row.price_inr,
      batteryMah: row.battery_mah,
      // numeric columns may arrive as strings depending on PostgREST settings
      rearCameraMp: Number(row.rear_camera_mp),
      frontCameraMp: Number(row.front_camera_mp),
      ramGb: row.ram_gb,
      storageGb: row.storage_gb,
      chipset: row.chipset,
      display: row.display,
      refreshRateHz: row.refresh_rate_hz,
      fiveG: row.five_g,
      stock: row.stock,
      performanceScore: row.performance_score,
      accent: row.accent,
      isDemo: row.is_demo,
    },
    "product",
  );
}

function toSession(row: Row): SessionRecord {
  return {
    id: String(row.id),
    revision: Number(row.revision),
    state: parseOrFail(SessionStateSchema, row.state, "session state"),
    createdAt: iso(row.created_at, "session.created_at"),
    updatedAt: iso(row.updated_at, "session.updated_at"),
  };
}

function toTurn(row: Row): StoredTurn {
  return {
    sessionId: String(row.session_id),
    turnId: String(row.turn_id),
    revision: Number(row.revision),
    response: row.response,
    createdAt: iso(row.created_at, "turn.created_at"),
  };
}

function toOrder(row: Row): OrderRecord {
  return parseOrFail(
    OrderRecordSchema,
    {
      id: row.id,
      sessionId: row.session_id,
      confirmationId: row.confirmation_id,
      reference: row.reference,
      lines: row.lines,
      totalInr: row.total_inr,
      status: row.status,
      createdAt: iso(row.created_at, "order.created_at"),
    },
    "order",
  );
}

export class SupabaseRepository implements UnformRepository {
  readonly kind: StorageKind = "supabase";
  readonly durable = true;

  private readonly client: SupabaseClient;
  private readonly productCacheMs: number;
  private productCache: { at: number; products: Product[] } | null = null;
  private productLoad: Promise<Product[]> | null = null;

  constructor({ url, secretKey, productCacheMs = 60_000, timeoutMs = 8_000 }: SupabaseRepositoryOptions) {
    if (!url || !secretKey) throw new StorageUnavailableError("Supabase URL and secret key are required");
    this.productCacheMs = productCacheMs;
    this.client = createClient(url, secretKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: {
        fetch: (input, init) => fetch(input, { ...init, signal: init?.signal ?? AbortSignal.timeout(timeoutMs) }),
      },
    });
  }

  /** Never include request details (headers carry the key) in errors. */
  private fail(op: string, error: DbError): never {
    const code = error.code ? ` [${error.code}]` : "";
    throw new StorageUnavailableError(`Supabase ${op} failed${code}: ${error.message}`);
  }

  /** supabase-js returns most failures as `{ error }`, but fetch-level failures can still throw. */
  private async run<T extends { error: DbError | null }>(op: string, query: PromiseLike<T>): Promise<T> {
    let result: T;
    try {
      result = await query;
    } catch (err) {
      throw new StorageUnavailableError(`Supabase ${op} failed: ${err instanceof Error ? err.message : "network error"}`);
    }
    if (result.error) this.fail(op, result.error);
    return result;
  }

  /* ----------------------------- catalog ----------------------------- */

  async listProducts(): Promise<Product[]> {
    const cached = this.productCache;
    if (cached && Date.now() - cached.at < this.productCacheMs) return cached.products;
    if (!this.productLoad) {
      this.productLoad = (async () => {
        const { data } = await this.run(
          "listProducts",
          this.client.from("products").select(PRODUCT_COLUMNS).order("id", { ascending: true }),
        );
        const products = ((data ?? []) as Row[]).map(toProduct);
        this.productCache = { at: Date.now(), products };
        return products;
      })().finally(() => {
        this.productLoad = null;
      });
    }
    return this.productLoad;
  }

  /** Returns products in the requested order; unknown IDs are omitted. */
  async getProductsByIds(ids: string[]): Promise<Product[]> {
    if (ids.length === 0) return [];
    const byId = new Map((await this.listProducts()).map((p) => [p.id, p]));
    return ids.flatMap((id) => {
      const p = byId.get(id);
      return p ? [p] : [];
    });
  }

  /* ----------------------------- sessions ---------------------------- */

  async createSession(id: string, state: SessionState): Promise<SessionRecord> {
    if (!isUuid(id)) throw new Error("Supabase session IDs must be UUIDs");
    const valid = SessionStateSchema.parse(state);
    const { data } = await this.run(
      "createSession",
      this.client.from("sessions").insert({ id, revision: 0, state: valid }).select(SESSION_COLUMNS).single(),
    );
    return toSession(data as Row);
  }

  async getSession(id: string): Promise<SessionRecord | null> {
    if (!isUuid(id)) return null;
    const { data } = await this.run(
      "getSession",
      this.client.from("sessions").select(SESSION_COLUMNS).eq("id", id).maybeSingle(),
    );
    return data ? toSession(data as Row) : null;
  }

  /** Cascades to the session's turns and simulated orders. */
  async deleteSession(id: string): Promise<void> {
    if (!isUuid(id)) return;
    await this.run("deleteSession", this.client.from("sessions").delete().eq("id", id));
  }

  /* ------------------------------ turns ------------------------------ */

  async getTurn(sessionId: string, turnId: string): Promise<StoredTurn | null> {
    if (!isUuid(sessionId)) return null;
    const { data } = await this.run(
      "getTurn",
      this.client.from("turns").select(TURN_COLUMNS).eq("session_id", sessionId).eq("turn_id", turnId).maybeSingle(),
    );
    return data ? toTurn(data as Row) : null;
  }

  async commit(input: CommitInput): Promise<CommitResult> {
    const { sessionId, expectedRevision, nextState, turn, order } = input;
    if (!isUuid(sessionId)) return { ok: false, reason: "not_found" };
    const state = SessionStateSchema.parse(nextState);
    const orderPayload = order ? OrderRecordSchema.parse({ ...order, sessionId }) : null;

    const { data } = await this.run(
      "commit",
      this.client.rpc("unform_commit", {
        p_session_id: sessionId,
        p_expected_revision: expectedRevision,
        p_state: state,
        p_turn_id: turn.turnId,
        p_response: turn.response ?? null,
        p_order: orderPayload,
      }),
    );

    const r = (data ?? {}) as Row;
    switch (r.status) {
      case "ok":
        return {
          ok: true,
          revision: Number(r.revision),
          order: r.order ? toOrder(r.order as Row) : null,
          orderCreated: r.order_created === true,
        };
      case "conflict":
        return { ok: false, reason: "conflict", currentRevision: Number(r.current_revision) };
      case "duplicate_turn":
        return {
          ok: false,
          reason: "duplicate_turn",
          stored: {
            sessionId,
            turnId: turn.turnId,
            revision: Number(r.revision),
            response: r.response,
            createdAt: iso(r.created_at, "turn.created_at"),
          },
        };
      case "not_found":
        return { ok: false, reason: "not_found" };
      default:
        throw new StorageUnavailableError("Supabase commit returned an unexpected result");
    }
  }

  /* ------------------------------ orders ----------------------------- */

  async getOrderByConfirmation(sessionId: string, confirmationId: string): Promise<OrderRecord | null> {
    if (!isUuid(sessionId)) return null;
    const { data } = await this.run(
      "getOrderByConfirmation",
      this.client
        .from("orders")
        .select(ORDER_COLUMNS)
        .eq("session_id", sessionId)
        .eq("confirmation_id", confirmationId)
        .maybeSingle(),
    );
    return data ? toOrder(data as Row) : null;
  }

  async listOrders(sessionId: string): Promise<OrderRecord[]> {
    if (!isUuid(sessionId)) return [];
    const { data } = await this.run(
      "listOrders",
      this.client
        .from("orders")
        .select(ORDER_COLUMNS)
        .eq("session_id", sessionId)
        .order("created_at", { ascending: true })
        .order("id", { ascending: true }),
    );
    return ((data ?? []) as Row[]).map(toOrder);
  }

  /* ------------------------------ health ----------------------------- */

  async health(): Promise<{ ok: boolean; detail: string }> {
    try {
      await this.run("health", this.client.from("products").select("id").limit(1));
      return { ok: true, detail: "supabase reachable" };
    } catch (err) {
      return { ok: false, detail: err instanceof Error ? err.message : "supabase unreachable" };
    }
  }
}
