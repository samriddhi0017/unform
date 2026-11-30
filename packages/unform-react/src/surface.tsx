"use client";

import { useCallback, useMemo, type ComponentType } from "react";
import { parseComponents, type ActionDescriptor, type UiComponent } from "@unform-ai/core";
import { useUnform } from "./provider";
import { DefaultFallback, defaultRenderers } from "./renderers";
import type { UnformComponentMap, UnformComponentProps, UnformFallbackProps } from "./types";

export interface UnformSurfaceProps {
  /** Custom renderers by component type. Checked before the defaults. */
  components?: UnformComponentMap;
  /** Renderer for components that fail validation or have an unknown type. */
  fallback?: ComponentType<UnformFallbackProps>;
  /**
   * Components to render instead of the provider's current UI. Accepts raw
   * payloads: each item is validated and invalid ones use the fallback.
   */
  ui?: readonly unknown[];
  className?: string;
}

/** Renders the current Unform UI through the component registry. Must be inside <UnformProvider>. */
export function UnformSurface({ components, fallback, ui, className }: UnformSurfaceProps) {
  const { components: current, busy, invokeAction } = useUnform();
  const parsed = useMemo(() => parseComponents([...(ui ?? current)]), [ui, current]);
  const onAction = useCallback((d: ActionDescriptor) => void invokeAction(d), [invokeAction]);
  const Fallback = fallback ?? DefaultFallback;

  return (
    <div className={className ? `unform-surface ${className}` : "unform-surface"} aria-live="polite" aria-busy={busy}>
      {parsed.map((p, i) => {
        if (!p.ok) {
          return <Fallback key={`invalid-${i}`} type={p.type} error={p.error} raw={p.raw} />;
        }
        const Renderer = (components?.[p.component.type] ?? defaultRenderers[p.component.type]) as ComponentType<
          UnformComponentProps & { component: UiComponent }
        >;
        return <Renderer key={`${p.component.id}-${i}`} component={p.component} onAction={onAction} />;
      })}
    </div>
  );
}
