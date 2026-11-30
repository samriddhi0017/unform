"use client";
/**
 * Draws a recorded `ui` payload with the app's real renderers. The tree is
 * inert: these are replays, so nothing can be clicked or focused, and no
 * request is ever sent (the provider never starts a session).
 */
import { UnformProvider, UnformSurface } from "@unform-ai/react";
import clsx from "clsx";
import { useId, type ReactNode } from "react";
import { LayoutGroup } from "motion/react";
import { SafeFallback, unformComponents } from "@/src/components/unform/renderers";
import type { RecordedComponent } from "./recorded";

/** One provider for every replay on the page. autoStart=false: no network calls. */
export function ReplayProvider({ children }: { children: ReactNode }) {
  return <UnformProvider autoStart={false}>{children}</UnformProvider>;
}

export function RecordedSurface({ ui, className, label, group }: { ui: readonly RecordedComponent[]; className?: string; label: string; group?: string }) {
  // The renderers give each phone a layoutId so it morphs between layouts. Several
  // replays on one page must not share those ids, so each gets its own LayoutGroup.
  const id = useId();
  return (
    <div role="img" aria-label={label} className={clsx("pointer-events-none select-none", className)}>
      <div inert aria-hidden className="@container">
        <LayoutGroup id={group ?? id}>
          <UnformSurface ui={ui} components={unformComponents} fallback={SafeFallback} />
        </LayoutGroup>
      </div>
    </div>
  );
}

/** Browser-window chrome around a replayed surface, with a soft fade at the bottom. */
export function WindowFrame({
  children,
  caption,
  className,
  bodyClassName,
}: {
  children: ReactNode;
  caption?: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <div className={clsx("flex flex-col overflow-hidden rounded-[22px] border border-line bg-porcelain shadow-[0_1px_0_rgba(21,20,26,0.04),0_24px_60px_-32px_rgba(21,20,26,0.35)]", className)}>
      <div className="flex items-center gap-3 border-b border-line bg-paper/80 px-4 py-2.5">
        <span className="flex gap-1.5" aria-hidden>
          <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
          <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
          <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
        </span>
        <div className="min-w-0 flex-1 truncate text-center font-mono text-[11px] text-subtle">{caption}</div>
        <span className="w-9" aria-hidden />
      </div>
      <div className={clsx("relative min-h-0 flex-1 overflow-hidden", bodyClassName)}>
        {children}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-porcelain to-transparent" aria-hidden />
      </div>
    </div>
  );
}
