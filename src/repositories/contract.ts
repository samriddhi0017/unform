/**
 * Storage contract. Every adapter (Supabase, local JSON file, in-memory)
 * implements this interface; the engine never touches storage directly.
 *
 * `commit` is the single write path for a turn: it atomically
 *   1. checks the session revision equals `expectedRevision`,
 *   2. rejects/replays a duplicate (sessionId, turnId),
 *   3. writes the next state with revision + 1,
 *   4. records the turn response, and
 *   5. optionally inserts a simulated order (unique by confirmationId).
 */
import type { OrderRecord, Product, SessionRecord, SessionState, StoredTurn } from "@/src/contracts/domain";

export type StorageKind = "supabase" | "local-file" | "memory";

export interface CommitInput {
  sessionId: string;
  expectedRevision: number;
  nextState: SessionState;
  turn: { turnId: string; response: unknown };
  order?: OrderRecord;
}

export type CommitResult =
  | { ok: true; revision: number; order: OrderRecord | null; orderCreated: boolean }
  | { ok: false; reason: "conflict"; currentRevision: number }
  | { ok: false; reason: "duplicate_turn"; stored: StoredTurn }
  | { ok: false; reason: "not_found" };

export interface UnformRepository {
  readonly kind: StorageKind;
  /** True when data survives process restarts / serverless instances. */
  readonly durable: boolean;

  listProducts(): Promise<Product[]>;
  getProductsByIds(ids: string[]): Promise<Product[]>;

  createSession(id: string, state: SessionState): Promise<SessionRecord>;
  getSession(id: string): Promise<SessionRecord | null>;
  deleteSession(id: string): Promise<void>;

  getTurn(sessionId: string, turnId: string): Promise<StoredTurn | null>;
  commit(input: CommitInput): Promise<CommitResult>;

  getOrderByConfirmation(sessionId: string, confirmationId: string): Promise<OrderRecord | null>;
  listOrders(sessionId: string): Promise<OrderRecord[]>;

  health(): Promise<{ ok: boolean; detail: string }>;
}

export class StorageUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StorageUnavailableError";
  }
}
