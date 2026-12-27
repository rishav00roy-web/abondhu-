import { errorResponse, HttpError, requireAdmin, supabaseAdmin } from "@/lib/server/supabase-admin";

export const runtime = "nodejs";

const BUCKETS = ["vendor-docs", "pickup-photos"];

/** Short-lived link (5 minutes) for an admin to view a vendor's photo or a pickup's scrap photo. */
export async function POST(req: Request) {
  try {
    const { path, bucket = "vendor-docs" } = (await req.json()) as { path?: string; bucket?: string };
    if (!path || !BUCKETS.includes(bucket)) throw new HttpError(400, "Missing photo.");
    // Viewers may open scrap photos, never dealers' ID documents.
    await requireAdmin(req, { allowViewer: bucket === "pickup-photos" });
    const { data, error } = await supabaseAdmin().storage.from(bucket).createSignedUrl(path, 300);
    if (error || !data) throw new HttpError(404, "Photo not found.");
    return Response.json({ url: data.signedUrl });
  } catch (e) {
    return errorResponse(e);
  }
}
