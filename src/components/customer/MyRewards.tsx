"use client";

import { Gift, MessageCircle } from "lucide-react";
import Image from "next/image";
import { useEffect, useState } from "react";
import { impactOf, roundEstimate, type ImpactRow } from "@/lib/eco-impact";
import { MILESTONES, shareUrl, standing } from "@/lib/milestones";
import { getSupabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";

export type Done = { completed_at: string | null; pickup_items: { quantity: number | string; item_name: string; unit: string }[] };

const ECO = [
  { icon: "/eco/bin.webp", label: "scrap recycled" },
  { icon: "/eco/drop.webp", label: "water saved" },
  { icon: "/eco/cloud.webp", label: "CO₂ avoided" },
];
const LAST = MILESTONES[MILESTONES.length - 1].at;

/** Where `done` pickups sit on the track, as a share of its width: gift i is at (2i + 1) / 6. */
function trackAt(done: number) {
  let prev = 0;
  for (const [i, m] of MILESTONES.entries()) {
    const start = i === 0 ? 0 : (2 * i - 1) / 6;
    const end = (2 * i + 1) / 6;
    if (done <= m.at) return start + ((end - start) * Math.max(0, done - prev)) / (m.at - prev);
    prev = m.at;
  }
  return 5 / 6;
}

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

  return rows ? <RewardsView rows={rows} /> : null;
}

/** The card itself, from the customer's completed pickups. */
export function RewardsView({ rows }: { rows: Done[] }) {
  const items: ImpactRow[] = rows.flatMap((p) =>
    p.pickup_items.filter((i) => i.unit === "kg").map((i) => ({ kg: i.quantity, name: i.item_name, completedAt: p.completed_at ?? "" })),
  );
  const impact = impactOf(items);
  const done = rows.length;
  const s = standing(done);

  return (
    <section aria-labelledby="rewards-title" className="grid gap-4">
      <h2 id="rewards-title" className="font-serif text-2xl text-navy">Your green impact</h2>
      {impact.kg > 0 ? (
        <ul className="grid grid-cols-3 gap-2 rounded-sm border border-line bg-white p-4 text-center text-xs text-muted">
          {ECO.map((x, i) => (
            <li key={x.label} className="grid justify-items-center gap-1">
              <Image src={x.icon} alt="" width={40} height={40} className="size-10 object-contain" />
              <b className="font-mono text-base text-navy tabular">{[`${num(impact.kg)} kg`, `${num(impact.litres)} L`, `${num(impact.co2Kg)} kg`][i]}</b>
              {x.label}
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex items-center gap-4 rounded-sm border border-line bg-white p-4">
          <span className="flex shrink-0 -space-x-2" aria-hidden>
            {ECO.map((x) => (
              <span key={x.icon} className="grid size-11 place-items-center rounded-full bg-cream ring-2 ring-white">
                <Image src={x.icon} alt="" width={28} height={28} className="size-7 object-contain opacity-70" />
              </span>
            ))}
          </span>
          <p className="text-sm text-muted">
            <b className="block font-semibold text-navy">Your impact starts with your first pickup</b>
            See the scrap you recycled, the water saved and the CO₂ avoided.
          </p>
        </div>
      )}

      <div className="grid gap-6 rounded-sm border border-line bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <p>
            <span className="block text-[11px] font-bold uppercase tracking-[0.15em] text-forest">Thank-you gifts</span>
            <span className="font-serif text-xl text-navy">
              {s.next ? <>{s.toGo} more {s.toGo === 1 ? "pickup" : "pickups"} to your {s.next.gift.toLowerCase()}</> : "You have earned every gift. Thank you!"}
            </span>
          </p>
          <p className="font-mono text-navy tabular" aria-label={`${done} completed pickups`}>
            <b className="text-3xl">{done}</b>
            <span className="text-sm text-muted"> / {s.next?.at ?? LAST}</span>
          </p>
        </div>

        <div className="relative">
          {/* track from 0 to the last gift; the green part is how far they have come (stops sit at 1/6, 3/6, 5/6) */}
          <div className="absolute left-0 top-8 h-1 w-5/6 -translate-y-1/2 rounded-full bg-sunk" />
          <div
            role="progressbar"
            aria-label="Pickups towards the gifts"
            aria-valuemin={0}
            aria-valuemax={LAST}
            aria-valuenow={Math.min(done, LAST)}
            className="absolute left-0 top-8 h-1 -translate-y-1/2 rounded-full bg-forest transition-[width] duration-700"
            style={{ width: `${trackAt(done) * 100}%` }}
          />
          <ol className="relative grid grid-cols-3">
            {MILESTONES.map((m) => {
              const got = done >= m.at;
              const isNext = s.next?.at === m.at;
              return (
                <li key={m.at} className="grid justify-items-center gap-2 text-center">
                  <span
                    className={cn(
                      "relative grid size-16 place-items-center overflow-hidden rounded-full bg-cream ring-2 ring-offset-2 ring-offset-white",
                      got ? "ring-gold" : isNext ? "ring-forest" : "ring-line",
                    )}
                  >
                    {m.photo ? (
                      <Image src={m.photo} alt="" width={128} height={128} className={cn("size-full object-cover", !got && !isNext && "opacity-60 grayscale")} />
                    ) : (
                      <Gift className={cn("size-6", got ? "text-gold" : isNext ? "text-forest" : "text-faint")} strokeWidth={1.75} aria-hidden />
                    )}
                    {got && (
                      <span className="absolute inset-x-0 bottom-0 bg-gold py-0.5 text-[9px] font-bold uppercase tracking-wider text-midnight">Earned</span>
                    )}
                  </span>
                  <span className="font-mono text-xs font-bold text-navy tabular">{m.at} pickups</span>
                  <span className={cn("max-w-[14ch] text-[13px] leading-snug", got || isNext ? "text-ink" : "text-muted")}>{m.gift}</span>
                </li>
              );
            })}
          </ol>
        </div>
        <p className="text-xs text-faint">Counts completed pickups. When you reach a gift, we call you to send it.</p>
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
