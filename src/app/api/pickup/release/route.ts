import { FIRST_PICK_MINUTES } from "@/lib/dealer-alert";
import { tellDealers } from "@/lib/server/tell-dealers";
import { errorResponse, supabaseAdmin } from "@/lib/server/supabase-admin";

export const runtime = "nodejs";

/**
 * Called every 5 minutes by a Supabase cron job (see migration 20261209090000_same_dealer.sql).
 * For each open pickup whose customer asked for the same dealer as last time and that
 * dealer has not accepted within FIRST_PICK_MINUTES, tells every other dealer in the area.
 *
 * Needs no login: it only sends alerts that are already due, each one once
 * (others_told_at is claimed in one update, and dealers already told are skipped),
 * so calling it more often changes nothing. If telling the dealers fails, the pickup
 * is handed back and the next run tries again.
 */
export async function POST() {
  try {
    const db = supabaseAdmin();
    const due = new Date(Date.now() - FIRST_PICK_MINUTES * 60_000).toISOString();
    // Claim the due pickups in one update, so two runs at once can't both take one.
    const { data, error } = await db
      .from("pickups")
      .update({ others_told_at: new Date().toISOString() })
      .eq("status", "requested")
      .not("preferred_vendor_id", "is", null)
      .is("others_told_at", null)
      .lt("requested_at", due)
      .select("id, code, pincode, customer_note, pincodes(area_name)");
    if (error) throw error;
    let told = 0;
    for (const p of data ?? []) {
      try {
        told += await tellDealers(p);
      } catch (e) {
        // Hand it back so the next run tries again; dealers already told are skipped then.
        console.error("release: could not tell dealers", p.code, e);
        await db.from("pickups").update({ others_told_at: null }).eq("id", p.id);
      }
    }
    return Response.json({ pickups: data?.length ?? 0, told });
  } catch (e) {
    return errorResponse(e);
  }
}
