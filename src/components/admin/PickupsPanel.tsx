"use client";

// Admin: pickups customers have booked that are not finished yet, most urgent first
// (no dealer covers the area, no dealer after an hour, past the customer's chosen time).
// Every dealer covering the pincode is told about a new pickup; the first to accept takes it.
// Waiting pickups also list those dealers with a one-tap WhatsApp message (wa.me can't send by itself).
import { ScrapStrip } from "@/components/site/ScrapPhoto";
import { CalendarClock, Eye, MapPin, MessageCircle, Phone, Truck } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { OPEN_PICKUP, PICKUP_STATUS_TEXT, pickupFlag, preferredOf, sortPickups, waited, type PickupFlag } from "@/lib/admin-ops";
import { cn } from "@/lib/utils";
import { alertText, FIRST_PICK_MINUTES, placeLabel, whatsappLink } from "@/lib/dealer-alert";
import { SITE_URL } from "@/lib/site-data";
import { getSupabase } from "@/lib/supabase";
import { openPhoto } from "./open-photo";
import { photoWhich, sortPhotos } from "@/lib/booking";
import { mapsLink, pointOf } from "@/lib/vendor-home";

interface Row {
  id: string;
  code: string;
  status: string;
  pincode: string;
  customer_note: string | null;
  requested_at: string;
  customer: { full_name: string | null; phone: string | null } | null;
  address: { line1: string; latitude: number | string | null; longitude: number | string | null } | null;
  photos: { storage_path: string }[];
  place: { area_name: string | null } | null;
  preferred: { business_name: string | null } | null; // "same dealer as last time"
  preferred_vendor_id: string | null;
}

/** An approved dealer and the pincodes they cover. */
interface Dealer {
  name: string;
  phone: string;
  pincodes: string[];
}

const FLAG: Record<Exclude<PickupFlag, null>, { text: string; cls: string }> = {
  no_cover: { text: "No dealer covers this area", cls: "bg-red-50 text-danger" },
  unclaimed: { text: "No dealer after 1 hour", cls: "bg-red-50 text-danger" },
  late: { text: "Past the chosen time", cls: "bg-red-50 text-danger" },
  today: { text: "Due today", cls: "bg-gold/20 text-navy" },
};

const FILTERS = [
  { id: "waiting", label: "Waiting for a dealer" },
  { id: "moving", label: "Dealer on it" },
  { id: "all", label: "All open" },
] as const;

export function PickupsPanel({ version, filter, onFilter, readOnly = false }: { version: number; filter: string; onFilter: (f: string) => void; readOnly?: boolean }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState("");
  const [dealers, setDealers] = useState<Dealer[]>([]);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const sb = getSupabase();
    if (!sb) return;
    Promise.all([
      sb.from("pickups")
        .select("id, code, status, pincode, customer_note, requested_at, customer:profiles!pickups_customer_id_fkey(full_name, phone), address:addresses!pickups_address_id_fkey(line1, latitude, longitude), photos:pickup_photos(storage_path), place:pincodes(area_name), preferred_vendor_id, preferred:vendors!pickups_preferred_vendor_id_fkey(business_name)")
        .in("status", [...OPEN_PICKUP])
        .order("requested_at")
        .limit(200),
      sb.from("vendors")
        .select("business_name, profile:profiles!vendors_id_fkey(full_name, phone), areas:vendor_service_areas(pincode)")
        .eq("status", "approved"),
    ]).then(([picks, vends]) => {
      const e = picks.error ?? vends.error;
      if (e) return setError(e.message);
      setNow(new Date());
      setRows(picks.data as unknown as Row[]);
      type V = { business_name: string | null; profile: { full_name: string | null; phone: string | null } | null; areas: { pincode: string }[] };
      setDealers(
        (vends.data as unknown as V[])
          .filter((v) => v.profile?.phone)
          .map((v) => ({ name: v.business_name || v.profile!.full_name || "Dealer", phone: v.profile!.phone!, pincodes: v.areas.map((a) => a.pincode) })),
      );
    });
  }, [version]);

  const covered = useMemo(() => new Set(dealers.flatMap((d) => d.pincodes)), [dealers]);
  const sorted = useMemo(() => (rows ? sortPickups(rows, covered, now) : null), [rows, covered, now]);
  const count = (f: string) => sorted?.filter((p) => f === "all" || (f === "waiting") === (p.status === "requested")).length ?? 0;
  const shown = sorted?.filter((p) => filter === "all" || (filter === "waiting") === (p.status === "requested")) ?? null;

  if (error) return <p role="alert" className="rounded-lg bg-red-50 p-3 text-danger">{error}</p>;

  return (
    <section className="grid gap-4" aria-busy={rows === null}>
      <div role="group" aria-label="Show pickups" className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            aria-pressed={filter === f.id}
            onClick={() => onFilter(f.id)}
            className={cn(
              "flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest",
              filter === f.id ? "border-navy bg-navy text-white" : "border-line bg-white text-navy hover:border-navy",
            )}
          >
            {f.label} <span className={cn("tabular-nums", filter === f.id ? "text-white/80" : "text-muted")}>{rows ? count(f.id) : ""}</span>
          </button>
        ))}
      </div>
      {shown === null ? (
        <div className="grid gap-4 md:grid-cols-2">{[0, 1].map((i) => <div key={i} className="h-48 animate-pulse rounded-xl bg-white motion-reduce:animate-none" />)}</div>
      ) : shown.length === 0 ? (
        <div className="flex flex-col items-center rounded-xl border border-dashed border-line bg-white px-6 py-12 text-center">
          <span className="grid size-12 place-items-center rounded-full bg-sand"><Truck className="size-6 text-navy" aria-hidden /></span>
          <p className="mt-4 font-serif text-xl text-navy">{filter === "waiting" ? "Every pickup has a dealer" : "No open pickups here"}</p>
          <p className="mt-2 max-w-md text-sm text-muted">New bookings from the website show here. The ones that need you come first.</p>
        </div>
      ) : (
        <ul className="grid items-start gap-4 md:grid-cols-2">
          {shown.map((p) => <PickupCard key={p.id} p={p} now={now} flag={pickupFlag(p, covered, now)} dealers={dealers} onError={setError} readOnly={readOnly} />)}
        </ul>
      )}
    </section>
  );
}

