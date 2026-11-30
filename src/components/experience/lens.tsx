"use client";
/**
 * Unform lens: visualises the REAL latest TurnResponse as a pipeline:
 * words -> intent -> server actions -> generated interface. Nothing here is
 * simulated; every value is read from the response the engine returned.
 */
import type { TurnResponse, UiComponent } from "@unform-ai/core";
import clsx from "clsx";
import { motion, useReducedMotion } from "motion/react";
import { Brain, LayoutTemplate, MessageSquareQuote, Workflow } from "lucide-react";
import type { ReactNode } from "react";

export interface LensProps {
  turn: TurnResponse | null;
  /** What the user sent for `turn`, if it was a typed/dictated turn. */
  said: string | null;
  components: UiComponent[];
}

function sourceBadge(t: TurnResponse) {
  const i = t.inference;
  if (i.source === "gemini") return { label: `Gemini${i.model ? ` · ${i.model}` : ""}`, tone: "brand" as const };
  if (i.source === "ui_action") return { label: "Tapped control · no inference", tone: "ink" as const };
  if (i.source === "system") return { label: "System", tone: "ink" as const };
  return { label: i.fallbackReason ? "Rule parser (Gemini fallback)" : "Deterministic rule parser", tone: "ink" as const };
}

type Shape = "spotlight" | "grid" | "list" | "bars" | "table" | "card" | "receipt" | "detail" | "menu" | "note";

function shapeOf(c: UiComponent): Shape {
  switch (c.type) {
    case "product_grid":
      return c.props.presentation.layout;
    case "comparison_table":
      return c.props.presentation.layout;
    case "receipt":
      return "receipt";
    case "product_detail":
      return "detail";
    case "action_menu":
      return "menu";
    case "order_history":
    case "preference_summary":
      return "list";
    case "order_summary":
    case "product_card":
      return "card";
    default:
      return "note";
  }
}

function describe(c: UiComponent): { title: string; facts: string[] } {
  switch (c.type) {
    case "product_grid": {
      const p = c.props.presentation;
      return {
        title: `${c.props.products.length} products`,
        facts: [`layout: ${p.layout}`, `density: ${p.density}`, p.emphasis.length ? `emphasis: ${p.emphasis.join(", ")}` : "emphasis: none", ...(c.props.changes.length ? [`${c.props.changes.length} changes shown`] : [])],
      };
    }
    case "comparison_table": {
      const p = c.props.presentation;
      return { title: `${c.props.products.length}-way comparison`, facts: [`layout: ${p.layout}`, `density: ${p.density}`, `${Object.keys(c.props.scores).length} scored rows`] };
    }
    case "order_summary":
      return { title: `Draft × ${c.props.quantity}`, facts: [`${c.actions.length} actions offered`] };
    case "receipt":
      return { title: c.props.reference, facts: [c.props.status] };
    case "explanation":
      return { title: c.props.topic, facts: [`source: ${c.props.source}`] };
    case "clarification":
      return { title: "question", facts: [`${c.props.suggestions.length} suggestions`] };
    case "product_card":
      return { title: c.props.product.model, facts: [] };
    case "error":
      return { title: c.props.code, facts: [] };
    case "product_detail":
      return { title: `${c.props.product.brand} ${c.props.product.model}`, facts: [`${c.props.specs.length} specs`, `${c.props.specs.filter((s) => s.emphasised).length} emphasised`] };
    case "order_history":
      return { title: `${c.props.orders.length} order${c.props.orders.length === 1 ? "" : "s"}`, facts: ["simulated"] };
    case "preference_summary":
      return { title: `${c.props.items.length} remembered`, facts: [`${c.props.items.filter((i) => i.removeAction).length} removable`] };
    case "action_menu":
      return { title: c.props.title, facts: [`${c.props.groups.length} groups`, `${c.props.groups.reduce((s, g) => s + g.items.length, 0)} options`] };
  }
}

