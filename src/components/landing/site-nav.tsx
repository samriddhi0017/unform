import Link from "next/link";
import clsx from "clsx";

const links = [
  { href: "/experience", label: "Experience" },
  { href: "/store", label: "Demo store" },
  { href: "/developer", label: "Developers" },
] as const;

/** Top navigation shared by the landing and developer pages. */
export function SiteNav({ current }: { current?: (typeof links)[number]["href"] }) {
  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-porcelain/80 backdrop-blur-xl backdrop-saturate-150">
      <nav aria-label="Main" className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        <Link href="/" className="font-display text-xl font-bold tracking-tight">
          unform<span className="text-brand">.</span>
        </Link>
        <ul className="flex items-center gap-0.5 text-sm">
          {links.map((l) => (
            <li key={l.href} className={clsx(l.href === "/experience" && "hidden sm:block")}>
              <Link
                href={l.href}
                aria-current={current === l.href ? "page" : undefined}
                className={clsx(
                  "inline-flex min-h-10 items-center rounded-full px-3 font-medium transition-colors",
                  current === l.href ? "bg-ink text-white" : "text-ink-2 hover:bg-black/5 hover:text-ink",
                )}
              >
                {l.label}
              </Link>
            </li>
          ))}
          <li className="sm:hidden">
            <Link href="/experience" className="ml-1 inline-flex min-h-10 items-center rounded-full bg-ink px-4 font-medium text-white">
              Try it
            </Link>
          </li>
        </ul>
      </nav>
    </header>
  );
}
