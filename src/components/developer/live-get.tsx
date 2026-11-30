"use client";
/** Sends one real GET request on click and shows the exact response (tokens redacted). */
import { useState } from "react";
import { Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CodeBlock, json } from "./code-block";
import { redact } from "./recorder";

type Result = { status: number | null; ms: number; body: unknown };

export function LiveGet({ path, note }: { path: string; note?: string }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const run = async () => {
    setBusy(true);
    const t0 = performance.now();
    try {
      const res = await fetch(path, { cache: "no-store", headers: { accept: "application/json" } });
      const text = await res.text();
      let body: unknown = text;
      try {
        body = JSON.parse(text);
      } catch {
        /* keep text */
      }
      setResult({ status: res.status, ms: Math.round(performance.now() - t0), body: redact(body) });
    } catch (err) {
      setResult({ status: null, ms: Math.round(performance.now() - t0), body: { failure: err instanceof Error ? err.message : String(err) } });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="outline" size="sm" onClick={() => void run()} disabled={busy}>
          <Play aria-hidden /> {busy ? "Requesting…" : `Send GET ${path}`}
        </Button>
        {note && <span className="text-[12.5px] text-subtle">{note}</span>}
      </div>
      {result && (
        <CodeBlock
          code={json(result.body)}
          title={`GET ${path} · ${result.status ?? "network error"} · ${result.ms} ms · live response${path === "/api/session" ? ", sessionToken redacted" : ""}`}
          lang="json"
          className="mt-3"
          maxHeight="max-h-96"
        />
      )}
    </div>
  );
}