/** Tiny schematic of the generated layout. Blocks share layoutIds so the thumbnail morphs too. */
function Wireframe({ shape }: { shape: Shape }) {
  const blocks: { id: string; className: string }[] = (() => {
    switch (shape) {
      case "spotlight":
        return [
          { id: "a", className: "col-span-6 row-span-2 bg-brand/70" },
          { id: "b", className: "col-span-2 bg-ink/15" },
          { id: "c", className: "col-span-2 bg-ink/15" },
          { id: "d", className: "col-span-2 bg-ink/15" },
        ];
      case "grid":
        return ["a", "b", "c", "d", "e", "f"].map((id, i) => ({ id, className: clsx("col-span-2", i < 2 ? "bg-brand/60" : "bg-ink/15") }));
      case "list":
        return ["a", "b", "c", "d", "e"].map((id, i) => ({ id, className: clsx("col-span-6 h-1.5", i === 0 ? "bg-brand/60" : "bg-ink/15") }));
      case "bars":
        return ["a", "b", "c", "d"].map((id, i) => ({ id, className: clsx("col-span-6 h-1.5", i < 2 ? "bg-brand/60" : "bg-ink/15") }));
      case "table":
        return ["a", "b", "c", "d", "e", "f", "g", "h", "i"].map((id) => ({ id, className: "col-span-2 h-1.5 bg-ink/15" }));
      case "receipt":
        return [
          { id: "a", className: "col-span-6 row-span-2 bg-ink/70" },
          { id: "b", className: "col-span-6 h-1.5 bg-ink/15" },
        ];
      case "detail":
        return [
          { id: "a", className: "col-span-3 row-span-3 bg-brand/60" },
          { id: "b", className: "col-span-3 h-1.5 bg-ink/40" },
          { id: "c", className: "col-span-3 h-1.5 bg-ink/15" },
          { id: "d", className: "col-span-3 h-1.5 bg-ink/15" },
        ];
      case "menu":
        return [
          { id: "a", className: "col-span-6 h-2 bg-ink/70" },
          ...["b", "c", "d", "e"].map((id, i) => ({ id, className: clsx("col-span-3 h-1.5", i < 2 ? "bg-brand/50" : "bg-ink/15") })),
        ];
      case "card":
        return [
          { id: "a", className: "col-span-2 row-span-2 bg-brand/50" },
          { id: "b", className: "col-span-4 h-1.5 bg-ink/15" },
          { id: "c", className: "col-span-4 h-1.5 bg-ink/15" },
        ];
      default:
        return [
          { id: "a", className: "col-span-6 h-1.5 bg-brand/50" },
          { id: "b", className: "col-span-4 h-1.5 bg-ink/15" },
        ];
    }
  })();
  return (
    <div className="grid h-14 w-20 shrink-0 auto-rows-[minmax(6px,auto)] grid-cols-6 content-start gap-1 rounded-lg border border-line bg-white p-1.5" aria-hidden>
      {blocks.map((b) => (
        <motion.span key={b.id} layout transition={{ type: "spring", stiffness: 300, damping: 30 }} className={clsx("min-h-1.5 rounded-[3px]", b.className)} />
      ))}
    </div>
  );
}

function Step({ n, icon, title, children, active }: { n: number; icon: ReactNode; title: string; children: ReactNode; active: boolean }) {
  return (
    <div className="relative grid grid-cols-[28px_1fr] gap-3">
      <div className="flex flex-col items-center">
        <span className={clsx("flex h-7 w-7 items-center justify-center rounded-full text-[12px]", active ? "bg-ink text-white" : "bg-black/[0.06] text-subtle")} aria-hidden>
          {icon}
        </span>
        <span className="mt-1 w-px flex-1 bg-gradient-to-b from-line-strong to-transparent" aria-hidden />
      </div>
      <div className="min-w-0 pb-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-subtle">
          <span className="sr-only">Step {n}: </span>
          {title}
        </p>
        <div className="mt-1.5">{children}</div>
      </div>
    </div>
  );
}

