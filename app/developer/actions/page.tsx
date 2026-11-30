import type { Metadata } from "next";
import { ActionsReference } from "@/src/components/developer/capabilities-view";
import { A, C, DocHeader, P } from "@/src/components/developer/prose";

export const metadata: Metadata = { title: "Actions — Unform developer docs" };

export default function ActionsPage() {
  return (
    <>
      <DocHeader
        eyebrow="Reference"
        title="Actions"
        lead={
          <>
            Every action this running engine has registered, read live from <C>GET /api/capabilities</C>. Input tables are generated from each action&apos;s Zod
            schema via <C>z.toJSONSchema</C>, so they cannot drift from the code.
          </>
        }
      />
      <P>
        Components carry action descriptors; a client sends <C>{"{ action, input }"}</C> to <C>POST /api/action</C>, and only actions marked{" "}
        <C>exposedToUi</C> are accepted there. The engine calls the others itself while planning a turn. See <A href="/developer/server">Server actions</A> to
        register your own.
      </P>
      <ActionsReference />
    </>
  );
}
