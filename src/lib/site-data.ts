type Unit = "kg" | "pc";

/** Show rates on the home page (cards and scale). Set false to blur them again. */
export const SHOW_RATES = true;

/** Same-width stand-in for a hidden rate, so the real number never reaches the page: 12 → 88, 250 → 888. */
export const maskRate = (n: number) => Number(String(Math.round(n)).replace(/\d/g, "8"));

/** What dealers buy, with sample starting rates (Jorhat for now). */
export const BUY: { id: string; name: string; price: number; unit: Unit; examples: string; photo: string }[] = [
  { id: "paper", name: "Newspaper and books", price: 13, unit: "kg", examples: "Papers, copies, magazines", photo: "/scrap/tile-paper.webp" },
  { id: "cardboard", name: "Cardboard", price: 11, unit: "kg", examples: "Cartons and boxes", photo: "/scrap/tile-cardboard.webp" },
  { id: "metal", name: "Iron, steel and cans", price: 25, unit: "kg", examples: "Utensils, rods, tins", photo: "/scrap/tile-iron-steel.webp" },
  { id: "plastic", name: "Plastic bottles", price: 25, unit: "kg", examples: "PET bottles", photo: "/scrap/tile-plastic.webp" },
  { id: "ewaste", name: "Laptops and computers", price: 200, unit: "pc", examples: "Working or not", photo: "/scrap/laptop.webp" },
  { id: "appliance", name: "Fridges, ACs, washers", price: 300, unit: "pc", examples: "Any condition", photo: "/scrap/fridge-double-door.webp" },
];

/**
 * Full list on /rates: typical rates dealers pay, by kind. Abondhu does not buy scrap; the dealer agrees the rate at the door.
 * Starting figures are a market reference (Dec 2026); replace them with Jorhat dealers' own rates as they come in.
 */
export const RATE_LIST: {
  id: string;
  title: string;
  /** Booking scrap kind (SCRAP_TYPES in lib/booking) an item adds when tapped; an item's own `kind` wins. */
  kind: string;
  items: { name: string; price: number; unit: Unit; kind?: string }[];
}[] = [
  {
    id: "paper",
    title: "Paper",
    kind: "Newspaper and books",
    items: [
      { name: "Newspaper", price: 13, unit: "kg" },
      { name: "Cardboard boxes and cartons", price: 11, unit: "kg", kind: "Cardboard and cartons" },
      { name: "Books", price: 12, unit: "kg" },
      { name: "Copies and notebooks", price: 12, unit: "kg" },
      { name: "Office and white paper", price: 12, unit: "kg" },
      { name: "Magazines", price: 10, unit: "kg" },
      { name: "Juice and milk cartons", price: 5, unit: "kg" },
      { name: "Grey board", price: 3, unit: "kg", kind: "Cardboard and cartons" },
    ],
  },
  {
    id: "metal",
    title: "Metal",
    kind: "Iron and steel",
    items: [
      { name: "Iron", price: 25, unit: "kg" },
      { name: "Steel utensils", price: 45, unit: "kg" },
      { name: "Tin", price: 20, unit: "kg" },
      { name: "Aluminium", price: 150, unit: "kg", kind: "Aluminium, copper and brass" },
      { name: "Aluminium cans", price: 120, unit: "kg", kind: "Aluminium, copper and brass" },
      { name: "Brass", price: 450, unit: "kg", kind: "Aluminium, copper and brass" },
      { name: "Copper", price: 600, unit: "kg", kind: "Aluminium, copper and brass" },
    ],
  },
  {
    id: "plastic",
    title: "Plastic",
    kind: "Plastic",
    items: [
      { name: "PET bottles", price: 25, unit: "kg" },
      { name: "Plastic or fibre cooler body", price: 10, unit: "kg" },
      { name: "Polythene bags", price: 4, unit: "kg" },
    ],
  },
  {
    id: "ewaste",
    title: "E-waste",
    kind: "Old phones, laptops and TVs",
    items: [
      { name: "Laptop", price: 200, unit: "pc" },
      { name: "Desktop CPU", price: 250, unit: "pc" },
      { name: "Printer", price: 150, unit: "pc" },
      { name: "Old TV (CRT)", price: 100, unit: "pc" },
      { name: "Flat TV or monitor (LCD/LED)", price: 55, unit: "pc" },
      { name: "UPS with battery", price: 200, unit: "pc" },
      { name: "Inverter battery", price: 80, unit: "kg" },
      { name: "Mixed small e-waste", price: 15, unit: "kg" },
    ],
  },
  {
    id: "appliances",
    title: "Appliances",
    kind: "Old appliances (fridge, AC, cooler, washing machine)",
    items: [
      { name: "AC, 1 ton", price: 2000, unit: "pc" },
      { name: "AC, 1.5 ton", price: 2500, unit: "pc" },
      { name: "AC, 2 ton", price: 3000, unit: "pc" },
      { name: "Fridge, single door", price: 300, unit: "pc" },
      { name: "Fridge, double door", price: 400, unit: "pc" },
      { name: "Washing machine", price: 400, unit: "pc" },
      { name: "Microwave", price: 150, unit: "pc" },
      { name: "Geyser", price: 50, unit: "pc" },
      { name: "Metal cooler body", price: 15, unit: "kg" },
    ],
  },
  {
    id: "other",
    title: "Other",
    kind: "Mixed scrap",
    items: [
      { name: "Tyres", price: 8, unit: "kg" },
      { name: "Glass bottles", price: 1, unit: "kg" },
    ],
  },
];

