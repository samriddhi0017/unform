"use client";
import { useState } from "react";
import clsx from "clsx";
import { Check, Copy } from "lucide-react";

/** Copy-to-clipboard button. Text only; nothing is executed. */
export function CopyButton({ text, label = "Copy", className }: { text: string; label?: string; className?: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard
          .writeText(text)
          .then(() => setState("copied"))
          .catch(() => setState("failed"))
          .finally(() => setTimeout(() => setState("idle"), 1600));
      }}
      className={clsx("inline-flex min-h-8 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium text-ink-2 hover:bg-black/5", className)}
    >
      {state === "copied" ? <Check size={13} aria-hidden /> : <Copy size={13} aria-hidden />}
      <span aria-live="polite">{state === "copied" ? "Copied" : state === "failed" ? "Copy failed" : label}</span>
    </button>
  );
}

/** Plain-text code block (React-escaped <pre><code>), with a copy button. */
export function CodeBlock({ code, title, className, maxHeight = true }: { code: string; title?: string; className?: string; maxHeight?: boolean }) {
  return (
    <div className={clsx("overflow-hidden rounded-2xl border border-line bg-[#16151c] text-white", className)}>
      <div className="flex items-center justify-between gap-2 border-b border-white/10 py-1 pl-4 pr-1.5">
        <span className="truncate font-mono text-[11px] text-white/60">{title ?? ""}</span>
        <CopyButton text={code} className="text-white/80 hover:bg-white/10" />
      </div>
      <pre className={clsx("overflow-auto px-4 py-3 font-mono text-[12.5px] leading-relaxed", maxHeight && "max-h-[28rem]")} tabIndex={0}>
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function json(value: unknown): string {
  return JSON.stringify(value, null, 2) ?? "undefined";
}
