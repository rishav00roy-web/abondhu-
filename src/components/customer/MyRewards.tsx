"use client";

import { Gift, MessageCircle } from "lucide-react";
import Image from "next/image";
import { useEffect, useState } from "react";
import { impactOf, roundEstimate, type ImpactRow } from "@/lib/eco-impact";
import { MILESTONES, shareUrl, standing } from "@/lib/milestones";
import { getSupabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";

type Done = { completed_at: string | null; pickup_items: { quantity: number | string; item_name: string; unit: string }[] };

const num = (n: number) => roundEstimate(Math.round(n)).toLocaleString("en-IN");

/**
 * Under "Your pickups": the customer's own green impact, gift milestones and a WhatsApp share.
 * Reads only their own completed pickups (row security allows that). Shows nothing if the read fails.
 */
export function MyRewards() {
  const [rows, setRows] = useState<Done[] | null>(null);

  useEffect(() => {
    const sb = getSupabase();
    if (!sb) return;
    let live = true;
    (async () => {
      const uid = (await sb.auth.getSession()).data.session?.user.id;
      if (!uid) return;
      const { data, error } = await sb
        .from("pickups")
        .select("completed_at, pickup_items(quantity, item_name, unit)")
        .eq("customer_id", uid)
        .eq("status", "completed")
        .limit(1000)
        .overrideTypes<Done[], { merge: false }>();
      if (live && !error) setRows(data);
    })();
    return () => {
      live = false;
    };
  }, []);

  if (!rows) return null;
  const items: ImpactRow[] = rows.flatMap((p) =>
    p.pickup_items.filter((i) => i.unit === "kg").map((i) => ({ kg: i.quantity, name: i.item_name, completedAt: p.completed_at ?? "" })),
  );
  const impact = impactOf(items);
  const s = standing(rows.length);

  return (
    <section aria-labelledby="rewards-title" className="grid gap-4">
      <h2 id="rewards-title" className="font-serif text-2xl text-navy">Your green impact</h2>
      {impact.kg > 0 ? (
        <ul className="grid grid-cols-3 gap-2 rounded-sm border border-line bg-white p-4 text-center text-xs text-muted">
          {[
            { icon: "/eco/bin.webp", value: `${num(impact.kg)} kg`, label: "scrap recycled" },
            { icon: "/eco/drop.webp", value: `${num(impact.litres)} L`, label: "water saved" },
            { icon: "/eco/cloud.webp", value: `${num(impact.co2Kg)} kg`, label: "CO₂ avoided" },
          ].map((x) => (
            <li key={x.label} className="grid justify-items-center gap-1">
              <Image src={x.icon} alt="" width={40} height={40} className="size-10 object-contain" />
              <b className="font-mono text-base text-navy tabular">{x.value}</b>
              {x.label}
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-sm border border-dashed border-navy/20 p-4 text-sm text-muted">After your first pickup, see how much water and CO₂ your scrap saved.</p>
      )}

      <div className="grid gap-3 rounded-sm border border-line bg-white p-5">
        <p className="flex items-center gap-2 font-semibold text-navy">
          <Gift className="size-5 text-gold" aria-hidden />
          {s.next ? `${s.toGo} more ${s.toGo === 1 ? "pickup" : "pickups"} to a free ${s.next.gift.toLowerCase()}` : "You have earned every gift. Thank you!"}
        </p>
        <div className="h-2 overflow-hidden rounded-full bg-sunk" role="progressbar" aria-label="Progress to the next gift" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(s.share * 100)}>
          <div className="h-full rounded-full bg-forest" style={{ width: `${s.share * 100}%` }} />
        </div>
        <ol className="grid gap-1.5 text-sm">
          {MILESTONES.map((m) => {
            const got = rows.length >= m.at;
            return (
              <li key={m.at} className={cn("flex justify-between gap-3", got ? "font-semibold text-forest" : "text-muted")}>
                <span>{m.at} pickups</span>
                <span className="text-right">{got ? `${m.gift} (earned)` : m.gift}</span>
              </li>
            );
          })}
        </ol>
        <p className="text-xs text-faint">Counts completed pickups. When you reach one, we call you to send your gift.</p>
      </div>

      <a
        href={shareUrl()}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center justify-between gap-3 rounded-sm bg-midnight p-5 text-white transition-colors hover:bg-navy"
      >
        <span>
          <span className="block font-semibold">Tell a friend about Abondhu</span>
          <span className="text-sm text-white/75">Share on WhatsApp in one tap.</span>
        </span>
        <MessageCircle className="size-6 shrink-0 text-gold" aria-hidden />
      </a>
    </section>
  );
}