/** Photo file for a rate item: public/scrap/<slug>.webp, e.g. "AC, 1.5 ton" -> "ac-1-5-ton". */
export const rateSlug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Home tile (booking kind) to its photo, public/scrap/<name>.webp (shown once the file exists). */
export const TILE_PHOTO: Record<string, string> = {
  "Newspaper and books": "tile-paper",
  "Cardboard and cartons": "tile-cardboard",
  Plastic: "tile-plastic",
  "Iron and steel": "tile-iron-steel",
  "Aluminium, copper and brass": "tile-copper-brass",
  "Old phones, laptops and TVs": "tile-phones-tvs",
};

/** Booking kind to its photo, for every form and list that shows picked scrap. Mixed and Other have none. */
export const KIND_PHOTO: Record<string, string> = { ...TILE_PHOTO, "Old appliances (fridge, AC, cooler, washing machine)": "fridge-double-door" };

/** "/scrap/<name>.webp" for a booking kind, or null when it has no photo. */
export const scrapPhoto = (kind: string) => (KIND_PHOTO[kind] ? `/scrap/${KIND_PHOTO[kind]}.webp` : null);

/** The booking kinds named in a saved note ("Plastic, about 4 kg; ..."), in list order. */
export const kindsIn = (text: string | null | undefined) => (text ? Object.keys(KIND_PHOTO).filter((k) => text.includes(k)) : []);

/** Vehicle request type to its photo. */
export const VEHICLE_PHOTO: Record<string, string> = {
  "Scooter or bike": "/scrap/vehicle-motorbike.webp",
  Car: "/scrap/vehicle-hatchback.webp",
  "Auto-rickshaw": "/scrap/vehicle-auto.webp",
  "Truck, bus or tractor": "/scrap/vehicle-cargo.webp",
};

/** Every rate-list item as a pickable scrap item, with its booking kind, section and photo. */
export const SCRAP_ITEMS = RATE_LIST.flatMap((s) =>
  s.items.map((i) => ({ name: i.name, price: i.price, unit: i.unit, kind: i.kind ?? s.kind, section: s.title, photo: `/scrap/${rateSlug(i.name)}.webp` })),
);
export type ScrapItemInfo = (typeof SCRAP_ITEMS)[number];
export const itemByName = (name: string) => SCRAP_ITEMS.find((i) => i.name === name);

