"use client";
/**
 * Unform's product component renderers, plugged into the SDK's
 * <UnformSurface components={...}> registry. Every action button sends the
 * server-provided descriptor back to /api/action; nothing executes locally.
 */
import { formatInr, type ActionDescriptor, type ProductView, type UiComponentOf } from "@unform-ai/core";
import { useUnform, type UnformComponentMap, type UnformComponentProps, type UnformFallbackProps } from "@unform-ai/react";
import clsx from "clsx";
import { AlertTriangle, BatteryFull, Camera, Check, Cpu, HelpCircle, Lightbulb, MemoryStick, Receipt as ReceiptIcon, ShieldCheck, ShoppingBag } from "lucide-react";
import { PhoneArt, variantFor } from "./phone-art";
import { Button, Card, DemoTag, Pill } from "./ui";

function ActionButtons({ actions, onAction, busy, size = "md" }: { actions: ActionDescriptor[]; onAction: (d: ActionDescriptor) => void; busy: boolean; size?: "sm" | "md" }) {
  if (!actions.length) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {actions.map((a) => (
        <Button key={a.id} size={size} variant={a.style === "primary" ? "primary" : a.style === "danger" ? "danger" : "secondary"} disabled={busy} onClick={() => onAction(a)} data-action={a.action}>
          {a.label}
        </Button>
      ))}
    </div>
  );
}

function Spec({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-1.5 text-[13px] text-ink-2">
      <span className="text-subtle" aria-hidden>
        {icon}
      </span>
      {children}
    </li>
  );
}

