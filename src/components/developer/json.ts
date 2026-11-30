/** Pretty-print JSON for display as text. Shared by Server and Client Components. */
export function json(value: unknown): string {
  return JSON.stringify(value, null, 2) ?? "undefined";
}
