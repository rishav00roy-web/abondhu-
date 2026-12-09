// Eco-impact numbers for the homepage card. Plain functions with no imports,
// so they run on the server and in `npm test` alike.
//
// Only real weights count: kg items the dealer weighed on pickups that are completed.
// Everything past the kg total is an estimate (shown with "~") from these published factors:
//  - Trees and water, paper only: US EPA, "Communicating the Benefits of Recycling":
//    "recycling one ton of paper saves the equivalent of 17 trees and 7,000 gallons of water".
//    https://archive.epa.gov/wastes/conserve/tools/localgov/web/html/index-2.html
//  - CO2: US EPA WARM v16 (Dec 2023), Exhibit 2-2, net recycling emission factors in MTCO2E per short ton:
//    mixed paper 3.55, mixed metals 4.39, mixed plastics 0.93, mixed electronics 0.90, glass 0.28.
//    https://www.epa.gov/system/files/documents/2024-01/warm_management_practices_v16_dec.pdf
// A US "ton" is a short ton (907.18474 kg); a gallon is 3.785411784 litres.
// Scrap we can't place in a kind (mixed loads, names we don't recognise) adds to the kg only,
// so the estimates lean low rather than high.

export type ScrapKind = "paper" | "metal" | "plastic" | "ewaste" | "glass" | "other";

const SHORT_TON_KG = 907.18474;
const GALLON_L = 3.785411784;

/** kg of CO2e avoided per kg recycled, from the EPA WARM factors above. */
export const CO2_PER_KG: Record<ScrapKind, number> = {
  paper: (3.55 * 1000) / SHORT_TON_KG,
  metal: (4.39 * 1000) / SHORT_TON_KG,
  plastic: (0.93 * 1000) / SHORT_TON_KG,
  ewaste: (0.9 * 1000) / SHORT_TON_KG,
  glass: (0.28 * 1000) / SHORT_TON_KG,
  other: 0,
};
export const TREES_PER_KG_PAPER = 17 / SHORT_TON_KG;
export const WATER_L_PER_KG_PAPER = (7000 * GALLON_L) / SHORT_TON_KG;

// Glass first, so "glass bottle" is glass and not plastic.
const WORDS: [ScrapKind, RegExp][] = [
  ["glass", /\b(glass|kanch|kaanch)\b/i],
  ["ewaste", /\b(e-?waste|electronics?|phones?|mobiles?|laptops?|computers?|tv|television|fridge|refrigerator|ac|cooler|washing|appliances?|battery|batteries)\b/i],
  ["paper", /\b(paper|newspapers?|news|books?|copy|copies|cardboard|cartons?|boxes|kagaz|raddi)\b/i],
  ["metal", /\b(iron|steel|metals?|aluminium|aluminum|copper|brass|tin|loha)\b/i],
  ["plastic", /\b(plastics?|pet|bottles?|polythene)\b/i],
];
const CATEGORY: Record<string, ScrapKind> = { paper: "paper", metal: "metal", plastic: "plastic", ewaste: "ewaste", glass: "glass" };

/** The kind of a weighed item: its material's category when the dealer picked one, else words in its name. */
export function scrapKind(name: string, categorySlug?: string | null): ScrapKind {
  if (categorySlug && CATEGORY[categorySlug]) return CATEGORY[categorySlug];
  for (const [kind, re] of WORDS) if (re.test(name)) return kind;
  return "other";
}

/** One weighed item of a completed pickup. */
export interface ImpactRow {
  kg: number | string; // Postgres numeric can arrive as a string
  name: string;
  category?: string | null;
  completedAt: string;
}

export interface Impact {
  kg: number;
  trees: number;
  litres: number;
  co2Kg: number;
}

/** Totals for the rows completed at or after `since` (all rows when it is left out). */
export function impactOf(rows: ImpactRow[], since?: Date): Impact {
  const from = since?.getTime() ?? -Infinity;
  let kg = 0;
  let paper = 0;
  let co2Kg = 0;
  for (const r of rows) {
    const q = Number(r.kg);
    if (!(q > 0) || new Date(r.completedAt).getTime() < from) continue;
    const kind = scrapKind(r.name, r.category);
    kg += q;
    if (kind === "paper") paper += q;
    co2Kg += q * CO2_PER_KG[kind];
  }
  return { kg, trees: paper * TREES_PER_KG_PAPER, litres: paper * WATER_L_PER_KG_PAPER, co2Kg };
}

/** Start of this calendar month in India (IST, UTC+5:30), as a UTC instant. */
export function monthStartIST(now = new Date()): Date {
  const ist = new Date(now.getTime() + 330 * 60_000);
  return new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), 1) - 330 * 60_000);
}

/** A weight in plain words: kg below one tonne, tonnes from there (one decimal below 10). */
export function weightParts(kg: number): { value: number; unit: string; decimals: number } {
  if (kg >= 1000) return { value: kg / 1000, unit: kg >= 1050 ? "tonnes" : "tonne", decimals: kg < 9950 ? 1 : 0 };
  return { value: kg, unit: "kg", decimals: kg < 10 && kg % 1 !== 0 ? 1 : 0 };
}

/** Estimates keep two significant figures from 100 up (~41,000, not ~40,892), so they don't look more exact than they are. */
export function roundEstimate(n: number): number {
  if (n < 100) return n;
  const step = 10 ** (Math.floor(Math.log10(n)) - 1);
  return Math.round(n / step) * step;
}
