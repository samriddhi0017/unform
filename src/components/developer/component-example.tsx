"use client";
/**
 * A recorded component payload next to what the app's real renderers draw
 * from it. Rendering goes through <UnformSurface ui={[payload]}> inside a
 * provider that never starts a session; the preview is inert, so no action
 * can be sent from here.
 */
import { useState, useSyncExternalStore } from "react";
import clsx from "clsx";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { UnformProvider, UnformSurface } from "@unform-ai/react";
import { SafeFallback, unformComponents } from "@/src/components/unform/renderers";
import { Skeleton } from "@/components/ui/skeleton";
import { CodeBlock, json } from "./code-block";

export interface ExampleVariant {
  id: string;
  label: string;
  /** The utterance that produced this payload. */
  transcript: string;
  /** e.g. "hinglish-journey · turn 3 · revision 3". */
  source: string;
  /** What changed for this variant, in one line. */
  hint?: string;
  payload: unknown;
}

const noop = () => () => {};

function Preview({ payload }: { payload: unknown }) {
  // Client-only render: avoids hydration differences (dates, locales) in renderers.
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  if (!mounted) return <Skeleton className="h-64 w-full rounded-xl" />;
  return (
    <UnformProvider autoStart={false}>
      <div inert className="select-none xl:[&_ol]:grid-cols-1">
        <UnformSurface ui={[payload]} components={unformComponents} fallback={SafeFallback} />
      </div>
    </UnformProvider>
  );
}

export function ComponentExample({ variants, label }: { variants: ExampleVariant[]; label: string }) {
  const [activeId, setActiveId] = useState(variants[0]?.id);
  const reduce = useReducedMotion();
  const active = variants.find((v) => v.id === activeId) ?? variants[0];
  if (!active) return null;
  return (
    <figure className="mt-6 overflow-hidden rounded-2xl border border-line bg-paper shadow-[0_1px_2px_rgba(20,19,24,0.04),0_12px_32px_-20px_rgba(20,19,24,0.16)]" aria-label={label}>
      <div className="flex flex-col gap-3 border-b border-line px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        {variants.length > 1 ? (
          <div role="tablist" aria-label={`${label} variants`} className="flex flex-wrap gap-1 rounded-lg bg-porcelain p-[3px]">
            {variants.map((v) => (
              <button
                key={v.id}
                role="tab"
                type="button"
                aria-selected={v.id === active.id}
                onClick={() => setActiveId(v.id)}
                className={clsx(
                  "relative min-h-8 rounded-md px-3 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-brand",
                  v.id === active.id ? "text-ink" : "text-subtle hover:text-ink",
                )}
              >
                {v.id === active.id && (
                  <motion.span layoutId={`${label}-tab`} className="absolute inset-0 rounded-md bg-paper shadow-[0_0_0_1px_var(--color-line),0_1px_2px_rgba(20,19,24,0.08)]" transition={{ type: "spring", stiffness: 500, damping: 40 }} aria-hidden />
                )}
                <span className="relative">{v.label}</span>
              </button>
            ))}
          </div>
        ) : (
          <p className="text-[13px] font-medium text-ink">{active.label}</p>
        )}
        <p className="font-mono text-[11px] text-subtle">{active.source}</p>
      </div>
      <div className="border-b border-line bg-porcelain/60 px-4 py-3">
        <p className="text-[13.5px] leading-relaxed text-ink">
          <span className="mr-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-subtle">Said</span>“{active.transcript}”
        </p>
        {active.hint && <p className="mt-1 text-[12.5px] text-ink-2">{active.hint}</p>}
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className="min-w-0 border-b border-line xl:border-b-0 xl:border-r">
          <p className="px-4 pt-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-subtle">Rendered · interactions disabled</p>
          <div className="max-h-[38rem] overflow-auto p-4">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={active.id}
                initial={reduce ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduce ? undefined : { opacity: 0, y: -4 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              >
                <Preview payload={active.payload} />
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
        <div className="min-w-0 p-3">
          <CodeBlock code={json(active.payload)} title={`ui[] item · ${String((active.payload as { type?: unknown }).type)}`} lang="json" maxHeight="max-h-[36rem]" className="rounded-lg" />
        </div>
      </div>
    </figure>
  );
}
