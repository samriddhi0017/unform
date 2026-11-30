import type { Metadata } from "next";
import { StoreApp } from "@/src/components/store/store-app";

export const metadata: Metadata = { title: "Demo Phone Store — Unform" };

export default function StorePage() {
  return <StoreApp />;
}
