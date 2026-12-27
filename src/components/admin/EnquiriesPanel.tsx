"use client";

// Admin: bulk and regular pickup requests from businesses and housing societies (/business, /societies).
// The team calls back, agrees a day and arranges a dealer, then marks the request done.
// Oldest first, since the one waiting longest should be called first; over a day is flagged.
import { ScrapStrip, ScrapThumb } from "@/components/site/ScrapPhoto";
import { VEHICLE_PHOTO } from "@/lib/site-data";
import { Building2, Check, Phone } from "lucide-react";
import { CALL_BACK_WITHIN, waited } from "@/lib/admin-ops";
import { cn } from "@/lib/utils";
import { useEffect, useState } from "react";
import { scheduleLabel } from "@/lib/enquiry";
import { getSupabase } from "@/lib/supabase";

interface Row {
  id: string;
  kind: "business" | "society" | "contact" | "vehicle";
  name: string;
  phone: string;
  org_name: string | null;
  org_type: string | null;
  homes: number | null;
  pincode: string | null;
  address: string | null;
  frequency: string | null;
  preferred_day: string | null;
  note: string | null;
  photo_path: string | null;
  created_at: string;
}

export function EnquiriesPanel({ version, onDone, readOnly = false }: { version: number; onDone: () => void; readOnly?: boolean }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [photos, setPhotos] = useState<Record<string, string>>({}); // photo_path -> short-lived link
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const sb = getSupabase();
    if (!sb) return;
    sb.from("enquiries")
      .select("id, kind, name, phone, org_name, org_type, homes, pincode, address, frequency, preferred_day, note, photo_path, created_at")
      .eq("status", "new")
      .order("created_at")
      .limit(200)
      .then(({ data, error }) => {
        if (error) return setError(error.message);
        setNow(new Date());
        setRows(data as Row[]);
        const paths = (data as Row[]).flatMap((r) => (r.photo_path ? [r.photo_path] : []));
        if (paths.length)
          sb.storage
            .from("enquiry-photos")
            .createSignedUrls(paths, 3600)
            .then(({ data: urls }) => setPhotos(Object.fromEntries((urls ?? []).flatMap((u) => (u.path && u.signedUrl ? [[u.path, u.signedUrl]] : [])))));
      });
  }, [version]);

  async function done(id: string) {
    const sb = getSupabase();
    if (!sb) return;
    setBusy(id);
    const { error } = await sb.from("enquiries").update({ status: "done" }).eq("id", id);
    setBusy(null);
    if (error) return setError(error.message);
    setRows((r) => r?.filter((x) => x.id !== id) ?? null);
    onDone();
  }

  if (error) return <p role="alert" className="rounded-lg bg-red-50 p-3 text-danger">{error}</p>;
  if (rows === null) return <div className="grid gap-4 md:grid-cols-2">{[0, 1].map((i) => <div key={i} className="h-40 animate-pulse rounded-xl bg-white motion-reduce:animate-none" />)}</div>;
  if (rows.length === 0)
    return (
      <div className="flex flex-col items-center rounded-xl border border-dashed border-line bg-white px-6 py-12 text-center">
        <span className="grid size-12 place-items-center rounded-full bg-sand"><Building2 className="size-6 text-navy" aria-hidden /></span>
        <p className="mt-4 font-serif text-xl text-navy">No one to call back</p>
        <p className="mt-2 max-w-md text-sm text-muted">Forms from the Businesses, Societies, Vehicle and Contact pages show here.</p>
      </div>
    );

  return (
    <section>
        <ul className="grid items-start gap-4 md:grid-cols-2">
          {rows.map((e) => (
            <li key={e.id} className={cn("grid gap-1 rounded-xl border bg-white p-4 text-sm shadow-sm", now.getTime() - new Date(e.created_at).getTime() > CALL_BACK_WITHIN ? "border-danger/40" : "border-line")}>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-forest/10 px-2 py-0.5 text-xs font-bold text-forest">{e.kind === "contact" ? "Message" : e.kind === "vehicle" ? `Vehicle · ${e.org_type}` : e.kind === "society" ? "Society" : e.org_type ?? "Business"}</span>
                {now.getTime() - new Date(e.created_at).getTime() > CALL_BACK_WITHIN && (
                  <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-bold text-danger">Waiting over a day</span>
                )}
                <span className="ml-auto text-xs text-muted" title={new Date(e.created_at).toLocaleString("en-IN")}>
                  {waited(e.created_at, now)} ago
                </span>
              </div>
              {e.org_name && <p className="font-semibold text-ink">{e.org_name}{e.homes ? ` · about ${e.homes} homes` : ""}</p>}
              <p className="text-ink">{e.name}</p>
              <a href={`tel:${e.phone}`} className="inline-flex items-center gap-1.5 justify-self-start font-mono text-forest underline">
                <Phone className="size-3.5" aria-hidden /> {e.phone}
              </a>
              {e.pincode && <p className="text-muted">{e.address ? `${e.address}, ` : ""}{e.pincode}</p>}
              {e.frequency && <p className="font-semibold text-navy">{scheduleLabel(e)}</p>}
              {e.kind === "vehicle" ? (
                e.photo_path && photos[e.photo_path] ? (
                  <a href={photos[e.photo_path]} target="_blank" rel="noreferrer" className="justify-self-start">
                    {/* eslint-disable-next-line @next/next/no-img-element -- short-lived private link */}
                    <img src={photos[e.photo_path]} alt={`Photo of vehicle ${e.org_name ?? ""}`} className="size-28 rounded-md object-cover" />
                  </a>
                ) : e.org_type && VEHICLE_PHOTO[e.org_type] ? (
                  <ScrapThumb src={VEHICLE_PHOTO[e.org_type]} className="size-16" />
                ) : null
              ) : (
                <ScrapStrip text={e.note} />
              )}
              {e.note && <p className="text-ink">{e.note}</p>}
              {!readOnly && <button
                type="button"
                disabled={busy === e.id}
                onClick={() => done(e.id)}
                className="mt-1 flex min-h-10 items-center gap-1.5 justify-self-start rounded-full border border-line px-3 text-sm font-semibold text-navy hover:border-navy disabled:opacity-50"
              >
                <Check className="size-4" aria-hidden /> Called, mark done
              </button>}
            </li>
          ))}
        </ul>
    </section>
  );
}
