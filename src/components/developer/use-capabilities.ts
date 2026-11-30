"use client";
import { useEffect, useState } from "react";
import type { ActionInfo, Capabilities } from "@unform-ai/core";

/** Body of GET /api/capabilities. */
export interface CapabilitiesDoc {
  protocolVersion: number;
  componentTypes: string[];
  capabilities: Capabilities;
  actions: ActionInfo[];
  endpoints: { method: string; path: string; description: string }[];
}

export type CapabilitiesLoad = { status: "loading" } | { status: "ok"; doc: CapabilitiesDoc } | { status: "error"; message: string };

let pending: Promise<CapabilitiesDoc> | null = null;

function load(): Promise<CapabilitiesDoc> {
  pending ??= fetch("/api/capabilities", { cache: "no-store" }).then(async (res) => {
    const body = (await res.json()) as CapabilitiesDoc & { error?: { message: string } };
    if (!res.ok || !Array.isArray(body.actions)) throw new Error(body.error?.message ?? `HTTP ${res.status}`);
    return body;
  });
  pending.catch(() => {
    pending = null;
  });
  return pending;
}

/** Live GET /api/capabilities, fetched once per page load and shared. */
export function useCapabilities(): CapabilitiesLoad {
  const [state, setState] = useState<CapabilitiesLoad>({ status: "loading" });
  useEffect(() => {
    let alive = true;
    load()
      .then((doc) => alive && setState({ status: "ok", doc }))
      .catch((err: unknown) => alive && setState({ status: "error", message: err instanceof Error ? err.message : String(err) }));
    return () => {
      alive = false;
    };
  }, []);
  return state;
}
