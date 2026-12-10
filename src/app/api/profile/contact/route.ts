import { codeIsFresh } from "@/lib/fresh-code";
import { errorResponse, HttpError, requireNoOpenPickup, requireUser, supabaseAdmin } from "@/lib/server/supabase-admin";
import { isValid } from "@/lib/vendor";

export const runtime = "nodejs";

/**
 * Changes the registered mobile or email. The browser must first log in again with a code sent to
 * the registered email; the login token says so (codeIsFresh), so a borrowed phone can't do it.
 */
export async function POST(req: Request) {
  try {
    const user = await requireUser(req);
    const token = req.headers.get("authorization")!.replace(/^Bearer\s+/i, "");
    if (!codeIsFresh(token)) throw new HttpError(401, "Please enter the code we emailed you first.");
    await requireNoOpenPickup(user.id);
    const { phone, email } = (await req.json()) as { phone?: string; email?: string };
    const db = supabaseAdmin();

    if (phone !== undefined) {
      if (!isValid.mobile(phone)) throw new HttpError(400, "Enter a 10-digit mobile number starting with 6, 7, 8 or 9.");
      const { error } = await db.from("profiles").update({ phone: "+91" + phone }).eq("id", user.id);
      if (error?.code === "23505") throw new HttpError(409, "This mobile number is already used by another account.");
      if (error) throw error;
    }
    if (email !== undefined) {
      const next = email.trim().toLowerCase();
      if (!/^\S+@\S+\.\S+$/.test(next) || next.length > 200) throw new HttpError(400, "Enter a valid email address.");
      const { error } = await db.auth.admin.updateUserById(user.id, { email: next, email_confirm: true });
      if (error) throw new HttpError(409, /already|exists|registered/i.test(error.message) ? "This email is already used by another account." : "Could not change the email. Please try again.");
      const p = await db.from("profiles").update({ email: next }).eq("id", user.id);
      if (p.error) throw p.error;
    }
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
