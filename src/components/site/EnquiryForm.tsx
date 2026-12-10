"use client";

import { ArrowRight, Camera, CheckCircle2, LoaderCircle } from "lucide-react";
import { type FormEvent, useState } from "react";
import { BUSINESS_TYPES, type EnquiryKind, FREQUENCIES, photoExt, VEHICLE_TYPES, WEEKDAYS } from "@/lib/enquiry";
import { SCRAP_ITEMS, VEHICLE_PHOTO } from "@/lib/site-data";
import { cn } from "@/lib/utils";
import { ScrapThumb } from "./ScrapPhoto";
import { ScrapList } from "./ScrapPicker";

const ALL_ITEMS = SCRAP_ITEMS.map((i) => i.name);
import { btn } from "./ui";

const field =
  "h-12 w-full rounded-sm border border-navy/15 bg-white px-3.5 text-base text-ink transition-colors duration-200 sm:text-[15px] placeholder:text-faint hover:border-navy/40 focus:border-navy focus:outline-none focus:ring-2 focus:ring-gold/60 aria-[invalid=true]:border-danger";
const label = "text-[11px] font-bold uppercase tracking-[0.15em] text-navy";

const FIX: Record<string, string> = {
  name: "Please enter your name.",
  phone: "Enter a 10-digit mobile number starting with 6, 7, 8 or 9.",
  org_name: "Please enter the name.",
  pincode: "Enter a 6-digit pincode.",
  homes: "Enter the number of homes, or leave it empty.",
  note: "Please write your message.",
  frequency: "Please choose how often.",
  org_type: "Please choose the kind of vehicle.",
  photo: "Please add a photo of the vehicle (JPG, PNG or WebP, up to 5 MB).",
};

