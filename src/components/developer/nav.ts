/** Developer docs navigation: one entry per route under /developer. */
export interface DocPage {
  href: string;
  title: string;
  /** One line, used on the overview cards and in prev/next links. */
  blurb: string;
}

export interface DocGroup {
  title: string;
  pages: DocPage[];
}

export const DOC_GROUPS: DocGroup[] = [
  {
    title: "Get started",
    pages: [
      { href: "/developer", title: "Overview", blurb: "What Unform is and how a turn becomes an interface." },
      { href: "/developer/quickstart", title: "Quickstart", blurb: "Run the engine keyless and send a first turn." },
    ],
  },
  {
    title: "Concepts",
    pages: [
      { href: "/developer/concepts", title: "Core concepts", blurb: "Sessions, turns, revisions, intents, actions and the protocol." },
      { href: "/developer/safety", title: "Safety model", blurb: "What the model can and cannot do, and every guard in between." },
    ],
  },
  {
    title: "Reference",
    pages: [
      { href: "/developer/api", title: "HTTP API", blurb: "Endpoints, auth, schemas, real examples and error codes." },
      { href: "/developer/actions", title: "Actions", blurb: "The registered actions of this engine, read live." },
      { href: "/developer/components", title: "Components", blurb: "Schema v1 components, recorded payloads and their renders." },
    ],
  },
  {
    title: "Guides",
    pages: [
      { href: "/developer/react", title: "React SDK", blurb: "UnformProvider, useUnform, UnformSurface and custom mapping." },
      { href: "/developer/server", title: "Server actions", blurb: "Register typed actions with Zod and dispatch them safely." },
    ],
  },
  {
    title: "Tools",
    pages: [{ href: "/developer/console", title: "Live console", blurb: "Send real turns and inspect the exact JSON returned." }],
  },
  {
    title: "Project",
    pages: [{ href: "/developer/roadmap", title: "Limitations & roadmap", blurb: "What is not built yet, stated plainly." }],
  },
];

export const DOC_PAGES: DocPage[] = DOC_GROUPS.flatMap((g) => g.pages);

export function pageIndex(pathname: string): number {
  const clean = pathname.replace(/\/+$/, "") || "/developer";
  return DOC_PAGES.findIndex((p) => p.href === clean);
}
