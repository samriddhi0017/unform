import type { Metadata } from "next";
import { ConsolePage } from "@/src/components/developer/console-page";
import { C, DocHeader } from "@/src/components/developer/prose";

export const metadata: Metadata = { title: "Live console — Unform developer docs" };

export default function LiveConsolePage() {
  return (
    <>
      <DocHeader
        eyebrow="Tools"
        title="Live console"
        lead={
          <>
            Send real turns and actions to this engine and inspect exactly what came back: the <C>TurnResponse</C> JSON, <C>actionTrace</C>, revisions and
            errors. The SDK client&apos;s <C>fetch</C> is wrapped to record each request; nothing here is simulated, and session tokens are redacted.
          </>
        }
      />
      <ConsolePage />
    </>
  );
}