/** One short form for both businesses and societies. Saved for the admin, who calls back. */
export function EnquiryForm({ kind }: { kind: EnquiryKind }) {
  const society = kind === "society";
  const contact = kind === "contact";
  const vehicle = kind === "vehicle";
  const [frequency, setFrequency] = useState<string>(society ? "monthly" : "once");
  const [kinds, setKinds] = useState<string[]>([]);
  const [vtype, setVtype] = useState<string>(VEHICLE_TYPES[0]);
  const [photo, setPhoto] = useState<{ file: File; url: string } | null>(null);
  const [bad, setBad] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = new FormData(e.currentTarget);
    body.set("kind", kind);
    // Picked scrap kinds go at the front of the note, so the admin sees them (with photos) without a new column.
    if (kinds.length) body.set("note", [`Scrap: ${kinds.join("; ")}.`, String(body.get("note") ?? "").trim()].filter(Boolean).join(" ").slice(0, 500));
    body.delete("photo");
    if (vehicle) {
      if (!photo || !photoExt(photo.file)) {
        setBad("photo");
        document.getElementById("enq-photo")?.focus();
        return;
      }
      body.set("photo", photo.file);
    }
    setState("sending");
    setError("");
    try {
      const res = await fetch("/api/enquiry", { method: "POST", body });
      const r = (await res.json().catch(() => ({}))) as { field?: string; error?: string };
      if (res.ok) return setState("sent");
      setState("idle");
      if (r.field) {
        setBad(r.field);
        document.getElementById(`enq-${r.field}`)?.focus();
        return;
      }
      setError(r.error === "too_many" ? "We already have your request. We will call you soon." : "Something went wrong. Please try again, or message us on WhatsApp.");
    } catch {
      setState("idle");
      setError("No connection. Please check your internet and try again.");
    }
  }

  if (state === "sent") {
    return (
      <div role="status" className="grid justify-items-start gap-3 border border-forest/20 bg-white p-6 sm:p-8">
        <CheckCircle2 className="size-8 text-forest" aria-hidden />
        <p className="font-serif text-2xl text-navy">Thank you. We have your {contact ? "message" : "request"}.</p>
        <p className="max-w-[48ch] text-[15px] font-light leading-relaxed text-muted">
          {contact ? "We will call or message you back within one working day." : vehicle ? "We will call you within one working day with the next steps and the papers needed." : <>We will call you within one working day to agree a {society ? "pickup day" : "pickup"} and match you with a verified dealer near you.
          Outside Jorhat, we keep your request and call you as soon as dealers in your area join.</>}
        </p>
      </div>
    );
  }

  const props = (name: string) => ({
    id: `enq-${name}`,
    name,
    "aria-invalid": bad === name,
    "aria-describedby": bad === name ? "enq-msg" : undefined,
    onChange: () => bad === name && setBad(null),
    className: field,
  });

  return (
    <form noValidate onSubmit={submit} className="grid gap-5 border border-navy/10 bg-white p-5 sm:p-8">
      {contact ? (
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="grid gap-2">
            <label htmlFor="enq-name" className={label}>Your name</label>
            <input {...props("name")} maxLength={100} autoComplete="name" />
          </div>
          <div className="grid gap-2">
            <label htmlFor="enq-phone" className={label}>Mobile number</label>
            <input {...props("phone")} type="tel" inputMode="tel" maxLength={14} autoComplete="tel-national" placeholder="98640 12345" />
          </div>
          <div className="grid gap-2 sm:col-span-2">
            <label htmlFor="enq-note" className={label}>Your message</label>
            <textarea {...props("note")} rows={5} maxLength={500} className={cn(field, "h-auto py-3")} placeholder="Ask us anything about a pickup, a dealer or the compost kit" />
          </div>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="grid gap-2">
            <label htmlFor="enq-org_name" className={label}>{vehicle ? "Registration number" : society ? "Society or township" : "Business name"}</label>
            <input {...props("org_name")} maxLength={120} autoComplete={vehicle ? "off" : "organization"} placeholder={vehicle ? "AS03 AB 1234" : society ? "Green Park Apartments" : "Das Traders"} />
          </div>
          {society ? (
            <div className="grid gap-2">
              <label htmlFor="enq-homes" className={label}>About how many homes</label>
              <input {...props("homes")} inputMode="numeric" maxLength={6} placeholder="120" />
            </div>
          ) : (
            <div className="grid gap-2">
              <label htmlFor="enq-org_type" className={label}>{vehicle ? "Vehicle" : "Type"}</label>
              <div className="flex items-center gap-2">
                {vehicle && <ScrapThumb src={VEHICLE_PHOTO[vtype] ?? null} />}
                <select
                  {...props("org_type")}
                  className={cn(field, "min-w-0 flex-1")}
                  defaultValue={vehicle ? VEHICLE_TYPES[0] : BUSINESS_TYPES[0]}
                  onChange={(e) => {
                    if (bad === "org_type") setBad(null);
                    setVtype(e.target.value);
                  }}
                >
                  {(vehicle ? VEHICLE_TYPES : BUSINESS_TYPES).map((t) => <option key={t}>{t}</option>)}
                </select>
              </div>
            </div>
          )}
          <div className="grid gap-2">
            <label htmlFor="enq-name" className={label}>Your name</label>
            <input {...props("name")} maxLength={100} autoComplete="name" />
          </div>
          <div className="grid gap-2">
            <label htmlFor="enq-phone" className={label}>Mobile number</label>
            <input {...props("phone")} type="tel" inputMode="tel" maxLength={14} autoComplete="tel-national" placeholder="98640 12345" />
          </div>
          <div className="grid gap-2">
            <label htmlFor="enq-address" className={label}>Area and city</label>
            <input {...props("address")} maxLength={300} autoComplete="address-level2" placeholder="AT Road, Jorhat" />
          </div>
          <div className="grid gap-2">
            <label htmlFor="enq-pincode" className={label}>Pincode</label>
            <input {...props("pincode")} inputMode="numeric" maxLength={6} autoComplete="postal-code" placeholder="785001" />
          </div>
          {!vehicle && <div className="grid gap-2">
            <label htmlFor="enq-frequency" className={label}>How often</label>
            <select {...props("frequency")} value={frequency} onChange={(e) => setFrequency(e.target.value)}>
              {FREQUENCIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>}
          {!vehicle && frequency !== "once" && (
            <div className="grid gap-2">
              <label htmlFor="enq-preferred_day" className={label}>Best day</label>
              <select {...props("preferred_day")} defaultValue="Saturday">
                {WEEKDAYS.map((d) => <option key={d}>{d}</option>)}
              </select>
            </div>
          )}
          {!vehicle && (
            <fieldset className="grid gap-2 sm:col-span-2">
              <legend className={cn(label, "mb-2")}>What scrap <span className="font-normal normal-case tracking-normal text-muted">(tap all that apply)</span></legend>
              <ScrapList label="What scrap" options={ALL_ITEMS} selected={kinds} onPick={(k) => setKinds((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k]))} />
              {kinds.length > 0 && <p className="text-sm text-forest">{kinds.length} picked: {kinds.join(", ")}</p>}
            </fieldset>
          )}
          {vehicle && (
            <div className="grid gap-2 sm:col-span-2">
              <span className={label}>Photo of your vehicle</span>
              <label
                htmlFor="enq-photo"
                className={cn(
                  "flex cursor-pointer items-center gap-4 rounded-sm border border-dashed p-3 transition-colors duration-200 hover:border-navy focus-within:ring-2 focus-within:ring-gold/60",
                  bad === "photo" ? "border-danger" : "border-navy/25",
                )}
              >
                {photo ? (
                  // eslint-disable-next-line @next/next/no-img-element -- local preview of the picked file
                  <img src={photo.url} alt="Your vehicle" className="size-20 rounded-md object-cover" />
                ) : (
                  <span className="grid size-20 place-items-center rounded-md bg-cream text-forest"><Camera className="size-6" aria-hidden /></span>
                )}
                <span className="text-sm text-muted">
                  <b className="block font-semibold text-navy">{photo ? "Change photo" : "Add a photo"}</b>
                  The whole vehicle, from the front or side. JPG, PNG or WebP, up to 5 MB.
                </span>
                <input
                  id="enq-photo"
                  name="photo"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  capture="environment"
                  aria-invalid={bad === "photo"}
                  aria-describedby={bad === "photo" ? "enq-msg" : undefined}
                  className="sr-only"
                  onChange={(ev) => {
                    const f = ev.target.files?.[0];
                    if (photo) URL.revokeObjectURL(photo.url);
                    setPhoto(f ? { file: f, url: URL.createObjectURL(f) } : null);
                    if (bad === "photo") setBad(null);
                  }}
                />
              </label>
            </div>
          )}
          <div className="grid gap-2 sm:col-span-2">
            <label htmlFor="enq-note" className={label}>{vehicle ? "Model, year and condition" : "About how much, and anything else"} <span className="font-normal normal-case tracking-normal text-muted">(optional)</span></label>
            <textarea {...props("note")} rows={3} maxLength={500} className={cn(field, "h-auto py-3")} placeholder={vehicle ? "Maruti 800, 2004, not running" : society ? "Newspaper, cartons and bottles from every floor" : "Cartons and plastic, about 200 kg a month"} />
          </div>
        </div>
      )}
      {/* Hidden from people; bots that fill every box get a polite "ok" and nothing is saved. */}
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] size-px opacity-0" />
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <button type="submit" disabled={state === "sending"} className={cn(btn.base, btn.primary, "w-full sm:w-auto")}>
          {state === "sending" ? (
            <>Sending <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" aria-hidden /></>
          ) : (
            <>{contact ? "Send message" : "Send request"} <ArrowRight className="size-4" aria-hidden /></>
          )}
        </button>
        <p id="enq-msg" aria-live="polite" className={cn("text-sm", bad || error ? "text-danger" : "text-muted")}>
          {bad ? FIX[bad] ?? "Please check the form." : error || (contact ? "We reply within one working day." : "Free. We call you back within one working day.")}
        </p>
      </div>
    </form>
  );
}
