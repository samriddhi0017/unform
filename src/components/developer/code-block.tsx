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
      className={clsx(
        "inline-flex min-h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-ink-2 transition-colors hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-brand",
        className,
      )}
    >
      {state === "copied" ? <Check size={13} aria-hidden /> : <Copy size={13} aria-hidden />}
      <span aria-live="polite">{state === "copied" ? "Copied" : state === "failed" ? "Copy failed" : label}</span>
    </button>
  );
}

/** Plain-text code block (React-escaped <pre><code>), with a copy button. */
export function CodeBlock({
  code,
  title,
  lang,
  className,
  maxHeight = true,
}: {
  code: string;
  title?: string;
  lang?: string;
  className?: string;
  /** true: cap at 28rem; a string: a Tailwind max-height class; false: no cap. */
  maxHeight?: boolean | string;
}) {
  return (
    <div className={clsx("group/code overflow-hidden rounded-xl border border-black/80 bg-[#141318] text-white shadow-[0_1px_0_rgba(255,255,255,0.04)_inset]", className)}>
      <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] bg-white/[0.02] py-1 pl-4 pr-1.5">
        <span className="flex min-w-0 items-center gap-2 font-mono text-[11px] text-white/55">
          {lang && <span className="rounded bg-white/[0.08] px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-white/70">{lang}</span>}
          <span className="truncate">{title ?? ""}</span>
        </span>
        <CopyButton text={code} className="text-white/75 hover:bg-white/10 hover:text-white" />
      </div>
      <pre
        className={clsx(
          "overflow-auto px-4 py-3.5 font-mono text-[12.5px] leading-[1.7] text-[#e8e6f0] [scrollbar-color:rgba(255,255,255,0.2)_transparent]",
          maxHeight === true ? "max-h-[28rem]" : typeof maxHeight === "string" ? maxHeight : undefined,
        )}
        tabIndex={0}
      >
        <code>{code}</code>
      </pre>
    </div>
  );
}

export { json } from "./json";
