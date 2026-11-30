"use client";
/**
 * Docs chrome: sticky sidebar (desktop), sheet navigation (mobile), on-page
 * table of contents with scroll spy (wide screens) and prev/next links.
 */
import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { motion, useReducedMotion } from "motion/react";
import { ArrowLeft, ArrowRight, Menu } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { DOC_GROUPS, DOC_PAGES, pageIndex } from "./nav";

function SidebarNav({ pathname, onNavigate, idPrefix }: { pathname: string; onNavigate?: () => void; idPrefix: string }) {
  const current = DOC_PAGES[pageIndex(pathname)]?.href;
  return (
    <nav aria-label="Developer docs" className="space-y-7">
      {DOC_GROUPS.map((g) => (
        <div key={g.title}>
          <p id={`${idPrefix}-${g.title}`} className="px-3 text-[11.5px] font-semibold uppercase tracking-[0.08em] text-subtle">
            {g.title}
          </p>
          <ul className="mt-2 space-y-0.5" aria-labelledby={`${idPrefix}-${g.title}`}>
            {g.pages.map((p) => {
              const active = p.href === current;
              return (
                <li key={p.href} className="relative">
                  {active && (
                    <motion.span
                      layoutId={`${idPrefix}-active`}
                      className="absolute inset-0 rounded-lg bg-paper shadow-[0_0_0_1px_var(--color-line),0_1px_2px_rgba(20,19,24,0.06)]"
                      transition={{ type: "spring", stiffness: 500, damping: 40 }}
                      aria-hidden
                    />
                  )}
                  <Link
                    href={p.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={clsx(
                      "relative flex min-h-9 items-center rounded-lg px-3 text-[14px] transition-colors focus-visible:outline-2 focus-visible:outline-brand",
                      active ? "font-semibold text-ink" : "text-ink-2 hover:text-ink",
                    )}
                  >
                    {p.title}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      <div className="border-t border-line px-3 pt-5 text-[12.5px] leading-relaxed text-subtle">
        SDK <span className="font-mono">0.1.0</span> · protocol v1
        <br />
        Not published to npm.
      </div>
    </nav>
  );
}

interface TocItem {
  id: string;
  text: string;
  level: 2 | 3;
}

function readToc(): TocItem[] {
  const root = document.getElementById("docs-main");
  if (!root) return [];
  return [...root.querySelectorAll<HTMLElement>("[data-toc][id]")].map((el) => ({
    id: el.id,
    text: (el.textContent ?? "").replace(/#$/, "").trim(),
    level: el.dataset.toc === "3" ? 3 : 2,
  }));
}

function Toc({ pathname }: { pathname: string }) {
  const [items, setItems] = useState<TocItem[]>([]);
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    const root = document.getElementById("docs-main");
    if (!root) return;
    let frame = 0;
    const sync = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const next = readToc();
        setItems((prev) => (prev.length === next.length && prev.every((p, i) => p.id === next[i].id && p.text === next[i].text) ? prev : next));
      });
    };
    sync();
    // Some headings (live actions) appear after data loads.
    const mo = new MutationObserver(sync);
    mo.observe(root, { childList: true, subtree: true });
    return () => {
      cancelAnimationFrame(frame);
      mo.disconnect();
    };
  }, [pathname]);

  useEffect(() => {
    if (!items.length) return;
    const onScroll = () => {
      let current: string | null = items[0]?.id ?? null;
      for (const it of items) {
        const el = document.getElementById(it.id);
        if (el && el.getBoundingClientRect().top < 140) current = it.id;
      }
      setActive(current);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [items]);

  if (items.length < 2) return null;
  return (
    <nav aria-label="On this page">
      <p className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-subtle">On this page</p>
      <ul className="mt-3 space-y-1 border-l border-line">
        {items.map((it) => (
          <li key={it.id}>
            <a
              href={`#${it.id}`}
              className={clsx(
                "-ml-px block border-l py-1 text-[13px] leading-snug transition-colors",
                it.level === 3 ? "pl-6" : "pl-3",
                active === it.id ? "border-ink font-medium text-ink" : "border-transparent text-subtle hover:text-ink",
              )}
            >
              {it.text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function PrevNext({ pathname }: { pathname: string }) {
  const i = pageIndex(pathname);
  if (i < 0) return null;
  const prev = DOC_PAGES[i - 1];
  const next = DOC_PAGES[i + 1];
  return (
    <nav aria-label="Previous and next page" className="mt-20 grid grid-cols-1 gap-3 border-t border-line pt-8 sm:grid-cols-2">
      {prev ? (
        <Link href={prev.href} className="group rounded-xl border border-line bg-paper px-4 py-3.5 transition-colors hover:border-line-strong">
          <span className="flex items-center gap-1 text-[12px] text-subtle">
            <ArrowLeft size={13} aria-hidden className="transition-transform group-hover:-translate-x-0.5" /> Previous
          </span>
          <span className="mt-0.5 block font-display text-[15px] font-semibold text-ink">{prev.title}</span>
        </Link>
      ) : (
        <span aria-hidden />
      )}
      {next && (
        <Link href={next.href} className="group rounded-xl border border-line bg-paper px-4 py-3.5 text-right transition-colors hover:border-line-strong">
          <span className="flex items-center justify-end gap-1 text-[12px] text-subtle">
            Next <ArrowRight size={13} aria-hidden className="transition-transform group-hover:translate-x-0.5" />
          </span>
          <span className="mt-0.5 block font-display text-[15px] font-semibold text-ink">{next.title}</span>
        </Link>
      )}
    </nav>
  );
}

export function DocsShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const reduce = useReducedMotion();
  const page = DOC_PAGES[pageIndex(pathname)];
  const group = DOC_GROUPS.find((g) => g.pages.some((p) => p.href === page?.href));

  return (
    <div className="mx-auto w-full max-w-[1440px] flex-1 lg:grid lg:grid-cols-[248px_minmax(0,1fr)] xl:grid-cols-[248px_minmax(0,1fr)_216px]">
      <div className="sticky top-0 z-30 flex items-center gap-2 border-b border-line bg-porcelain/85 px-3 py-2 backdrop-blur-md lg:hidden">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger className="inline-flex min-h-10 items-center gap-2 rounded-lg px-2.5 text-[14px] font-medium text-ink hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-brand">
            <Menu size={17} aria-hidden /> Docs
          </SheetTrigger>
          <SheetContent side="left" className="w-[86vw] max-w-[320px] overflow-y-auto bg-porcelain p-0">
            <SheetHeader className="border-b border-line px-5 py-4">
              <SheetTitle className="font-display text-base">Unform developer docs</SheetTitle>
              <SheetDescription className="text-[13px]">Guides, reference and live tools.</SheetDescription>
            </SheetHeader>
            <div className="px-2 pb-8">
              <SidebarNav pathname={pathname} onNavigate={() => setOpen(false)} idPrefix="m" />
            </div>
          </SheetContent>
        </Sheet>
        <span className="min-w-0 truncate text-[13.5px] text-subtle">
          {group?.title} <span aria-hidden>/</span> <span className="font-medium text-ink">{page?.title}</span>
        </span>
      </div>

      <aside className="hidden lg:block">
        <div className="sticky top-0 max-h-dvh overflow-y-auto px-3 pb-10 pt-10">
          <SidebarNav pathname={pathname} idPrefix="d" />
        </div>
      </aside>

      <main id="docs-main" className="min-w-0 px-5 pb-24 pt-10 sm:px-8 lg:border-l lg:border-line lg:bg-[color-mix(in_oklab,var(--color-paper)_55%,transparent)] lg:px-12 lg:pt-14 xl:px-14">
        <motion.div
          key={pathname}
          initial={reduce ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
          className="mx-auto max-w-[920px]"
        >
          {children}
          <PrevNext pathname={pathname} />
        </motion.div>
      </main>

      <aside className="hidden xl:block">
        <div className="sticky top-0 max-h-dvh overflow-y-auto px-6 pb-10 pt-14">
          <Toc pathname={pathname} />
        </div>
      </aside>
    </div>
  );
}