export function UnformLens({ turn, said, components }: LensProps) {
  const reduce = useReducedMotion();
  const item = {
    hidden: reduce ? { opacity: 1 } : { opacity: 0, y: 8, filter: "blur(4px)" },
    show: { opacity: 1, y: 0, filter: "blur(0px)" },
  };
  const totalMs = turn?.actionTrace.reduce((s, t) => s + t.durationMs, 0) ?? 0;
  const src = turn ? sourceBadge(turn) : null;
  const ui = components;

  return (
    <section aria-labelledby="lens-title" className="flex h-full flex-col">
      <div className="flex items-start justify-between gap-3 px-5 pt-5">
        <div>
          <h2 id="lens-title" className="font-display text-lg font-semibold tracking-tight">
            Unform lens
          </h2>
          <p className="text-[12.5px] leading-snug text-subtle">How your words became this interface. Live from the latest response.</p>
        </div>
        {turn && (
          <span className="mt-1 shrink-0 rounded-full bg-black/[0.05] px-2 py-0.5 font-mono text-[10.5px] text-ink-2">rev {turn.revision}</span>
        )}
      </div>

      <motion.div
        key={turn?.turnId ?? "idle"}
        className="min-h-0 flex-1 overflow-y-auto px-5 pt-5"
        initial="hidden"
        animate="show"
        variants={{ hidden: {}, show: { transition: { staggerChildren: reduce ? 0 : 0.16, delayChildren: reduce ? 0 : 0.05 } } }}
      >
        <motion.div variants={item}>
          <Step n={1} icon={<MessageSquareQuote size={14} />} title="You said" active={!!turn}>
            {!turn ? (
              <p className="text-[13px] text-subtle">Waiting for your words. Dictate with Wispr Flow or type, then press Send.</p>
            ) : turn.inference.source === "ui_action" ? (
              <p className="text-[13.5px] text-ink">
                Tapped a control → <code className="rounded bg-black/[0.05] px-1 font-mono text-[12px]">{turn.actionTrace[0]?.action ?? "action"}</code>
              </p>
            ) : said ? (
              <blockquote className="rounded-2xl rounded-tl-md bg-brand-soft/70 px-3 py-2 text-[14px] leading-snug text-ink">“{said}”</blockquote>
            ) : (
              <p className="text-[13px] text-subtle">Transcript not captured in this tab.</p>
            )}
            {turn && <p className="mt-1.5 font-mono text-[10.5px] text-subtle">reply locale {turn.locale}</p>}
          </Step>
        </motion.div>

        <motion.div variants={item}>
          <Step n={2} icon={<Brain size={14} />} title="Intent" active={!!turn}>
            {!turn || !src ? (
              <p className="text-[13px] text-subtle">Gemini or the rule parser maps it to a typed intent. It never runs actions itself.</p>
            ) : (
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-full bg-ink px-2.5 py-1 font-mono text-[12px] font-medium text-white">{turn.inference.intentType ?? "unknown"}</span>
                  <span className={clsx("rounded-full px-2.5 py-1 text-[11.5px] font-medium", src.tone === "brand" ? "bg-brand-soft text-brand" : "bg-black/[0.05] text-ink-2")}>{src.label}</span>
                  {turn.inference.repaired && <span className="rounded-full bg-warn-soft px-2 py-0.5 text-[11px] text-warn">repaired once</span>}
                  {turn.replayed && <span className="rounded-full bg-black/[0.05] px-2 py-0.5 text-[11px] text-ink-2">idempotent replay</span>}
                </div>
                {turn.inference.fallbackReason && <p className="text-[12px] leading-snug text-warn">Gemini failed: {turn.inference.fallbackReason}</p>}
              </div>
            )}
          </Step>
        </motion.div>

        <motion.div variants={item}>
          <Step n={3} icon={<Workflow size={14} />} title="Actions run" active={!!turn}>
            {!turn ? (
              <p className="text-[13px] text-subtle">Validated server actions from the registry: search, compare, select, confirm…</p>
            ) : turn.actionTrace.length === 0 ? (
              <p className="text-[13px] text-ink-2">No action executed. Unform asked instead of guessing.</p>
            ) : (
              <ol className="space-y-1.5">
                {turn.actionTrace.map((t, i) => (
                  <li key={i} className="rounded-xl border border-line/80 bg-white px-3 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span className={clsx("h-1.5 w-1.5 shrink-0 rounded-full", t.status === "ok" ? "bg-ok" : t.status === "skipped" ? "bg-warn" : "bg-danger")} aria-hidden />
                        <code className="truncate font-mono text-[12px] font-medium text-ink">{t.action}</code>
                        <span className="sr-only">status {t.status}</span>
                      </span>
                      <span className="tabular shrink-0 font-mono text-[10.5px] text-subtle">{t.durationMs.toFixed(t.durationMs < 10 ? 2 : 0)} ms</span>
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-[12px] leading-snug text-ink-2">{t.summary}</p>
                  </li>
                ))}
              </ol>
            )}
          </Step>
        </motion.div>

        <motion.div variants={item}>
          <Step n={4} icon={<LayoutTemplate size={14} />} title="Interface generated" active={ui.length > 0}>
            {ui.length === 0 ? (
              <p className="text-[13px] text-subtle">Typed components (schema v1) chosen from intent, validated, then rendered.</p>
            ) : (
              <ul className="space-y-2">
                {ui.map((c) => {
                  const d = describe(c);
                  return (
                    <li key={c.id} className="flex items-center gap-3 rounded-xl border border-line/80 bg-white p-2 pr-3">
                      <Wireframe shape={shapeOf(c)} />
                      <div className="min-w-0">
                        <code className="font-mono text-[12px] font-semibold text-brand">{c.type}</code>
                        <p className="truncate text-[12.5px] text-ink">{d.title}</p>
                        <p className="font-mono text-[10.5px] leading-snug text-subtle">{d.facts.join(" · ")}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Step>
        </motion.div>
      </motion.div>
      <p className="border-t border-line/80 px-5 py-3 font-mono text-[10.5px] text-subtle">
        {turn ? `${turn.actionTrace.length} action${turn.actionTrace.length === 1 ? "" : "s"} · ${totalMs.toFixed(1)} ms server work · ${turn.mode}` : "No turn yet in this tab"}
      </p>
    </section>
  );
}