export function ProductTile({ p, actions, onAction, busy, compact = false }: { p: ProductView; actions: ActionDescriptor[]; onAction: (d: ActionDescriptor) => void; busy: boolean; compact?: boolean }) {
  return (
    <Card as="article" className="rise flex flex-col gap-4 p-4 sm:p-5" aria-label={`${p.position ? `Option ${p.position}: ` : ""}${p.brand} ${p.model}`}>
      <div className="flex items-start gap-4">
        <div className="relative">
          <PhoneArt accent={p.accent} label={`${p.brand} ${p.model}`} size={compact ? 64 : 84} variant={variantFor(p.id)} />
          {p.position && (
            <span className="absolute -left-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full bg-ink font-mono text-xs font-semibold text-white" aria-hidden>
              {p.position}
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium uppercase tracking-wider text-subtle">{p.brand}</p>
          <h3 className="font-display text-lg font-semibold leading-tight">{p.model}</h3>
          <p className="tabular mt-1 font-display text-2xl font-semibold">{formatInr(p.priceInr)}</p>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <DemoTag />
            {p.stock <= 3 && <Pill tone="warn">{p.stock} left</Pill>}
          </div>
        </div>
      </div>
      <ul className="grid grid-cols-2 gap-x-3 gap-y-1.5">
        <Spec icon={<BatteryFull size={15} />}>{p.batteryMah} mAh</Spec>
        <Spec icon={<Camera size={15} />}>{p.rearCameraMp} MP rear</Spec>
        <Spec icon={<MemoryStick size={15} />}>
          {p.ramGb} / {p.storageGb} GB
        </Spec>
        <Spec icon={<Cpu size={15} />}>Score {p.performanceScore}</Spec>
      </ul>
      {!compact && <p className="text-[13px] leading-snug text-subtle">{p.chipset} · {p.display}</p>}
      {p.reasons.length > 0 && (
        <ul className="space-y-1 border-t border-line pt-3">
          {p.reasons.map((r) => (
            <li key={r} className="flex gap-2 text-[13px] leading-snug text-ink-2">
              <Check size={14} className="mt-0.5 shrink-0 text-brand" aria-hidden />
              {r}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-auto">
        <ActionButtons actions={actions} onAction={onAction} busy={busy} size="sm" />
      </div>
    </Card>
  );
}

function ProductGrid({ component, onAction }: UnformComponentProps<"product_grid">) {
  const { busy } = useUnform();
  const { props } = component;
  return (
    <section aria-labelledby={`${component.id}-title`} className="space-y-4">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 id={`${component.id}-title`} className="font-display text-2xl font-semibold">
            {props.title}
          </h2>
          {props.subtitle && <p className="mt-1 text-sm text-subtle">{props.subtitle}</p>}
        </div>
        <ActionButtons actions={component.actions} onAction={onAction} busy={busy} size="sm" />
      </header>
      {props.filters.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Active filters">
          {props.filters.map((f) => (
            <li key={f.key}>
              <Pill tone={f.key.startsWith("exclude") ? "danger" : f.key.startsWith("priority") ? "accent" : "neutral"}>{f.label}</Pill>
            </li>
          ))}
        </ul>
      )}
      {props.products.length > 0 ? (
        <ol className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-label="Results in order">
          {props.products.map((p) => (
            <li key={p.id} className="flex">
              <div className="flex w-full">
                <div className="w-full">
                  <ProductTile p={p} actions={props.productActions[p.id] ?? []} onAction={onAction} busy={busy} />
                </div>
              </div>
            </li>
          ))}
        </ol>
      ) : null}
    </section>
  );
}

function ProductCard({ component, onAction }: UnformComponentProps<"product_card">) {
  const { busy } = useUnform();
  return <ProductTile p={component.props.product} actions={component.actions} onAction={onAction} busy={busy} />;
}

function ComparisonTable({ component, onAction }: UnformComponentProps<"comparison_table">) {
  const { busy } = useUnform();
  const { props } = component;
  return (
    <Card className="rise overflow-hidden" aria-labelledby={`${component.id}-title`}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
        <h2 id={`${component.id}-title`} className="font-display text-2xl font-semibold">
          {props.title}
        </h2>
        <ActionButtons actions={component.actions} onAction={onAction} busy={busy} size="sm" />
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] border-collapse text-left text-sm">
          <caption className="sr-only">Side-by-side comparison of {props.products.map((p) => p.model).join(", ")}</caption>
          <thead>
            <tr>
              <th scope="col" className="w-36 px-5 py-4 align-bottom text-xs font-medium uppercase tracking-wider text-subtle">
                Spec
              </th>
              {props.products.map((p) => (
                <th key={p.id} scope="col" className="px-4 py-4 align-bottom">
                  <div className="flex items-end gap-3">
                    <div className="relative">
                      <PhoneArt accent={p.accent} label={`${p.brand} ${p.model}`} size={56} variant={variantFor(p.id)} />
                      <span className="absolute -left-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-ink font-mono text-[11px] text-white" aria-hidden>
                        {p.position}
                      </span>
                    </div>
                    <div>
                      <p className="text-xs uppercase tracking-wider text-subtle">{p.brand}</p>
                      <p className="font-display text-base font-semibold leading-tight">{p.model}</p>
                    </div>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {props.rows.map((r) => (
              <tr key={r.key} className="border-t border-line">
                <th scope="row" className="px-5 py-3 font-medium text-ink-2">
                  {r.label}
                </th>
                {r.values.map((v, i) => (
                  <td key={i} className={clsx("tabular px-4 py-3", r.bestIndex === i && "font-semibold text-brand")}>
                    {v}
                    {r.bestIndex === i && <span className="sr-only"> (best in row)</span>}
                  </td>
                ))}
              </tr>
            ))}
            <tr className="border-t border-line">
              <td className="px-5 py-4" />
              {props.products.map((p) => (
                <td key={p.id} className="px-4 py-4">
                  <ActionButtons actions={props.productActions[p.id] ?? []} onAction={onAction} busy={busy} size="sm" />
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      {props.note && <p className="border-t border-line px-5 py-3 text-xs text-subtle">{props.note}</p>}
    </Card>
  );
}

function Explanation({ component }: UnformComponentProps<"explanation">) {
  const { props } = component;
  return (
    <Card className="rise flex gap-4 border-brand/25 bg-brand-soft/50 p-5" aria-labelledby={`${component.id}-title`}>
      <Lightbulb className="mt-1 shrink-0 text-brand" size={22} aria-hidden />
      <div>
        <h2 id={`${component.id}-title`} className="font-display text-lg font-semibold">
          {props.title}
        </h2>
        <p className="mt-1 max-w-prose leading-relaxed text-ink-2">{props.body}</p>
        <p className="mt-2 font-mono text-[11px] uppercase tracking-wider text-subtle">
          {props.source === "model" ? "Answer written by Gemini, grounded in catalog context" : props.source === "catalog" ? "Computed from demo catalog" : "From Unform glossary"}
        </p>
      </div>
    </Card>
  );
}

function Clarification({ component }: UnformComponentProps<"clarification">) {
  const { sendTurn, busy } = useUnform();
  const { props } = component;
  return (
    <Card className="rise flex flex-col gap-3 border-warn/25 bg-warn-soft/40 p-5" aria-live="polite">
      <div className="flex gap-3">
        <HelpCircle className="mt-0.5 shrink-0 text-warn" size={20} aria-hidden />
        <p className="text-[17px] leading-snug text-ink">{props.question}</p>
      </div>
      {props.suggestions.length > 0 && (
        <div className="flex flex-wrap gap-2 pl-8">
          {props.suggestions.map((s) => (
            <Button key={s} size="sm" disabled={busy} onClick={() => void sendTurn(s)} className="max-w-full text-left whitespace-normal">
              {s}
            </Button>
          ))}
        </div>
      )}
    </Card>
  );
}

function OrderSummary({ component, onAction }: UnformComponentProps<"order_summary">) {
  const { busy } = useUnform();
  const { props } = component;
  const p = props.product;
  return (
    <Card className="rise mx-auto w-full max-w-xl overflow-hidden" aria-labelledby={`${component.id}-title`}>
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
        <h2 id={`${component.id}-title`} className="flex items-center gap-2 font-display text-xl font-semibold">
          <ShoppingBag size={20} aria-hidden /> Order summary
        </h2>
        <Pill tone="warn">Simulated · draft</Pill>
      </div>
      <div className="flex items-center gap-4 px-5 py-5">
        <PhoneArt accent={p.accent} label={`${p.brand} ${p.model}`} size={80} variant={variantFor(p.id)} />
        <div className="flex-1">
          <p className="text-xs uppercase tracking-wider text-subtle">{p.brand}</p>
          <p className="font-display text-lg font-semibold">{p.model}</p>
          <p className="text-sm text-subtle">
            {p.ramGb}/{p.storageGb} GB · {p.batteryMah} mAh · {p.rearCameraMp} MP
          </p>
        </div>
      </div>
      <dl className="tabular grid grid-cols-2 gap-y-2 border-t border-line px-5 py-4 text-[15px]">
        <dt className="text-subtle">Unit price</dt>
        <dd className="text-right">{formatInr(props.unitPriceInr)}</dd>
        <dt className="text-subtle">Quantity</dt>
        <dd className="text-right font-semibold" aria-live="polite">
          {props.quantity}
        </dd>
        <dt className="font-display text-lg font-semibold">Total</dt>
        <dd className="text-right font-display text-2xl font-semibold">{formatInr(props.totalInr)}</dd>
      </dl>
      <div className="space-y-3 border-t border-line bg-porcelain/60 px-5 py-4">
        <ActionButtons actions={component.actions} onAction={onAction} busy={busy} />
        <p className="flex items-start gap-2 text-xs text-subtle">
          <ShieldCheck size={14} className="mt-0.5 shrink-0" aria-hidden />
          {props.note}
        </p>
      </div>
    </Card>
  );
}

function Receipt({ component, onAction }: UnformComponentProps<"receipt">) {
  const { busy } = useUnform();
  const { props } = component;
  return (
    <Card className="rise mx-auto w-full max-w-xl overflow-hidden" aria-labelledby={`${component.id}-title`}>
      <div className="flex items-center justify-between gap-3 bg-ink px-5 py-5 text-white">
        <div>
          <p className="font-mono text-xs uppercase tracking-wider text-white/60">Simulated order confirmed</p>
          <h2 id={`${component.id}-title`} className="font-display text-2xl font-semibold">
            {props.reference}
          </h2>
        </div>
        <ReceiptIcon size={28} aria-hidden />
      </div>
      <ul className="divide-y divide-line px-5">
        {props.lines.map((l) => (
          <li key={l.productId} className="tabular flex justify-between gap-3 py-3 text-[15px]">
            <span>
              {l.brand} {l.model} × {l.quantity}
            </span>
            <span>{formatInr(l.lineTotalInr)}</span>
          </li>
        ))}
      </ul>
      <div className="tabular flex justify-between border-t border-line px-5 py-4 font-display text-xl font-semibold">
        <span>Total</span>
        <span>{formatInr(props.totalInr)}</span>
      </div>
      <div className="space-y-3 border-t border-line bg-porcelain/60 px-5 py-4">
        <p className="text-sm text-ink-2">{props.note}</p>
        <p className="font-mono text-[11px] text-subtle">
          Order {props.orderId.slice(0, 8)}… · {new Date(props.createdAt).toLocaleString("en-IN")}
        </p>
        <ActionButtons actions={component.actions} onAction={onAction} busy={busy} size="sm" />
      </div>
    </Card>
  );
}

function ErrorCard({ component }: UnformComponentProps<"error">) {
  return (
    <Card className="flex gap-3 border-danger/25 bg-danger-soft/50 p-5" aria-live="assertive">
      <AlertTriangle className="shrink-0 text-danger" size={20} aria-hidden />
      <p>{component.props.message}</p>
    </Card>
  );
}

export function SafeFallback({ type, error }: UnformFallbackProps) {
  return (
    <Card className="p-4 text-sm text-ink-2">
      <p className="font-medium">Unsupported component “{type}”</p>
      <p className="text-subtle">It was not rendered because it failed validation: {error}</p>
    </Card>
  );
}

export const unformComponents: UnformComponentMap = {
  product_grid: ProductGrid,
  product_card: ProductCard,
  comparison_table: ComparisonTable,
  explanation: Explanation,
  clarification: Clarification,
  order_summary: OrderSummary,
  receipt: Receipt,
  error: ErrorCard,
};

export type { UiComponentOf };
