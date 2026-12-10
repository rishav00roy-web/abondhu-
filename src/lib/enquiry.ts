// Bulk and regular pickup requests from businesses and housing societies (/business, /societies).
// Plain functions with no imports, so they run on the server, in the browser and in `npm test`.

export type EnquiryKind = "business" | "society" | "contact" | "vehicle";

export const FREQUENCIES = [
  ["once", "Just once"],
  ["weekly", "Every week"],
  ["fortnightly", "Every 2 weeks"],
  ["monthly", "Every month"],
] as const;
export type Frequency = (typeof FREQUENCIES)[number][0];

/** Pickup days, the same as the working hours (no Sundays). */
export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

/** Vehicles for scrapping (/vehicle). The request keeps the registration number in org_name and this in org_type. */
export const VEHICLE_TYPES = ["Scooter or bike", "Car", "Auto-rickshaw", "Truck, bus or tractor", "Other"] as const;

export const BUSINESS_TYPES = ["Shop", "Office", "Hotel or restaurant", "School or college", "Tea estate", "Factory or warehouse", "Other"] as const;

/** Vehicle photo: one picture, up to 5 MB (same as the storage bucket). */
export const PHOTO_MAX_BYTES = 5 * 1024 * 1024;
const PHOTO_EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/** File extension for an allowed photo, or null when it is missing, too big or not a jpeg/png/webp. */
export function photoExt(file: { type: string; size: number } | null | undefined): string | null {
  if (!file || file.size <= 0 || file.size > PHOTO_MAX_BYTES) return null;
  return PHOTO_EXT[file.type] ?? null;
}

/** A checked request, ready to save. Phone is +91 and 10 digits. */
export interface Enquiry {
  kind: EnquiryKind;
  name: string;
  phone: string;
  org_name: string | null;
  org_type: string | null;
  homes: number | null;
  pincode: string | null;
  address: string | null;
  frequency: Frequency | null;
  preferred_day: string | null;
  note: string | null;
  /** Vehicle requests: path of the photo in the private enquiry-photos bucket. */
  photo_path?: string | null;
}

/** Trims, squeezes spaces and cuts to max letters; empty becomes null. */
const text = (v: unknown, max: number): string | null => {
  const s = typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "";
  return s || null;
};

/**
 * Checks what the form sent. Returns the request, or the name of the first field to fix.
 * The database checks the same limits again (migration 20261209120000_enquiries.sql).
 */
export function checkEnquiry(raw: Record<string, unknown>): { ok: true; value: Enquiry } | { ok: false; field: string } {
  const kind = raw.kind === "business" || raw.kind === "society" || raw.kind === "contact" || raw.kind === "vehicle" ? raw.kind : null;
  if (!kind) return { ok: false, field: "kind" };
  const name = text(raw.name, 100);
  if (!name) return { ok: false, field: "name" };
  const digits = String(raw.phone ?? "").replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "");
  if (!/^[6-9]\d{9}$/.test(digits)) return { ok: false, field: "phone" };
  if (kind === "contact") {
    const note = text(raw.note, 500);
    if (!note) return { ok: false, field: "note" };
    return {
      ok: true,
      value: { kind, name, phone: "+91" + digits, org_name: null, org_type: null, homes: null, pincode: null, address: null, frequency: null, preferred_day: null, note },
    };
  }
  const org_name = text(raw.org_name, 120);
  if (!org_name) return { ok: false, field: "org_name" };
  const pincode = String(raw.pincode ?? "").trim();
  if (!/^[1-9]\d{5}$/.test(pincode)) return { ok: false, field: "pincode" };
  if (kind === "vehicle") {
    const org_type = (VEHICLE_TYPES as readonly string[]).find((t) => t === raw.org_type);
    if (!org_type) return { ok: false, field: "org_type" };
    return {
      ok: true,
      value: { kind, name, phone: "+91" + digits, org_name: org_name.toUpperCase(), org_type, homes: null, pincode, address: text(raw.address, 300), frequency: null, preferred_day: null, note: text(raw.note, 500) },
    };
  }
  const frequency = FREQUENCIES.find(([f]) => f === raw.frequency)?.[0];
  if (!frequency) return { ok: false, field: "frequency" };

  const org_type = kind === "business" ? (BUSINESS_TYPES as readonly string[]).find((t) => t === raw.org_type) ?? null : null;
  let homes: number | null = null;
  if (kind === "society" && raw.homes !== undefined && raw.homes !== "") {
    homes = Number(raw.homes);
    if (!Number.isInteger(homes) || homes < 1 || homes > 100000) return { ok: false, field: "homes" };
  }
  const day = (WEEKDAYS as readonly string[]).find((d) => d === raw.preferred_day) ?? null;

  return {
    ok: true,
    value: {
      kind, name, phone: "+91" + digits, org_name, org_type, homes, pincode,
      address: text(raw.address, 300),
      frequency,
      preferred_day: frequency === "once" ? null : day,
      note: text(raw.note, 500),
    },
  };
}

export const frequencyLabel = (f: string) => FREQUENCIES.find(([k]) => k === f)?.[1] ?? f;

/** "Every week, on Saturday" or "Just once". */
export const scheduleLabel = (e: { frequency: string | null; preferred_day: string | null }) =>
  e.frequency ? frequencyLabel(e.frequency) + (e.preferred_day ? `, on ${e.preferred_day}` : "") : "";

/** The email the team gets for a new request. */
export function enquiryEmail(e: Enquiry, siteUrl: string): { subject: string; text: string } {
  if (e.kind === "contact") {
    return {
      subject: `New message from ${e.name}`,
      text: [`From: ${e.name}, ${e.phone}`, "", e.note ?? "", "", `See it on ${siteUrl}/admin`].join("\n"),
    };
  }
  if (e.kind === "vehicle") {
    return {
      subject: `New vehicle scrapping request: ${e.org_type}, ${e.org_name}`,
      text: [`Vehicle: ${e.org_type}, registration ${e.org_name}`, `Contact: ${e.name}, ${e.phone}`, `Where: ${e.address ? e.address + ", " : ""}${e.pincode ?? ""}`, e.note ? `Note: ${e.note}` : "", "", `See it, with the vehicle photo, on ${siteUrl}/admin`]
        .filter((l, i, a) => l !== "" || a[i - 1] !== "")
        .join("\n"),
    };
  }
  const who = e.kind === "society" ? "Society" : "Business";
  return {
    subject: `New ${who.toLowerCase()} pickup request: ${e.org_name}`,
    text: [
      `${who}: ${e.org_name}${e.org_type ? ` (${e.org_type})` : ""}${e.homes ? `, about ${e.homes} homes` : ""}`,
      `Contact: ${e.name}, ${e.phone}`,
      `Where: ${e.address ? e.address + ", " : ""}${e.pincode ?? ""}`,
      `Pickups: ${scheduleLabel(e)}`,
      e.note ? `Note: ${e.note}` : "",
      "",
      `See it on ${siteUrl}/admin`,
    ].filter((l, i, a) => l !== "" || a[i - 1] !== "").join("\n"),
  };
}
