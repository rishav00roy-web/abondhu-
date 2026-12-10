import { digitsOnly, isValidAadhaar } from "@/lib/aadhaar";
import { encryptAadhaar } from "@/lib/server/aadhaar-crypto";
import { errorResponse, HttpError, requireNoOpenPickup, requireUser, supabaseAdmin } from "@/lib/server/supabase-admin";

export const runtime = "nodejs";

/** Saves the customer's Aadhaar (optional): encrypted in the vault, last 4 digits on their profile. */
export async function POST(req: Request) {
  try {
    const user = await requireUser(req);
    await requireNoOpenPickup(user.id);
    const { aadhaar, consent } = (await req.json()) as { aadhaar?: string; consent?: boolean };
    const digits = digitsOnly(aadhaar ?? "");
    if (!consent) throw new HttpError(400, "Please tick the box to agree before saving your Aadhaar.");
    if (!isValidAadhaar(digits)) throw new HttpError(400, "This Aadhaar number is not correct. Check all 12 digits on the card, one may be typed wrong.");

    const db = supabaseAdmin();
    const last4 = digits.slice(-4);
    const vault = await db.from("customer_aadhaar_vault").upsert({
      profile_id: user.id,
      aadhaar_ciphertext: encryptAadhaar(digits),
      aadhaar_last4: last4,
      consent_at: new Date().toISOString(),
    });
    if (vault.error) throw vault.error;
    const profile = await db.from("profiles").update({ aadhaar_last4: last4 }).eq("id", user.id);
    if (profile.error) throw profile.error;
    return Response.json({ ok: true, last4 });
  } catch (e) {
    return errorResponse(e);
  }
}

/** Removes it: the encrypted number and the last 4 digits. */
export async function DELETE(req: Request) {
  try {
    const user = await requireUser(req);
    await requireNoOpenPickup(user.id);
    const db = supabaseAdmin();
    const vault = await db.from("customer_aadhaar_vault").delete().eq("profile_id", user.id);
    if (vault.error) throw vault.error;
    const profile = await db.from("profiles").update({ aadhaar_last4: null }).eq("id", user.id);
    if (profile.error) throw profile.error;
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
