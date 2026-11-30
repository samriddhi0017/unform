/**
 * Signed, short-lived session tokens. The session id is an opaque random
 * UUID; possession of a valid signature over it is what authorizes access.
 * Client-supplied ids are never trusted on their own.
 */
import { createHmac, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import type { RuntimeConfig } from "./config";

export const SESSION_COOKIE = "unform_session";
export const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7;

let generatedSecret: string | null = null;
let secretSource: "env" | "volume" | "ephemeral" = "ephemeral";

export async function getSigningSecret(cfg: RuntimeConfig): Promise<string> {
  if (cfg.signingSecret) {
    secretSource = "env";
    return cfg.signingSecret;
  }
  if (generatedSecret) return generatedSecret;
  if (!cfg.isVercel) {
    // Local/Docker only: generate once and keep it in the data volume.
    const file = path.join(cfg.dataDir, "signing-secret");
    try {
      generatedSecret = (await fs.readFile(file, "utf8")).trim();
      if (generatedSecret.length >= 32) {
        secretSource = "volume";
        return generatedSecret;
      }
    } catch {
      /* create below */
    }
    generatedSecret = randomBytes(32).toString("hex");
    try {
      await fs.mkdir(cfg.dataDir, { recursive: true });
      await fs.writeFile(file, generatedSecret, { mode: 0o600 });
      secretSource = "volume";
    } catch {
      secretSource = "ephemeral";
    }
    return generatedSecret;
  }
  generatedSecret = randomBytes(32).toString("hex");
  secretSource = "ephemeral";
  return generatedSecret;
}

export function signingSecretSource() {
  return secretSource;
}

export function newSessionId(): string {
  return randomUUID();
}

function sign(secret: string, payload: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

export function issueToken(secret: string, sessionId: string, nowSec = Math.floor(Date.now() / 1000)): string {
  const exp = nowSec + TOKEN_TTL_SECONDS;
  const payload = `v1.${sessionId}.${exp}`;
  return `${payload}.${sign(secret, payload)}`;
}

export function verifyToken(secret: string, token: string | null | undefined, nowSec = Math.floor(Date.now() / 1000)): string | null {
  if (!token || token.length > 300) return null;
  const parts = token.split(".");
  if (parts.length !== 4 || parts[0] !== "v1") return null;
  const [, sid, expStr, sig] = parts;
  if (!/^[0-9a-f-]{36}$/.test(sid) || !/^\d{1,12}$/.test(expStr)) return null;
  if (Number(expStr) < nowSec) return null;
  const expected = sign(secret, `v1.${sid}.${expStr}`);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return sid;
}