function PickupCard({ p, now, flag, dealers, onError, readOnly }: { p: Row; now: Date; flag: PickupFlag; dealers: Dealer[]; onError: (m: string) => void; readOnly: boolean }) {
  const pref = preferredOf(p.customer_note, p.requested_at);
  const note = pref ? pref.rest : p.customer_note;
  return (
    <li className={cn("grid gap-2 rounded-xl border bg-white p-4 text-sm shadow-sm", flag && flag !== "today" ? "border-danger/40" : "border-line")}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono font-semibold text-navy">{p.code}</span>
        {flag && <span className={cn("rounded-full px-2 py-0.5 text-xs font-bold", FLAG[flag].cls)}>{FLAG[flag].text}</span>}
        <span className="ml-auto text-xs text-muted" title={new Date(p.requested_at).toLocaleString("en-IN")}>booked {waited(p.requested_at, now)} ago</span>
      </div>
      <p className="text-xs font-semibold uppercase tracking-wide text-forest">{PICKUP_STATUS_TEXT[p.status] ?? p.status}</p>
      {pref && (
        <p className="flex items-center gap-1.5 font-semibold text-navy"><CalendarClock className="size-4 text-forest" aria-hidden /> {pref.label}</p>
      )}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="font-semibold text-ink">{p.customer?.full_name ?? "Customer"}</span>
        {p.customer?.phone && (
          <a href={`tel:${p.customer.phone}`} className="inline-flex min-h-8 items-center gap-1.5 font-mono text-forest underline">
            <Phone className="size-3.5" aria-hidden /> {p.customer.phone}
          </a>
        )}
      </div>
      <p className="text-muted">
        {p.address?.line1 ? `${p.address.line1}, ` : ""}{placeLabel(p.pincode, p.place?.area_name)}
        {pointOf(p.address) && (
          <a href={mapsLink(p.address!.line1, p.pincode, pointOf(p.address))} target="_blank" rel="noreferrer" className="ml-2 inline-flex items-center gap-1 text-forest underline">
            <MapPin className="size-3.5" aria-hidden /> Map pin
          </a>
        )}
      </p>
      <ScrapStrip text={note} />
      {note && <p className="text-ink">{note}</p>}
      {p.preferred_vendor_id && p.status === "requested" && (
        <p className="text-xs font-semibold text-forest">Asked for the same dealer: {p.preferred?.business_name || "last dealer"} (first {FIRST_PICK_MINUTES} min)</p>
      )}
      {p.photos.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {sortPhotos(p.photos.map((ph) => ph.storage_path)).map((path) => (
            <button
              key={path}
              type="button"
              onClick={() => openPhoto(path, "pickup-photos").catch((e: Error) => onError(e.message))}
              className="flex min-h-9 items-center gap-1.5 rounded-full border border-line px-3 text-sm hover:border-navy"
            >
              <Eye className="size-4" aria-hidden /> {photoWhich(path) === "all" ? "All scrap" : photoWhich(path) ? `Item ${photoWhich(path)}` : "Scrap photo"}
            </button>
          ))}
        </div>
      )}
      {p.status === "requested" && !readOnly && <DealerWhatsApp pickup={p} dealers={dealers.filter((d) => d.pincodes.includes(p.pincode))} />}
    </li>
  );
}

/** One WhatsApp button per dealer covering the pickup's pincode, with the new-pickup message filled in. */
function DealerWhatsApp({ pickup: p, dealers }: { pickup: Row; dealers: Dealer[] }) {
  if (dealers.length === 0) return <p className="border-t border-line pt-2 text-xs text-danger">No approved dealer covers {p.pincode} yet. Call a nearby dealer, or sign one up there.</p>;
  const text = alertText({ place: placeLabel(p.pincode, p.place?.area_name), note: p.customer_note, code: p.code, siteUrl: SITE_URL });
  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
      <span className="text-xs text-muted">Tell dealers:</span>
      {dealers.map((d) => (
        <a
          key={d.phone}
          href={whatsappLink(d.phone, text)}
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-9 items-center gap-1.5 rounded-full border border-line px-3 text-sm hover:border-navy"
        >
          <MessageCircle className="size-4 text-[#1F8F4E]" aria-hidden /> {d.name}
        </a>
      ))}
    </div>
  );
}
