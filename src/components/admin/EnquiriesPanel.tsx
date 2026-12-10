"use client";

// Admin: bulk and regular pickup requests from businesses and housing societies (/business, /societies).
// The team calls back, agrees a day and arranges a dealer, then marks the request done.
import { ScrapStrip, ScrapThumb } from "@/components/site/ScrapPhoto";
import { VEHICLE_PHOTO } from "@/lib/site-data";
import { Building2, Check, Phone } from "lucide-react";
import { useEffect, useState } from "react";
import { scheduleLabel } from "@/lib/enquiry";
import { getSupabase } from "@/lib/supabase";
import { Panel, Skeleton } from "./AdminHome";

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

export function EnquiriesPanel({ version }: { version: number }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [photos, setPhotos] = useState<Record<string, string>>({}); // photo_path -> short-lived link

  useEffect(() => {
    const sb = getSupabase();
    if (!sb) return;
    sb.from("enquiries")
      .select("id, kind, name, phone, org_name, org_type, homes, pincode, address, frequency, preferred_day, note, photo_path, created_at")
      .eq("status", "new")
      .order("created_at", { ascending: false })
      .limit(50)
      .then(({ data, error }) => {
        if (error) return setError(error.message);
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
  }

  return (
    <Panel title={rows && rows.length ? `Requests and messages · ${rows.length}` : "Requests and messages"} icon={Building2}>
      {error ? (
        <p className="text-sm text-danger">{error}</p>
      ) : rows === null ? (
        <Skeleton rows={2} />
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted">No new requests. Forms from the Businesses, Societies, Vehicle and Contact pages show here.</p>
      ) : (
        <ul className="grid gap-3">
          {rows.map((e) => (
            <li key={e.id} className="grid gap-1 rounded-lg border border-line p-3 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full bg-forest/10 px-2 py-0.5 text-xs font-bold text-forest">{e.kind === "contact" ? "Message" : e.kind === "vehicle" ? `Vehicle · ${e.org_type}` : e.kind === "society" ? "Society" : e.org_type ?? "Business"}</span>
                <span className="text-xs text-muted">
                  {new Date(e.created_at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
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
              <button
                type="button"
                disabled={busy === e.id}
                onClick={() => done(e.id)}
                className="mt-1 flex min-h-10 items-center gap-1.5 justify-self-start rounded-full border border-line px-3 text-sm font-semibold text-navy hover:border-navy disabled:opacity-50"
              >
                <Check className="size-4" aria-hidden /> Called, mark done
              </button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
