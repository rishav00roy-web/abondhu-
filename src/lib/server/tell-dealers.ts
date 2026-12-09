import "server-only";
import { ALERT_TITLE, alertText, placeLabel } from "@/lib/dealer-alert";
import { sendMail } from "@/lib/server/mail";
import { supabaseAdmin } from "@/lib/server/supabase-admin";
import { SITE_URL } from "@/lib/site-data";

// Supabase returns an embedded row as an object (or, without generated types, maybe an array).
const one = <T,>(v: T | T[] | null | undefined): T | null => (Array.isArray(v) ? v[0] : v) ?? null;

export interface AlertPickup {
  code: string;
  pincode: string;
  customer_note: string | null;
  pincodes: unknown; // embedded { area_name }
}

/**
 * Tells approved dealers covering the pickup's pincode about it: an in-app
 * notifications row and an email each. Dealers already told about this pickup
 * are skipped, so calling it again never sends twice to the same dealer.
 * `only` limits it to one dealer (the one the customer asked for).
 * Returns how many dealers were told now.
 */
export async function tellDealers(p: AlertPickup, only?: string): Promise<number> {
  const db = supabaseAdmin();
  let q = db
    .from("vendor_service_areas")
    .select("vendor_id, vendors!inner(status, profile:profiles!vendors_id_fkey!inner(email, is_blocked))")
    .eq("pincode", p.pincode)
    .eq("vendors.status", "approved")
    .eq("vendors.profile.is_blocked", false);
  if (only) q = q.eq("vendor_id", only);
  const [{ data: rows, error }, told] = await Promise.all([
    q,
    db.from("notifications").select("profile_id").eq("title", ALERT_TITLE).eq("body", p.code),
  ]);
  if (error) throw error;
  if (told.error) throw told.error;
  const already = new Set((told.data ?? []).map((r) => r.profile_id as string));
  const dealers = (rows ?? [])
    .map((r) => ({
      id: r.vendor_id as string,
      email: one(one(r.vendors as unknown as { profile: { email: string | null } })?.profile)?.email ?? null,
    }))
    .filter((d) => !already.has(d.id));
  if (dealers.length === 0) return 0;

  const ins = await db.from("notifications").insert(
    dealers.map((d) => ({ profile_id: d.id, channel: "in_app", title: ALERT_TITLE, body: p.code, sent_at: new Date().toISOString() })),
  );
  if (ins.error) throw ins.error;

  const where = placeLabel(p.pincode, one(p.pincodes as { area_name: string | null }[] | null)?.area_name);
  const text = alertText({ place: where, note: p.customer_note, code: p.code, siteUrl: SITE_URL, forYou: !!only });
  const sent = await Promise.allSettled(dealers.filter((d) => d.email).map((d) => sendMail(d.email!, `${ALERT_TITLE}: ${where}`, text)));
  for (const r of sent) if (r.status === "rejected") console.error("pickup email failed", r.reason);
  return dealers.length;
}
