import { errorResponse, getRuntime } from "@/src/server/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Demo catalog for the conventional storefront list. All entries are synthetic. */
export async function GET() {
  try {
    const rt = await getRuntime();
    const products = await rt.repo.listProducts();
    return Response.json({ notice: "Synthetic demo data. Fictional models; not live retailer prices.", products }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    return errorResponse(err);
  }
}
