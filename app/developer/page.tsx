import type { Metadata } from "next";
import { SiteNav } from "@/src/components/landing/site-nav";
import { DeveloperApp } from "@/src/components/developer/developer-app";

export const metadata: Metadata = { title: "Developer — Unform" };

export default function DeveloperPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteNav current="/developer" />
      <DeveloperApp />
    </div>
  );
}