/**
 * Turns what was tapped before login (rate items, or home-tile kinds) into item names for the booking rows:
 * a kind becomes its first item, unknown names are dropped, each once, at most `max`.
 */
export function toItemNames(names: readonly string[], max = 6): string[] {
  const out = names.map((n) => (itemByName(n) ? n : SCRAP_ITEMS.find((i) => i.kind === n)?.name)).filter((n): n is string => !!n);
  return [...new Set(out)].slice(0, max);
}

/** Our photo for a picked name: a rate item's own photo, else its kind's photo, else null. */
export const photoFor = (name: string) => itemByName(name)?.photo ?? scrapPhoto(name);

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const NAMED = [...SCRAP_ITEMS.map((i) => i.name), ...Object.keys(KIND_PHOTO)].sort((a, b) => b.length - a.length);
/**
 * The scrap items or kinds named in a saved note, like "Preferred: Thu, 3 PM. Newspaper, about 5 kg; Copper, about 2 kg"
 * or "Scrap: Newspaper; Copper." A name counts only as a whole entry, so "Aluminium" does not match "Aluminium cans".
 */
export function namesIn(text: string | null | undefined): string[] {
  if (!text) return [];
  return NAMED.filter((n) => new RegExp(`(?:^|[:;.] )${escapeRe(n)}(?=,|;|\\.|$)`).test(text)).sort((a, b) => text.indexOf(a) - text.indexOf(b));
}

/** Loads above this get a better rate: businesses and societies ask for a quote. */
export const BULK_KG = 500;

/**
 * Bookings are open in Jorhat only for now. Each locality with the pincodes its addresses use
 * (India Post offices plus local addresses). Picking an area turns the pincode box into a list of these.
 * Every pincode here must also be active in the `pincodes` table, or booking refuses it.
 */
export const AREA_PINS: Record<string, readonly string[]> = {
  "Gar-Ali": ["785001"],
  "AT Road": ["785001"],
  Tarajan: ["785001", "785006"],
  Pulibor: ["785006"],
  Cinnamara: ["785008"],
  Rowriah: ["785005"],
  "Na-Ali": ["785001", "785008"],
  "Bongal Pukhuri": ["785001"],
  Kenduguri: ["785001", "785010"],
  Lichubari: ["785008"],
  "Malow Ali": ["785001"],
};
export const LOCALITIES = Object.keys(AREA_PINS);
/** Last choice in the area list: the pincode is typed instead of picked. */
export const OTHER_AREA = "Elsewhere in Jorhat";

/** Pincode after the area changes: kept if the new area uses it, else the area's first. Typed areas keep it. */
export const pinForArea = (area: string, pin: string) => {
  const pins = AREA_PINS[area];
  return !pins || pins.includes(pin) ? pin : pins[0];
};

/** The address line as saved: the area added at the end, unless it is "Elsewhere" or the line already names it. */
export const withArea = (line: string, area: string) =>
  area === OTHER_AREA || line.toLowerCase().includes(area.toLowerCase()) ? line : `${line}, ${area}`;

/** The area a saved address line names. Booking adds it at the end (", Malow Ali"), so the last one named wins. */
export function areaInLine(line: string): string | undefined {
  const text = line.toLowerCase();
  let best: { area: string; at: number } | undefined;
  for (const area of LOCALITIES) {
    const at = text.lastIndexOf(area.toLowerCase());
    if (at >= 0 && (!best || at > best.at)) best = { area, at };
  }
  return best?.area;
}

/** A saved area and pincode (older bookings may not match): the pincode is kept, moving to "Elsewhere" if needed. */
export function matchAreaPin(area: string, pin: string): { area: string; pin: string } {
  const pins = AREA_PINS[area];
  if (!pins) return { area, pin };
  if (!pin) return { area, pin: pins[0] };
  return pins.includes(pin) ? { area, pin } : { area: OTHER_AREA, pin };
}
/** The live site address, used in emails and links. */
export const SITE_URL = "https://abondhu.com";

