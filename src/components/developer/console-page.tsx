"use client";
/**
 * Live console page: an SDK client whose fetch is wrapped by the recorder,
 * so every row and JSON view comes from a real request this page made.
 */
import { useState } from "react";
import { createUnformClient } from "@unform-ai/core";
import { UnformProvider } from "@unform-ai/react";
import { RuntimeGrid } from "./capabilities-view";
import { LiveConsole } from "./live-console";
import { Callout } from "./prose";
import { createRecorder } from "./recorder";
import { useCapabilities } from "./use-capabilities";

export function ConsolePage() {
  const [recorder] = useState(createRecorder);
  const [client] = useState(() => createUnformClient({ baseUrl: "", fetch: recorder.fetch }));
  const caps = useCapabilities();
  return (
    <>
      {caps.status === "ok" && <RuntimeGrid doc={caps.doc} />}
      {caps.status === "error" && (
        <Callout tone="warn" title="GET /api/capabilities failed">
          {caps.message}
        </Callout>
      )}
      <div className="mt-8">
        <UnformProvider client={client}>
          <LiveConsole recorder={recorder} actions={caps.status === "ok" ? caps.doc.actions : []} />
        </UnformProvider>
      </div>
    </>
  );
}
