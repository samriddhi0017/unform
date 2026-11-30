/**
 * Local repository used for keyless mode.
 *  - "local-file": JSON document in a mounted volume (Docker / local dev).
 *    Writes are serialized through a single promise chain and written
 *    atomically (temp file + rename). Single-process only.
 *  - "memory": same logic without disk; ephemeral (clearly labelled).
 * Catalog comes from the seeded fixture, identical to the Supabase seed.
 */
import { promises as fs } from "node:fs";
import path from "node:path";
import catalogFixture from "@/fixtures/products.json";
import { ProductSchema, SessionStateSchema, type OrderRecord, type Product, type SessionRecord, type SessionState, type StoredTurn } from "@/src/contracts/domain";
import type { CommitInput, CommitResult, UnformRepository } from "./contract";
import { StorageUnavailableError } from "./contract";

interface StoreDoc {
  version: 1;
  sessions: Record<string, SessionRecord>;
  turns: Record<string, Record<string, StoredTurn>>;
  orders: Record<string, OrderRecord>;
}

const MAX_TURNS_PER_SESSION = 40;
const MAX_SESSIONS = 5000;

let cachedCatalog: Product[] | null = null;
export function loadCatalogFixture(): Product[] {
  if (!cachedCatalog) cachedCatalog = (catalogFixture as { products: unknown[] }).products.map((p) => ProductSchema.parse(p));
  return cachedCatalog;
}

export class JsonStoreRepository implements UnformRepository {
  readonly kind: "local-file" | "memory";
  readonly durable: boolean;
  private doc: StoreDoc | null = null;
  private chain: Promise<unknown> = Promise.resolve();
  private readonly file: string | null;

  constructor(opts: { dataDir?: string } = {}) {
    this.file = opts.dataDir ? path.join(opts.dataDir, "unform-store.json") : null;
    this.kind = this.file ? "local-file" : "memory";
    this.durable = !!this.file;
  }

  private async load(): Promise<StoreDoc> {
    if (this.doc) return this.doc;
    const empty: StoreDoc = { version: 1, sessions: {}, turns: {}, orders: {} };
    if (!this.file) return (this.doc = empty);
    try {
      const text = await fs.readFile(this.file, "utf8");
      const parsed = JSON.parse(text) as StoreDoc;
      this.doc = parsed && parsed.version === 1 ? parsed : empty;
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") this.doc = empty;
      else throw new StorageUnavailableError(`Cannot read local store: ${(err as Error).message}`);
    }
    return this.doc!;
  }

  private async persist(): Promise<void> {
    if (!this.file || !this.doc) return;
    try {
      await fs.mkdir(path.dirname(this.file), { recursive: true });
      const tmp = `${this.file}.${process.pid}.${Date.now()}.tmp`;
      await fs.writeFile(tmp, JSON.stringify(this.doc), "utf8");
      await fs.rename(tmp, this.file);
    } catch (err) {
      throw new StorageUnavailableError(`Cannot write local store: ${(err as Error).message}`);
    }
  }

  /** Serialize all mutations so read-check-write is atomic within the process. */
  private exclusive<T>(fn: (doc: StoreDoc) => Promise<T> | T): Promise<T> {
    const run = this.chain.then(async () => fn(await this.load()));
    this.chain = run.catch(() => undefined);
    return run;
  }

  async listProducts() {
    return loadCatalogFixture();
  }

  async getProductsByIds(ids: string[]) {
    const set = new Set(ids);
    return loadCatalogFixture().filter((p) => set.has(p.id));
  }

  createSession(id: string, state: SessionState) {
    return this.exclusive(async (doc) => {
      const now = new Date().toISOString();
      const rec: SessionRecord = { id, revision: 0, state, createdAt: now, updatedAt: now };
      doc.sessions[id] = rec;
      this.evict(doc);
      await this.persist();
      return structuredClone(rec);
    });
  }

  async getSession(id: string) {
    const doc = await this.load();
    const rec = doc.sessions[id];
    if (!rec) return null;
    const state = SessionStateSchema.safeParse(rec.state);
    if (!state.success) return null;
    return structuredClone({ ...rec, state: state.data });
  }

  deleteSession(id: string) {
    return this.exclusive(async (doc) => {
      delete doc.sessions[id];
      delete doc.turns[id];
      for (const [k, o] of Object.entries(doc.orders)) if (o.sessionId === id) delete doc.orders[k];
      await this.persist();
    });
  }

  async getTurn(sessionId: string, turnId: string) {
    const doc = await this.load();
    return doc.turns[sessionId]?.[turnId] ?? null;
  }

  commit(input: CommitInput): Promise<CommitResult> {
    return this.exclusive(async (doc) => {
      const rec = doc.sessions[input.sessionId];
      if (!rec) return { ok: false, reason: "not_found" } as const;
      const existing = doc.turns[input.sessionId]?.[input.turn.turnId];
      if (existing) return { ok: false, reason: "duplicate_turn", stored: existing } as const;
      if (rec.revision !== input.expectedRevision) return { ok: false, reason: "conflict", currentRevision: rec.revision } as const;

      let order: OrderRecord | null = null;
      let orderCreated = false;
      if (input.order) {
        const prior = doc.orders[input.order.confirmationId];
        if (prior) order = prior;
        else {
          doc.orders[input.order.confirmationId] = input.order;
          order = input.order;
          orderCreated = true;
        }
      }
      const now = new Date().toISOString();
      rec.revision += 1;
      rec.state = input.nextState;
      rec.updatedAt = now;
      const turns = (doc.turns[input.sessionId] ??= {});
      turns[input.turn.turnId] = { sessionId: input.sessionId, turnId: input.turn.turnId, revision: rec.revision, response: input.turn.response, createdAt: now };
      const keys = Object.keys(turns);
      if (keys.length > MAX_TURNS_PER_SESSION) {
        keys.sort((a, b) => turns[a].createdAt.localeCompare(turns[b].createdAt)).slice(0, keys.length - MAX_TURNS_PER_SESSION).forEach((k) => delete turns[k]);
      }
      await this.persist();
      return { ok: true, revision: rec.revision, order, orderCreated } as const;
    });
  }

  async getOrderByConfirmation(sessionId: string, confirmationId: string) {
    const doc = await this.load();
    const o = doc.orders[confirmationId];
    return o && o.sessionId === sessionId ? o : null;
  }

  async listOrders(sessionId: string) {
    const doc = await this.load();
    return Object.values(doc.orders).filter((o) => o.sessionId === sessionId).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async health() {
    try {
      await this.load();
      if (this.file) {
        await fs.mkdir(path.dirname(this.file), { recursive: true });
        await fs.access(path.dirname(this.file), (await import("node:fs")).constants.W_OK);
      }
      return { ok: true, detail: this.file ? `local file store at ${path.basename(path.dirname(this.file))}/` : "in-memory (ephemeral)" };
    } catch (err) {
      return { ok: false, detail: (err as Error).message };
    }
  }

  private evict(doc: StoreDoc) {
    const ids = Object.keys(doc.sessions);
    if (ids.length <= MAX_SESSIONS) return;
    ids
      .sort((a, b) => doc.sessions[a].updatedAt.localeCompare(doc.sessions[b].updatedAt))
      .slice(0, ids.length - MAX_SESSIONS)
      .forEach((id) => {
        delete doc.sessions[id];
        delete doc.turns[id];
      });
  }
}