/** Who runs Abondhu and how to reach them. Used on the site, in structured data and in the agent files. */
export const COMPANY = "Lios Lab Private Limited";
export const CONTACT_EMAIL = "support@abondhu.com";
export const PHONE = "+91 91813 30755";
export const PHONE_E164 = "+919181330755";
export const WHATSAPP_URL = "https://wa.me/919181330755";

/** Pickup and working hours, shown in the FAQ, the booking section and the footer. Change them here only. */
export const HOURS = "Monday to Saturday, 9 AM to 6 PM";

/**
 * Customer questions, shown in the FAQ section and sent to Google as FAQPage data.
 * The first FAQ_SHOWN are always visible; the rest sit behind "More questions".
 */
export const FAQ_SHOWN = 5;
export const FAQS: { q: string; a: string }[] = [
  {
    q: "Does Abondhu buy my scrap?",
    a: "No. Abondhu is a free service that connects you with a verified scrap dealer near you. The dealer weighs your scrap in front of you, buys it and pays you directly.",
  },
  {
    q: "What scrap do dealers buy?",
    a: "Newspaper, books and copies, cardboard, iron, steel and cans, plastic bottles and hard plastic, old phones and laptops (working or not), and big appliances such as fridges, ACs and washing machines. Not glass, wet or food waste, medical waste, or anything hazardous such as paint, leaking batteries or gas cylinders. Not sure? Send us a photo on WhatsApp.",
  },
  {
    q: "How do I book a pickup, and is it free?",
    a: "Book on this site or send us a WhatsApp message on +91 91813 30755 with your address and what you have. Pickup is free and there is no minimum quantity. To change or cancel, just WhatsApp us.",
  },
  {
    q: "How are the price and weight decided?",
    a: "Each kind of scrap has a rate per kilo, or per piece for appliances and electronics. Rates move with the market and vary by city, so the dealer tells you the rate before weighing, and you only sell if you agree. Each kind is weighed separately on a digital scale you can read yourself, and every reading goes on your receipt.",
  },
  {
    q: "How and when do I get paid?",
    a: "On the spot, by the dealer, before they leave, in cash or by UPI, whichever you prefer.",
  },
  {
    q: "Which areas do you cover, and when?",
    a: `Abondhu is for all of India, and opens city by city as dealers join. Pickups are open in Jorhat now, including Gar-Ali, AT Road, Tarajan, Cinnamara, Rowriah, Na-Ali and nearby areas, ${HOURS}, usually the same or next day. Elsewhere? WhatsApp us and we will tell you when your area opens.`,
  },
  {
    q: "Where does my scrap go?",
    a: "Dealers send paper to paper mills, metal to foundries, plastic to recycling units and electronics to authorised e-waste recyclers. Nothing is burnt, buried or dumped.",
  },
  {
    q: "Do you work with shops, offices and tea estates?",
    a: "Yes. We can match you with a dealer who collects cartons, gunny bags, machinery scrap, drums and old electricals on a regular schedule, with a weight report for every visit. WhatsApp us to set it up.",
  },
  {
    q: "Who runs Abondhu?",
    a: "Abondhu is run by Lios Lab Private Limited, a company registered in Jorhat. You can reach us on WhatsApp at +91 91813 30755 or by email at support@abondhu.com.",
  },
];

/**
 * Google sign-in client ID (public, not a secret: Google shows it in every sign-in link).
 * Same "Web client 1" that Supabase's Google provider uses, in Google Cloud project "seo-tools".
 */
export const GOOGLE_CLIENT_ID =
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "417401986327-s0i1ihi3k14lirdft6uuanipihrne27j.apps.googleusercontent.com";
