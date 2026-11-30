import type { ReactNode } from "react";
import { SiteNav } from "@/src/components/landing/site-nav";
import { DocsShell } from "@/src/components/developer/docs-shell";

export default function DeveloperLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-porcelain">
      <SiteNav current="/developer" />
      <DocsShell>{children}</DocsShell>
    </div>
  );
}
