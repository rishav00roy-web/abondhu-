import { checkEnquiry, enquiryEmail, photoExt } from "@/lib/enquiry";
import { sendMail } from "@/lib/server/mail";
import { errorResponse, HttpError, supabaseAdmin } from "@/lib/server/supabase-admin";
import { CONTACT_EMAIL, SITE_URL } from "@/lib/site-data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PER_IP = 5;
const WINDOW_MS = 10 * 60_000;
const PER_PHONE_DAY = 3;
// shortcut: counted per server instance and lost on restart; the per-phone daily limit below is the durable one.
const recent = new Map<string, number[]>();

function allowed(ip: string): boolean {
  const now = Date.now();
  const times = (recent.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (times.length >= PER_IP) return false;
  if (recent.size > 5000) recent.clear();
  recent.set(ip, [...times, now]);
  return true;
}

/**
 * A business or housing society asks for a bulk or regular pickup. No login needed.
 * Saved for the admin page, and emailed to the team when email is set up.
 */
export async function POST(req: Request) {
  try {
    // The form sends multipart (the vehicle form carries a photo); plain JSON still works.
    let raw: Record<string, unknown> | null = null;
    let photo: File | null = null;
    if ((req.headers.get("content-type") ?? "").includes("multipart/form-data")) {
      const fd = await req.formData().catch(() => null);
      if (fd) {
        const f = fd.get("photo");
        photo = f instanceof File && f.size > 0 ? f : null;
        fd.delete("photo");
        raw = Object.fromEntries(fd);
      }
    } else {
      raw = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    }
    if (!raw || typeof raw !== "object") throw new HttpError(400, "bad_request");
    // Hidden "website" box: people never see it, simple bots fill it in. Pretend it worked.
    if (raw.website) return Response.json({ ok: true });

    const ip = req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
    if (!allowed(ip)) throw new HttpError(429, "too_many");

    const checked = checkEnquiry(raw);
    if (!checked.ok) return Response.json({ error: "invalid", field: checked.field }, { status: 400 });
    const e = checked.value;
    const ext = photo ? photoExt(photo) : null;
    if (e.kind === "vehicle" && !ext) return Response.json({ error: "invalid", field: "photo" }, { status: 400 });

    const db = supabaseAdmin();
    const since = new Date(Date.now() - 24 * 60 * 60_000).toISOString();
    const { count, error: countErr } = await db.from("enquiries").select("id", { count: "exact", head: true }).eq("phone", e.phone).gte("created_at", since);
    if (countErr) throw countErr;
    if ((count ?? 0) >= PER_PHONE_DAY) throw new HttpError(429, "too_many");

    let photo_path: string | null = null;
    if (photo && ext) {
      photo_path = `${crypto.randomUUID()}.${ext}`;
      const up = await db.storage.from("enquiry-photos").upload(photo_path, photo, { contentType: photo.type });
      if (up.error) throw up.error;
    }
    const { error } = await db.from("enquiries").insert(photo_path ? { ...e, photo_path } : e);
    if (error) {
      if (photo_path) await db.storage.from("enquiry-photos").remove([photo_path]).catch(() => {});
      throw error;
    }

    const mail = enquiryEmail(e, SITE_URL);
    await sendMail(CONTACT_EMAIL, mail.subject, mail.text).catch((err) => console.error("enquiry email failed", err));
    return Response.json({ ok: true });
  } catch (err) {
    return errorResponse(err);
  }
}
