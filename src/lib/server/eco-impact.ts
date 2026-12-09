import "server-only";
import { impactOf, monthStartIST, type Impact, type ImpactRow } from "@/lib/eco-impact";
import { supabaseAdmin } from "./supabase-admin";

const PAGE = 1000; // Supabase returns at most 1,000 rows per request
const MAX_PAGES = 200; // safety stop: 200,000 weighed items

type Row = {
  quantity: number | string;
  item_name: string;
  pickups: { completed_at: string | null } | null;
  materials: { material_categories: { slug: string } | null } | null;
};

/**
 * Totals for this month and all time, from the kg items weighed on completed pickups.
 * Null when the numbers can't be read (no keys at build time, database down): the homepage then
 * leaves the card out rather than showing a wrong zero.
 */
export async function ecoImpact(): Promise<{ month: Impact; all: Impact } | null> {
  try {
    const rows: ImpactRow[] = [];
    for (let page = 0; page < MAX_PAGES; page++) {
      const { data, error } = await supabaseAdmin()
        .from("pickup_items")
        .select("quantity, item_name, pickups!inner(completed_at), materials(material_categories(slug))")
        .eq("unit", "kg")
        .eq("pickups.status", "completed")
        .order("id")
        .range(page * PAGE, page * PAGE + PAGE - 1)
        .overrideTypes<Row[], { merge: false }>();
      if (error) throw error;
      for (const r of data) {
        if (!r.pickups?.completed_at) continue;
        rows.push({ kg: r.quantity, name: r.item_name, category: r.materials?.material_categories?.slug, completedAt: r.pickups.completed_at });
      }
      if (data.length < PAGE) break;
    }
    return { month: impactOf(rows, monthStartIST()), all: impactOf(rows) };
  } catch (e) {
    console.error("eco impact:", e);
    return null;
  }
}
