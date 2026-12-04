import { errorResponse, HttpError, requireEditableVendor, supabaseAdmin } from "@/lib/server/supabase-admin";
import { photoFrom, PHOTO_EXT } from "@/lib/server/photo";
import { PHOTO_TYPES, type PhotoType } from "@/lib/vendor";

export const runtime = "nodejs";

/** Vendor uploads one photo. Stored in the private vendor-docs bucket under their own folder. */
export async function POST(req: Request) {
  try {
    const user = await requireEditableVendor(req);
    const form = await req.formData();
    const docType = String(form.get("doc_type")) as PhotoType;
    if (!PHOTO_TYPES.includes(docType)) throw new HttpError(400, "Unknown photo type.");
    const file = photoFrom(form, "file");

    const db = supabaseAdmin();

    const path = `${user.id}/${docType}-${Date.now()}.${PHOTO_EXT[file.type]}`;
    const up = await db.storage.from("vendor-docs").upload(path, file, { contentType: file.type, upsert: false });
    if (up.error) throw up.error;

    const ins = await db.from("vendor_documents").insert({ vendor_id: user.id, doc_type: docType, storage_path: path });
    if (ins.error) {
      const rm = await db.storage.from("vendor-docs").remove([path]);
      // Rare double failure: the file stays without a record, so name it for whoever cleans up storage.
      if (rm.error) console.error("upload: file left without a record, remove by hand:", path, rm.error.message);
      throw ins.error;
    }

    // Only now, with the new photo safely saved, remove the others of the same kind. Read after the
    // insert and keep only the newest (same time: highest id), so a double tap still leaves exactly one.
    const { data: kind, error: readErr } = await db.from("vendor_documents").select("id, storage_path")
      .eq("vendor_id", user.id).eq("doc_type", docType)
      .order("uploaded_at", { ascending: false }).order("id", { ascending: false });
    if (readErr) throw readErr;
    const old = kind.slice(1);
    if (old.length) {
      // Files first, then their records: if either step fails, the records still list what the
      // next upload must clean up, so no photo file is ever left without a record.
      const rm = await db.storage.from("vendor-docs").remove(old.map((d) => d.storage_path));
      if (rm.error) throw rm.error;
      const del = await db.from("vendor_documents").delete().in("id", old.map((d) => d.id));
      if (del.error) throw del.error;
    }
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
