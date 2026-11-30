import type { Metadata } from "next";
import { ExperienceApp } from "@/src/components/experience/experience-app";

export const metadata: Metadata = { title: "Experience — Unform" };

export default function ExperiencePage() {
  return <ExperienceApp />;
}
