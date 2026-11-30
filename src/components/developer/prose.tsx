/**
 * Docs typography and layout primitives. No hooks, so they work in both
 * Server and Client Components. Headings with `data-toc` feed the on-page TOC.
 */
import type { ReactNode } from "react";
import Link from "next/link";
import clsx from "clsx";
import { AlertTriangle, ArrowRight, CheckCircle2, Info } from "lucide-react";

export function DocHeader({ eyebrow, title, lead, children }: { eyebrow: string; title: string; lead: ReactNode; children?: ReactNode }) {
  return (
    <header className="mb-12 border-b border-line pb-10">
      <p className="text-[13px] font-semibold text-brand">{eyebrow}</p>
      <h1 className="mt-2 font-display text-[2.1rem] font-semibold leading-[1.1] tracking-[-0.02em] text-ink sm:text-[2.75rem]">{title}</h1>
      <p className="mt-4 max-w-[46rem] text-[17px] leading-[1.65] text-ink-2 sm:text-lg">{lead}</p>
      {children}
    </header>
  );
}

function Anchor({ id }: { id: string }) {
  return (
    <a href={`#${id}`} aria-label="Link to this section" className="ml-2 align-middle text-[0.8em] font-normal text-subtle opacity-0 transition-opacity group-hover/h:opacity-100 focus-visible:opacity-100">
      #
    </a>
  );
}

export function H2({ id, children, className }: { id: string; children: ReactNode; className?: string }) {
  return (
    <h2 id={id} data-toc="2" className={clsx("group/h mt-16 scroll-mt-24 font-display text-[1.6rem] font-semibold tracking-[-0.015em] text-ink first:mt-0", className)}>
      {children}
      <Anchor id={id} />
    </h2>
  );
}

export function H3({ id, children, className }: { id: string; children: ReactNode; className?: string }) {
  return (
    <h3 id={id} data-toc="3" className={clsx("group/h mt-10 scroll-mt-24 font-display text-[1.2rem] font-semibold tracking-[-0.01em] text-ink", className)}>
      {children}
      <Anchor id={id} />
    </h3>
  );
}

