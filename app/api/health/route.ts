import { getConfig } from "@/src/server/config";
import { getRepository } from "@/src/repositories";
import { signingSecretSource, getSigningSecret } from "@/src/server/session-token";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Liveness + configuration status. Never includes secret values. */
export async function GET() {
  const cfg = getConfig();
  let storage = { kind: "unknown", ok: false, detail: "not initialised", durable: false };
  try {
    const repo = await getRepository(cfg);
    const h = await repo.health();
    storage = { kind: repo.kind, ok: h.ok, detail: h.detail, durable: repo.durable };
  } catch (err) {
    storage = { kind: cfg.supabase ? "supabase" : "local", ok: false, detail: (err as Error).message.slice(0, 200), durable: false };
  }
  await getSigningSecret(cfg).catch(() => null);
  const mode = cfg.gemini && cfg.supabase ? "connected" : "local";
  const body = {
    status: storage.ok ? "ok" : "degraded",
    mode,
    modeSetting: cfg.modeSetting,
    inference: cfg.gemini ? { provider: "gemini", model: cfg.gemini.model } : { provider: "rules" },
    tts: cfg.sarvam ? { provider: "sarvam", model: cfg.sarvam.model, speaker: cfg.sarvam.speaker } : { provider: "none" },
    storage,
    sessionSigning: signingSecretSource(),
    problems: cfg.problems,
    time: new Date().toISOString(),
  };
  return Response.json(body, { status: storage.ok ? 200 : 503, headers: { "cache-control": "no-store" } });
}
