"use client";
/**
 * "Try changing the interface": spoken-style suggestion chips (sent as normal
 * turns) plus a compact segmented control that calls the server's
 * `set_presentation` action. The server decides; the UI only reflects props.
 */
import type { UiComponent } from "@unform-ai/core";
import { useUnform } from "@unform-ai/react";
import clsx from "clsx";
import { motion, useReducedMotion } from "motion/react";
import { BarChart3, LayoutGrid, List, Sparkles, Table2, Type, Wand2 } from "lucide-react";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Toggle } from "@/components/ui/toggle";

function Segmented<T extends string>({ label, value, options, onChange, disabled, id }: { label: string; value: T; options: { value: T; label: string; icon: React.ReactNode }[]; onChange: (v: T) => void; disabled: boolean; id: string }) {
  return (
    <ToggleGroup
      type="single"
      value={value}
      onValueChange={(v) => v && v !== value && onChange(v as T)}
      aria-label={label}
      spacing={0}
      disabled={disabled}
      className="rounded-full bg-black/[0.055] p-0.5"
    >
      {options.map((o) => (
        <ToggleGroupItem
          key={o.value}
          value={o.value}
          aria-label={`${o.label} layout`}
          className="relative !h-8 !rounded-full !border-0 !bg-transparent px-3 text-[12.5px] font-medium text-ink-2 hover:!bg-transparent hover:text-ink data-[state=on]:text-ink"
        >
          {value === o.value && (
            <motion.span layoutId={`seg-${id}`} className="absolute inset-0 rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.12)]" transition={{ type: "spring", stiffness: 500, damping: 38 }} aria-hidden />
          )}
          <span className="relative flex items-center gap-1.5">
            {o.icon}
            <span className="hidden sm:inline">{o.label}</span>
          </span>
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

export function ViewControls({ components, onSay }: { components: UiComponent[]; onSay: (text: string) => void }) {
  const { invokeAction, busy } = useUnform();
  const reduce = useReducedMotion();
  const grid = components.find((c) => c.type === "product_grid");
  const cmp = components.find((c) => c.type === "comparison_table");
  const detail = components.some((c) => c.type === "product_detail");
  const orders = components.some((c) => c.type === "order_history");
  if (!grid && !cmp && !detail && !orders) return null;

  const chips: string[] = [];
  if (grid) {
    const p = grid.props.presentation;
    if (p.layout !== "spotlight") chips.push("sirf best wala dikhao");
    if (p.density !== "simple") chips.push("simple karke dikhao");
    if (p.layout !== "list") chips.push("list mein dikhao");
    if (p.layout !== "grid" || p.density !== "comfortable") chips.push("cards mein dikhao, full details");
    if (grid.props.products.length > 0) chips.push("pehle wale ki details dikhao");
    chips.push("mera order dikhao");
  } else if (detail) {
    chips.push("yeh wala select karo", "wapas results dikhao");
  } else if (orders) {
    chips.push("naya phone dhundho", "wapas jao");
  } else if (cmp) {
    const p = cmp.props.presentation;
    chips.push(p.layout === "bars" ? "poori table mein dikhao" : "bars mein dikhao");
    chips.push(p.density === "simple" ? "full details dikhao" : "simple karke dikhao");
  }

  const set = (input: Record<string, string>) => void invokeAction({ action: "set_presentation", input });

  return (
    <motion.div
      layout
      initial={reduce ? false : { opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col gap-2.5 rounded-[22px] border border-line/80 bg-white/70 p-2.5 @3xl:flex-row @3xl:items-center @3xl:justify-between"
    >
      <div className="flex min-w-0 items-center gap-2">
        <span className="flex shrink-0 items-center gap-1.5 pl-1.5 text-[12px] font-semibold text-brand">
          <Wand2 size={14} aria-hidden />
          <span>Try changing the interface</span>
        </span>
      </div>
      <div className="-mx-1 flex min-w-0 flex-1 gap-1.5 overflow-x-auto px-1 pb-0.5 [mask-image:linear-gradient(to_right,black_calc(100%-28px),transparent)] [scrollbar-width:none] @3xl:justify-start">
        {chips.map((c, i) => (
          <motion.button
            key={c}
            type="button"
            disabled={busy}
            onClick={() => onSay(c)}
            initial={reduce ? false : { opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: reduce ? 0 : i * 0.04 }}
            className="shrink-0 whitespace-nowrap rounded-full border border-brand/20 bg-brand-soft/50 px-3 py-1.5 text-[12.5px] font-medium text-ink transition hover:border-brand/45 hover:bg-brand-soft active:scale-[0.97] disabled:opacity-45"
          >
            “{c}”
          </motion.button>
        ))}
      </div>
      <div className="flex shrink-0 items-center gap-2 self-start @3xl:self-auto">
        {grid ? (
          <>
            <Segmented
              id="layout"
              label="Results layout"
              value={grid.props.presentation.layout}
              disabled={busy}
              onChange={(layout) => set({ layout })}
              options={[
                { value: "spotlight", label: "Spotlight", icon: <Sparkles size={14} aria-hidden /> },
                { value: "grid", label: "Grid", icon: <LayoutGrid size={14} aria-hidden /> },
                { value: "list", label: "List", icon: <List size={14} aria-hidden /> },
              ]}
            />
            <Toggle
              pressed={grid.props.presentation.density === "simple"}
              onPressedChange={(on) => set({ density: on ? "simple" : "comfortable" })}
              disabled={busy}
              aria-label="Simple view, larger text"
              className={clsx("!h-9 !rounded-full border border-line-strong/80 px-3 text-[12.5px] data-[state=on]:!border-brand/40 data-[state=on]:!bg-brand-soft data-[state=on]:text-brand")}
            >
              <Type size={14} aria-hidden /> Simple
            </Toggle>
          </>
        ) : cmp ? (
          <Segmented
            id="cmp"
            label="Comparison layout"
            value={cmp.props.presentation.layout}
            disabled={busy}
            onChange={(comparisonLayout) => set({ comparisonLayout })}
            options={[
              { value: "bars", label: "Bars", icon: <BarChart3 size={14} aria-hidden /> },
              { value: "table", label: "Table", icon: <Table2 size={14} aria-hidden /> },
            ]}
          />
        ) : null}
      </div>
    </motion.div>
  );
}
