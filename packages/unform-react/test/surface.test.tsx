import { describe, expect, it } from "vitest";
import type { ReactNode } from "react";
import { renderToString } from "react-dom/server";
import type { ActionDescriptor, ClientState, UnformClient } from "@unform-ai/core";
import { UnformProvider, UnformSurface, type UnformComponentProps } from "../src/index";
import { clarification, productGrid } from "../../unform-core/test/fixtures";

function fakeClient() {
  const invoked: Array<{ action: string; input: unknown }> = [];
  const state: ClientState = { sessionId: "sess_0123456789", sessionToken: "t", revision: 1 };
  const fail = () => Promise.reject(new Error("not used in this test"));
  const client: UnformClient = {
    state,
    createSession: fail,
    getSession: fail,
    deleteSession: fail,
    sendTurn: fail,
    invokeAction: (action, input) => {
      invoked.push({ action, input });
      return fail();
    },
  };
  return { client, invoked };
}

function render(node: ReactNode, client = fakeClient().client) {
  return renderToString(
    <UnformProvider client={client} autoStart={false}>
      {node}
    </UnformProvider>,
  );
}

const explanation = {
  id: "exp-1",
  type: "explanation",
  actions: [],
  props: { topic: "processor", title: "What is a processor?", body: "The chipset runs apps.", source: "glossary" },
};

describe("UnformSurface (server render)", () => {
  it("renders default semantic renderers for valid components", () => {
    const html = render(<UnformSurface ui={[productGrid, clarification, explanation]} />);
    expect(html).toContain('class="unform-surface"');
    expect(html).toContain("<h2 class=\"unform-title\">Phones under ₹20,000</h2>");
    expect(html).toContain("Novex Pulse 5G");
    expect(html).toContain("₹18,999");
    expect(html).toContain('data-action="select_product"');
    expect(html).toContain("Demo data");
    expect(html).toContain("Did you mean ₹20,000 or ₹2,000?");
    expect(html).toContain('class="unform-suggestion"');
    expect(html).toContain("What is a processor?");
    expect(html).not.toContain("unform-fallback");
  });

  it("uses a custom component mapping before the defaults", () => {
    function MyGrid({ component }: UnformComponentProps<"product_grid">) {
      return <p className="my-grid">{component.props.products.length} custom phones</p>;
    }
    const html = render(<UnformSurface components={{ product_grid: MyGrid }} ui={[productGrid, explanation]} />);
    expect(html).toContain('<p class="my-grid">2<!-- --> custom phones</p>');
    expect(html).not.toContain("Novex Pulse 5G");
    expect(html).toContain("What is a processor?");
  });

  it("renders unknown components as escaped readable text, never as HTML", () => {
    const hostile = {
      id: "x-1",
      type: "hologram",
      props: { html: "<script>alert('pwned')</script><img src=x onerror=alert(1)>" },
    };
    const html = render(<UnformSurface ui={[hostile, explanation]} />);
    expect(html).toContain("unform-fallback");
    expect(html).toContain("Unsupported component: <!-- -->hologram");
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<img");
    expect(html).toContain("What is a processor?");
  });

  it("supports a custom fallback renderer", () => {
    const html = render(
      <UnformSurface ui={[{ type: "mystery" }]} fallback={({ type }) => <em className="mine">skipped {type}</em>} />,
    );
    expect(html).toContain('<em class="mine">skipped <!-- -->mystery</em>');
  });

  it("wires component actions to client.invokeAction(descriptor.action, descriptor.input)", async () => {
    const { client, invoked } = fakeClient();
    let captured: ((d: ActionDescriptor) => void) | null = null;
    function Capture({ component, onAction }: UnformComponentProps<"product_grid">) {
      captured = onAction;
      return <span>{component.id}</span>;
    }
    render(<UnformSurface components={{ product_grid: Capture }} ui={[productGrid]} />, client);
    expect(captured).not.toBeNull();
    captured!({ id: "a1", action: "select_product", label: "Select", input: { productId: "demo-phone-01" }, style: "primary", requiresConfirmation: false });
    await new Promise((r) => setTimeout(r, 0));
    expect(invoked).toEqual([{ action: "select_product", input: { productId: "demo-phone-01" } }]);
  });

  it("renders nothing but the container when there is no UI yet", () => {
    expect(render(<UnformSurface />)).toBe('<div class="unform-surface" aria-live="polite" aria-busy="false"></div>');
  });
});
