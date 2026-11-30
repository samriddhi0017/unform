import type { RuntimeConfig } from "@/src/server/config";
import type { UnformRepository } from "./contract";
import { JsonStoreRepository } from "./json-store";

let instance: { key: string; repo: UnformRepository } | null = null;

/**
 * Choose the storage adapter. Never silently falls back from Supabase to
 * local storage: if Supabase is configured, it is used (and errors surface).
 */
export async function getRepository(cfg: RuntimeConfig): Promise<UnformRepository> {
  const key = cfg.supabase ? `supabase:${cfg.supabase.url}` : cfg.isVercel ? "memory" : `file:${cfg.dataDir}`;
  if (instance && instance.key === key) return instance.repo;
  let repo: UnformRepository;
  if (cfg.supabase) {
    const { SupabaseRepository } = await import("./supabase");
    repo = new SupabaseRepository({ url: cfg.supabase.url, secretKey: cfg.supabase.secretKey });
  } else if (cfg.isVercel) {
    // Serverless filesystem is not persistent: use explicit, labelled in-memory mode.
    repo = new JsonStoreRepository();
  } else {
    repo = new JsonStoreRepository({ dataDir: cfg.dataDir });
  }
  instance = { key, repo };
  return repo;
}
