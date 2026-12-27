import "server-only";
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { EDITABLE_STATUSES, type VendorStatus } from "@/lib/vendor";

let admin: SupabaseClient | null = null;

/** Service-role client: bypasses row level security. Server only. */
export function supabaseAdmin(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase is not configured on the server");
  admin ??= createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return admin;
}

/** Pincodes where bookings are open now (the `pincodes` table). */
export async function activePincodes(): Promise<string[]> {
  const { data, error } = await supabaseAdmin().from("pincodes").select("pincode").eq("is_active", true);
  if (error) throw error;
  return data.map((r) => r.pincode as string);
}

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** The signed-in user from the request's bearer token, or a 401. */
export async function requireUser(req: Request): Promise<User> {
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) throw new HttpError(401, "Please log in again.");
  const { data, error } = await supabaseAdmin().auth.getUser(token);
  if (error || !data.user) throw new HttpError(401, "Please log in again.");
  return data.user;
}

/** An admin. With `allowViewer`, a view-only admin ("viewer", for example an investor) is let in too. */
export async function requireAdmin(req: Request, { allowViewer = false } = {}): Promise<User> {
  const user = await requireUser(req);
  const { data } = await supabaseAdmin().from("profiles").select("role, is_blocked").eq("id", user.id).single();
  const ok = data?.role === "admin" || (allowViewer && data?.role === "viewer");
  if (!ok || data?.is_blocked) throw new HttpError(403, "Admins only.");
  return user;
}

/** The signed-in vendor, only while their application can still be changed. */
export async function requireEditableVendor(req: Request): Promise<User> {
  const user = await requireUser(req);
  const { data } = await supabaseAdmin().from("vendors").select("status").eq("id", user.id).single();
  if (!data) throw new HttpError(400, "Please finish the first steps first.");
  if (!EDITABLE_STATUSES.includes(data.status as VendorStatus)) throw new HttpError(409, "Your application is already sent.");
  return user;
}

/** The signed-in vendor, only once an admin has approved them. */
export async function requireApprovedVendor(req: Request): Promise<User> {
  const user = await requireUser(req);
  const { data } = await supabaseAdmin().from("vendors").select("status").eq("id", user.id).single();
  if (data?.status !== "approved") throw new HttpError(403, "Only approved vendors can do this.");
  return user;
}

/**
 * True when this Aadhaar (by its keyed hash) is already saved for someone else:
 * any vendor other than `vendorId`, or any worker. One Aadhaar = one person on Abondhu.
 */
export async function aadhaarTaken(hmac: string, vendorId?: string): Promise<boolean> {
  const db = supabaseAdmin();
  const [v, s] = await Promise.all([
    db.from("vendor_aadhaar_vault").select("vendor_id").eq("aadhaar_hmac", hmac).maybeSingle(),
    db.from("staff_aadhaar_vault").select("staff_id").eq("aadhaar_hmac", hmac).maybeSingle(),
  ]);
  if (v.error) throw v.error;
  if (s.error) throw s.error;
  return !!s.data || (!!v.data && v.data.vendor_id !== vendorId);
}

/** While a pickup is booked and not finished, the customer's details stay as they are (the database checks the same). */
export async function requireNoOpenPickup(uid: string) {
  const { count, error } = await supabaseAdmin()
    .from("pickups")
    .select("id", { count: "exact", head: true })
    .eq("customer_id", uid)
    .not("status", "in", "(completed,cancelled)");
  if (error) throw error;
  if (count) throw new HttpError(409, "You have a pickup booked. You can change your details after it is done or cancelled.");
}

export function errorResponse(e: unknown) {
  if (e instanceof HttpError) return Response.json({ error: e.message }, { status: e.status });
  console.error(e);
  return Response.json({ error: "Something went wrong. Please try again." }, { status: 500 });
}
