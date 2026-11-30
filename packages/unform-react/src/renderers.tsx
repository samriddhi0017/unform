"use client";

/**
 * Minimal, accessible default renderers for component schema v1.
 * Semantic HTML only; class names are prefixed `unform-` so hosts can style
 * them. All values are rendered as React text (escaped); nothing is injected
 * as HTML.
 */
import { formatInr, type ActionDescriptor, type ProductView } from "@unform-ai/core";
import { useUnform } from "./provider";
import type { UnformComponentMap, UnformComponentProps, UnformFallbackProps } from "./types";

function ActionButtons({
  actions,
  onAction,
  label,
}: {
  actions: ActionDescriptor[];
  onAction: (d: ActionDescriptor) => void;
  label?: string;
}) {
  const { busy } = useUnform();
  if (actions.length === 0) return null;
  return (
    <div className="unform-actions" role="group" aria-label={label ?? "Actions"}>
      {actions.map((a) => (
        <button
          key={a.id}
          type="button"
          className={`unform-action unform-action--${a.style}`}
          data-action={a.action}
          data-requires-confirmation={a.requiresConfirmation ? "true" : undefined}
          disabled={busy}
          onClick={() => onAction(a)}
        >
          {a.label}
        </button>
      ))}
    </div>
  );
}

function ProductSpecs({ product }: { product: ProductView }) {
  return (
    <dl className="unform-specs">
      <dt>Price</dt>
      <dd>{formatInr(product.priceInr)}</dd>
      <dt>Battery</dt>
      <dd>{product.batteryMah} mAh</dd>
      <dt>Rear camera</dt>
      <dd>{product.rearCameraMp} MP</dd>
      <dt>Memory</dt>
      <dd>
        {product.ramGb} GB RAM / {product.storageGb} GB storage
      </dd>
      <dt>Chipset</dt>
      <dd>{product.chipset}</dd>
      <dt>Display</dt>
      <dd>{product.display}</dd>
      <dt>Stock</dt>
      <dd>{product.stock > 0 ? `${product.stock} in stock` : "Out of stock"}</dd>
    </dl>
  );
}

function ProductArticle({
  product,
  actions,
  onAction,
  highlight,
}: {
  product: ProductView;
  actions: ActionDescriptor[];
  onAction: (d: ActionDescriptor) => void;
  highlight?: string;
}) {
  const name = `${product.brand} ${product.model}`;
  return (
    <article className="unform-product" aria-label={name} data-product-id={product.id}>
      <h3 className="unform-product__name">
        {product.position ? <span className="unform-product__position">{product.position}. </span> : null}
        {name}
      </h3>
      <p className="unform-product__price">{formatInr(product.priceInr)}</p>
      {highlight ? <p className="unform-product__highlight">{highlight}</p> : null}
      <ProductSpecs product={product} />
      {product.reasons.length > 0 ? (
        <ul className="unform-product__reasons">
          {product.reasons.map((r, i) => (
            <li key={i}>{r}</li>
          ))}
        </ul>
      ) : null}
      <p className="unform-demo-label">Demo data</p>
      <ActionButtons actions={actions} onAction={onAction} label={`Actions for ${name}`} />
    </article>
  );
}

function ProductGrid({ component, onAction }: UnformComponentProps<"product_grid">) {
  const { title, subtitle, filters, products, productActions } = component.props;
  return (
    <section className="unform-component unform-product-grid" aria-label={title} data-component-id={component.id}>
      <h2 className="unform-title">{title}</h2>
      {subtitle ? <p className="unform-subtitle">{subtitle}</p> : null}
      {filters.length > 0 ? (
        <ul className="unform-filters" aria-label="Active filters">
          {filters.map((f) => (
            <li key={f.key} className="unform-filter">
              {f.label}
            </li>
          ))}
        </ul>
      ) : null}
      {products.length > 0 ? (
        <ol className="unform-product-list">
          {products.map((p) => (
            <li key={p.id}>
              <ProductArticle product={p} actions={productActions[p.id] ?? []} onAction={onAction} />
            </li>
          ))}
        </ol>
      ) : (
        <p className="unform-empty">No products match.</p>
      )}
      <ActionButtons actions={component.actions} onAction={onAction} />
    </section>
  );
}

function ProductCard({ component, onAction }: UnformComponentProps<"product_card">) {
  return (
    <section className="unform-component unform-product-card" data-component-id={component.id}>
      <ProductArticle
        product={component.props.product}
        actions={component.actions}
        onAction={onAction}
        highlight={component.props.highlight}
      />
    </section>
  );
}