export function P({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={clsx("mt-4 max-w-[46rem] text-[15.5px] leading-[1.75] text-ink-2", className)}>{children}</p>;
}

export function UL({ children, className }: { children: ReactNode; className?: string }) {
  return <ul className={clsx("mt-4 max-w-[46rem] list-disc space-y-2 pl-5 text-[15.5px] leading-[1.7] text-ink-2 marker:text-line-strong", className)}>{children}</ul>;
}

/** Inline code. */
export function C({ children }: { children: ReactNode }) {
  return <code className="rounded-[5px] border border-line bg-paper px-[0.35em] py-[0.1em] font-mono text-[0.86em] text-ink">{children}</code>;
}

const calloutTone = {
  note: { icon: Info, cls: "border-brand/20 bg-brand-soft/45", ic: "text-brand" },
  warn: { icon: AlertTriangle, cls: "border-warn/25 bg-warn-soft/50", ic: "text-warn" },
  ok: { icon: CheckCircle2, cls: "border-ok/25 bg-ok-soft/50", ic: "text-ok" },
} as const;

export function Callout({ tone = "note", title, children, className }: { tone?: keyof typeof calloutTone; title?: string; children: ReactNode; className?: string }) {
  const t = calloutTone[tone];
  const Icon = t.icon;
  return (
    <div className={clsx("mt-6 flex max-w-[46rem] gap-3 rounded-xl border px-4 py-3.5 text-[14.5px] leading-[1.65] text-ink-2", t.cls, className)}>
      <Icon size={17} aria-hidden className={clsx("mt-[3px] shrink-0", t.ic)} />
      <div className="min-w-0">
        {title && <p className="font-semibold text-ink">{title}</p>}
        <div className={title ? "mt-0.5" : undefined}>{children}</div>
      </div>
    </div>
  );
}

export interface Field {
  name: string;
  type: string;
  required?: boolean;
  desc: ReactNode;
}

/** Parameter / property table. */
export function FieldTable({ fields, caption, className }: { fields: Field[]; caption: string; className?: string }) {
  return (
    <div className={clsx("mt-5 overflow-x-auto rounded-xl border border-line bg-paper", className)}>
      <table className="w-full min-w-[560px] text-left text-[13.5px]">
        <caption className="sr-only">{caption}</caption>
        <thead className="border-b border-line bg-porcelain/70 text-[11.5px] font-medium uppercase tracking-[0.06em] text-subtle">
          <tr>
            <th scope="col" className="px-4 py-2.5 font-medium">Field</th>
            <th scope="col" className="px-4 py-2.5 font-medium">Type</th>
            <th scope="col" className="px-4 py-2.5 font-medium">Description</th>
          </tr>
        </thead>
        <tbody>
          {fields.map((f) => (
            <tr key={f.name} className="border-t border-line align-top first:border-t-0">
              <th scope="row" className="whitespace-nowrap px-4 py-3 font-mono text-[13px] font-medium text-ink">
                {f.name}
                {f.required && (
                  <span className="ml-1.5 align-middle font-sans text-[10px] font-semibold uppercase tracking-wider text-danger">required</span>
                )}
              </th>
              <td className="px-4 py-3 font-mono text-[12.5px] text-brand">{f.type}</td>
              <td className="px-4 py-3 leading-relaxed text-ink-2">{f.desc}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Generic table with a header row. */
export function DataTable({ head, rows, caption, className, minWidth }: { head: string[]; rows: ReactNode[][]; caption: string; className?: string; minWidth?: string }) {
  return (
    <div className={clsx("mt-5 overflow-x-auto rounded-xl border border-line bg-paper", className)}>
      <table className={clsx("w-full text-left text-[13.5px]", minWidth ?? (head.length > 2 ? "min-w-[560px]" : undefined))}>
        <caption className="sr-only">{caption}</caption>
        <thead className="border-b border-line bg-porcelain/70 text-[11.5px] uppercase tracking-[0.06em] text-subtle">
          <tr>
            {head.map((h) => (
              <th key={h} scope="col" className="px-4 py-2.5 font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-line align-top first:border-t-0">
              {r.map((cell, j) =>
                j === 0 ? (
                  <th key={j} scope="row" className="px-4 py-3 font-medium text-ink">
                    {cell}
                  </th>
                ) : (
                  <td key={j} className="px-4 py-3 leading-relaxed text-ink-2">
                    {cell}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const methodTone: Record<string, string> = {
  GET: "bg-ok-soft text-ok",
  POST: "bg-brand-soft text-brand",
  DELETE: "bg-danger-soft text-danger",
};

export function Method({ method }: { method: string }) {
  return <span className={clsx("inline-flex h-6 items-center rounded-md px-2 font-mono text-[11px] font-semibold tracking-wide", methodTone[method] ?? "bg-paper text-ink")}>{method}</span>;
}

/** Numbered step with a vertical rail. */
export function Step({ n, title, id, children }: { n: number; title: string; id: string; children: ReactNode }) {
  return (
    <section className="relative mt-10 pl-11 first:mt-0" aria-labelledby={id}>
      <span aria-hidden className="absolute left-0 top-0.5 flex h-7 w-7 items-center justify-center rounded-full border border-line-strong bg-paper font-mono text-[12px] font-semibold text-ink">
        {n}
      </span>
      <span aria-hidden className="absolute bottom-[-2.25rem] left-[13.5px] top-9 w-px bg-line [section:last-child>&]:hidden" />
      <h2 id={id} data-toc="2" className="scroll-mt-24 font-display text-[1.25rem] font-semibold tracking-[-0.01em] text-ink">
        {title}
      </h2>
      {children}
    </section>
  );
}

export function CardLink({ href, title, children }: { href: string; title: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="group flex flex-col rounded-xl border border-line bg-paper p-5 transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-px hover:border-line-strong hover:shadow-[0_8px_24px_-12px_rgba(20,19,24,0.18)] focus-visible:outline-2 focus-visible:outline-brand"
    >
      <span className="flex items-center justify-between font-display text-[15.5px] font-semibold text-ink">
        {title}
        <ArrowRight size={15} aria-hidden className="text-subtle transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-ink" />
      </span>
      <span className="mt-1.5 text-[13.5px] leading-relaxed text-ink-2">{children}</span>
    </Link>
  );
}

/** Inline link (internal routes use next/link). */
export function A({ href, children }: { href: string; children: ReactNode }) {
  const cls = "font-medium text-brand underline decoration-brand/30 underline-offset-4 transition-colors hover:decoration-brand";
  return href.startsWith("/") ? (
    <Link href={href} className={cls}>
      {children}
    </Link>
  ) : (
    <a href={href} className={cls}>
      {children}
    </a>
  );
}

/** Small "source: file" label under real data. */
export function Source({ children }: { children: ReactNode }) {
  return <p className="mt-2 font-mono text-[11px] text-subtle">{children}</p>;
}
