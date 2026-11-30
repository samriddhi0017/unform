import Link from "next/link";
import clsx from "clsx";

const links = [
  { href: "/experience", label: "Experience" },
  { href: "/store", label: "Demo store" },
  { href: "/developer", label: "Developer" },
] as const;

/** Top navigation shared by the landing and developer pages. */
export function SiteNav({ current }: { current?: (typeof links)[number]["href"] }) {
  return (
    <header className="border-b border-line bg-porcelain">
      <nav aria-label="Main" className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3 sm:px-6">
        <Link href="/" className="font-display text-xl font-bold tracking-tight">
          unform<span className="text-accent">.</span>
        </Link>
        <ul className="flex flex-wrap items-center gap-1 text-sm">
          {links.map((l) => (
            <li key={l.href}>
              <Link
                href={l.href}
                aria-current={current === l.href ? "page" : undefined}
                className={clsx(
                  "inline-flex min-h-10 items-center rounded-full px-3.5 font-medium transition-colors",
                  current === l.href ? "bg-ink text-white" : "text-ink-2 hover:bg-black/5 hover:text-ink",
                )}
              >
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