function ComparisonTable({ component, onAction }: UnformComponentProps<"comparison_table">) {
  const { title, products, rows, note, productActions } = component.props;
  return (
    <section className="unform-component unform-comparison" data-component-id={component.id}>
      <table className="unform-comparison__table">
        <caption>{title}</caption>
        <thead>
          <tr>
            <th scope="col">Specification</th>
            {products.map((p) => (
              <th key={p.id} scope="col">
                {p.brand} {p.model}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              <th scope="row">{row.label}</th>
              {row.values.map((v, i) => (
                <td key={i} className={row.bestIndex === i ? "unform-best" : undefined}>
                  {row.bestIndex === i ? (
                    <>
                      <strong>{v}</strong> <span className="unform-best__label">(best)</span>
                    </>
                  ) : (
                    v
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {products.some((p) => (productActions[p.id] ?? []).length > 0) ? (
          <tfoot>
            <tr>
              <th scope="row">Actions</th>
              {products.map((p) => (
                <td key={p.id}>
                  <ActionButtons
                    actions={productActions[p.id] ?? []}
                    onAction={onAction}
                    label={`Actions for ${p.brand} ${p.model}`}
                  />
                </td>
              ))}
            </tr>
          </tfoot>
        ) : null}
      </table>
      {note ? <p className="unform-note">{note}</p> : null}
      <p className="unform-demo-label">Demo data</p>
      <ActionButtons actions={component.actions} onAction={onAction} />
    </section>
  );
}

function Explanation({ component, onAction }: UnformComponentProps<"explanation">) {
  const { title, body, source } = component.props;
  return (
    <section className="unform-component unform-explanation" data-component-id={component.id}>
      <h2 className="unform-title">{title}</h2>
      <p className="unform-body">{body}</p>
      <p className="unform-source">Source: {source}</p>
      <ActionButtons actions={component.actions} onAction={onAction} />
    </section>
  );
}

function Clarification({ component, onAction }: UnformComponentProps<"clarification">) {
  const { sendTurn, busy } = useUnform();
  const { question, suggestions } = component.props;
  return (
    <section className="unform-component unform-clarification" data-component-id={component.id}>
      <p className="unform-question">{question}</p>
      {suggestions.length > 0 ? (
        <div className="unform-suggestions" role="group" aria-label="Suggested replies">
          {suggestions.map((s, i) => (
            <button
              key={i}
              type="button"
              className="unform-suggestion"
              disabled={busy}
              onClick={() => void sendTurn(s)}
            >
              {s}
            </button>
          ))}
        </div>
      ) : null}
      <ActionButtons actions={component.actions} onAction={onAction} />
    </section>
  );
}

function OrderSummary({ component, onAction }: UnformComponentProps<"order_summary">) {
  const { product, quantity, unitPriceInr, totalInr, note } = component.props;
  return (
    <section className="unform-component unform-order-summary" aria-label="Order summary" data-component-id={component.id}>
      <h2 className="unform-title">Order summary (draft)</h2>
      <dl className="unform-specs">
        <dt>Item</dt>
        <dd>
          {product.brand} {product.model}
        </dd>
        <dt>Quantity</dt>
        <dd>{quantity}</dd>
        <dt>Unit price</dt>
        <dd>{formatInr(unitPriceInr)}</dd>
        <dt>Total</dt>
        <dd>{formatInr(totalInr)}</dd>
        <dt>Status</dt>
        <dd>Draft, simulated. No payment is taken.</dd>
      </dl>
      <p className="unform-note">{note}</p>
      <ActionButtons actions={component.actions} onAction={onAction} />
    </section>
  );
}

function Receipt({ component, onAction }: UnformComponentProps<"receipt">) {
  const { reference, lines, totalInr, createdAt, note } = component.props;
  return (
    <section className="unform-component unform-receipt" aria-label="Receipt" data-component-id={component.id}>
      <h2 className="unform-title">Simulated order placed</h2>
      <p className="unform-reference">
        Reference: <strong>{reference}</strong>
      </p>
      <table className="unform-receipt__table">
        <caption>Order lines</caption>
        <thead>
          <tr>
            <th scope="col">Item</th>
            <th scope="col">Qty</th>
            <th scope="col">Unit price</th>
            <th scope="col">Line total</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((l) => (
            <tr key={l.productId}>
              <td>
                {l.brand} {l.model}
              </td>
              <td>{l.quantity}</td>
              <td>{formatInr(l.unitPriceInr)}</td>
              <td>{formatInr(l.lineTotalInr)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" colSpan={3}>
              Total
            </th>
            <td>{formatInr(totalInr)}</td>
          </tr>
        </tfoot>
      </table>
      <p className="unform-meta">
        Status: simulated. Created <time dateTime={createdAt}>{createdAt}</time>
      </p>
      <p className="unform-note">{note}</p>
      <ActionButtons actions={component.actions} onAction={onAction} />
    </section>
  );
}

function ErrorNotice({ component, onAction }: UnformComponentProps<"error">) {
  const { code, message, retryable } = component.props;
  return (
    <div className="unform-component unform-error" role="alert" data-component-id={component.id}>
      <p className="unform-error__message">{message}</p>
      <p className="unform-error__code">
        Error code: {code}
        {retryable ? ". You can try again." : ""}
      </p>
      <ActionButtons actions={component.actions} onAction={onAction} />
    </div>
  );
}

export const defaultRenderers: Required<UnformComponentMap> = {
  product_grid: ProductGrid,
  product_card: ProductCard,
  comparison_table: ComparisonTable,
  explanation: Explanation,
  clarification: Clarification,
  order_summary: OrderSummary,
  receipt: Receipt,
  error: ErrorNotice,
};

const MAX_SUMMARY_CHARS = 2000;

function summarize(raw: unknown): string {
  let text: string;
  try {
    text = JSON.stringify(raw, null, 2) ?? String(raw);
  } catch {
    text = "[unserializable payload]";
  }
  return text.length > MAX_SUMMARY_CHARS ? `${text.slice(0, MAX_SUMMARY_CHARS)}\n… (truncated)` : text;
}

/** Readable, text-only fallback for components that fail validation or have an unknown type. */
export function DefaultFallback({ type, error, raw }: UnformFallbackProps) {
  return (
    <div className="unform-component unform-fallback" role="note" data-component-type={type}>
      <p className="unform-fallback__title">Unsupported component: {type}</p>
      <p className="unform-fallback__error">{error}</p>
      <pre className="unform-fallback__json">{summarize(raw)}</pre>
    </div>
  );
}
