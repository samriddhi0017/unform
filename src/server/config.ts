/**
 * Runtime configuration. Everything is optional at build time and read at
 * request time; nothing here is ever sent to the browser.
 */

export type UnformModeSetting = "auto" | "local" | "connected";

export interface RuntimeConfig {
  modeSetting: UnformModeSetting;
  gemini: { apiKey: string; model: string } | null;
  sarvam: { apiKey: string; model: string; speaker: string | null } | null;
  supabase: { url: string; secretKey: string } | null;
  signingSecret: string | null;
  dataDir: string;
  isVercel: boolean;
  isProduction: boolean;
  /** Problems that make the configured mode unusable (shown on /api/health). */
  problems: string[];
}

const env = (k: string) => {
  const v = process.env[k];
  return v && v.trim() ? v.trim() : null;
};

export function getConfig(): RuntimeConfig {
  const raw = (env("UNFORM_MODE") ?? "auto").toLowerCase();
  const modeSetting: UnformModeSetting = raw === "local" || raw === "connected" ? raw : "auto";
  const problems: string[] = [];

  const geminiKey = env("GEMINI_API_KEY");
  const geminiModel = env("GEMINI_MODEL");
  if (geminiKey && !geminiModel) problems.push("GEMINI_API_KEY is set but GEMINI_MODEL is empty; Gemini disabled.");
  const gemini = modeSetting !== "local" && geminiKey && geminiModel ? { apiKey: geminiKey, model: geminiModel } : null;

  const sarvamKey = env("SARVAM_API_KEY");
  const sarvamModel = env("SARVAM_TTS_MODEL");
  if (sarvamKey && !sarvamModel) problems.push("SARVAM_API_KEY is set but SARVAM_TTS_MODEL is empty; Sarvam TTS disabled.");
  const sarvam = sarvamKey && sarvamModel ? { apiKey: sarvamKey, model: sarvamModel, speaker: env("SARVAM_SPEAKER") } : null;

  const sbUrl = env("SUPABASE_URL");
  const sbKey = env("SUPABASE_SECRET_KEY") ?? env("SUPABASE_SERVICE_ROLE_KEY");
  if ((sbUrl && !sbKey) || (!sbUrl && sbKey)) problems.push("Supabase needs both SUPABASE_URL and SUPABASE_SECRET_KEY.");
  const supabase = modeSetting !== "local" && sbUrl && sbKey ? { url: sbUrl, secretKey: sbKey } : null;

  const isVercel = !!env("VERCEL");
  const isProduction = process.env.NODE_ENV === "production";
  const signingSecret = env("SESSION_SIGNING_SECRET");
  if (signingSecret && signingSecret.length < 32) problems.push("SESSION_SIGNING_SECRET should be at least 32 characters.");

  if (modeSetting === "connected") {
    if (!gemini) problems.push("UNFORM_MODE=connected requires GEMINI_API_KEY and GEMINI_MODEL.");
    if (!supabase) problems.push("UNFORM_MODE=connected requires SUPABASE_URL and SUPABASE_SECRET_KEY.");
    if (!signingSecret) problems.push("UNFORM_MODE=connected requires SESSION_SIGNING_SECRET.");
  }
  if (isVercel && !supabase) problems.push("Running on Vercel without Supabase: sessions are in-memory and ephemeral (demo only).");
  if (isVercel && !signingSecret) problems.push("Running on Vercel without SESSION_SIGNING_SECRET: sessions break across instances.");

  return {
    modeSetting,
    gemini,
    sarvam,
    supabase,
    signingSecret,
    dataDir: env("UNFORM_DATA_DIR") ?? `${process.cwd()}/.data`,
    isVercel,
    isProduction,
    problems,
  };
}
