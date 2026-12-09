import { tellDealers } from "@/lib/server/tell-dealers";
import { errorResponse, HttpError, requireUser, supabaseAdmin } from "@/lib/server/supabase-admin";

export const runtime = "nodejs";

/**
 * Called right after a customer books. Tells every approved dealer who covers the
 * pickup's pincode; the first to tap Accept on their home screen gets it
 * (accept_pickup() in the database makes sure only one can).
 * If the customer asked for the same dealer as last time, only that dealer is told
 * now; /api/pickup/release tells the others if they don't accept in time.
 * Safe to call twice: a dealer already told is not told again. Admins can also send
 * the same message on WhatsApp from the admin page (wa.me links need a person).
 */
export async function POST(req: Request) {
  try {
    const user = await requireUser(req);
    const { pickupId } = (await req.json()) as { pickupId?: string };

    const { data: p } = await supabaseAdmin()
      .from("pickups")
      .select("code, customer_id, status, pincode, customer_note, preferred_vendor_id, pincodes(area_name)")
      .eq("id", pickupId ?? "")
      .maybeSingle();
    if (!p || p.customer_id !== user.id) throw new HttpError(404, "Pickup not found.");
    if (p.status !== "requested") return Response.json({ told: 0 });

    const told = await tellDealers(p, p.preferred_vendor_id ?? undefined);
    return Response.json({ told });
  } catch (e) {
    return errorResponse(e);
  }
}
