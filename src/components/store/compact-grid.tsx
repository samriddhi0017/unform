"use client";
/**
 * Narrow-panel renderer for `product_grid`, swapped in through UnformSurface's
 * custom component mapping. The app's default grid uses viewport breakpoints
 * and gets too cramped inside the store's side panel.
 */
import { useUnform, type UnformComponentMap, type UnformComponentProps } from "@unform-ai/react";
import { ProductTile, unformComponents } from "@/src/components/unform/renderers";
import { Button, Pill } from "@/src/components/unform/ui";

function CompactProductGrid({ component, onAction }: UnformComponentProps<"product_grid">) {
  const { busy } = useUnform();
  const { props } = component;
  return (
    <section aria-labelledby={`${component.id}-title`} className="space-y-3">
      <header className="space-y-2">
        <h2 id={`${component.id}-title`} className="font-display text-xl font-semibold leading-tight">
          {props.title}
        </h2>
        {props.subtitle && <p className="text-sm text-subtle">{props.subtitle}</p>}
        {component.actions.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {component.actions.map((a) => (
              <Button key={a.id} size="sm" variant={a.style === "primary" ? "primary" : a.style === "danger" ? "danger" : "secondary"} disabled={busy} onClick={() => onAction(a)}>
                {a.label}
              </Button>
            ))}
          </div>
        )}
      </header>
      {props.filters.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label="Active filters">
          {props.filters.map((f) => (
            <li key={f.key}>
              <Pill tone={f.key.startsWith("exclude") ? "danger" : f.key.startsWith("priority") ? "accent" : "neutral"}>{f.label}</Pill>
            </li>
          ))}
        </ul>
      )}
      {props.products.length > 0 && (
        <ol className="grid grid-cols-1 gap-3" aria-label="Results in order">
          {props.products.map((p) => (
            <li key={p.id}>
              <ProductTile p={p} actions={props.productActions[p.id] ?? []} onAction={onAction} busy={busy} compact />
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/** The app's renderers, with the grid replaced by the compact one. */
export const panelComponents: UnformComponentMap = { ...unformComponents, product_grid: CompactProductGrid };
