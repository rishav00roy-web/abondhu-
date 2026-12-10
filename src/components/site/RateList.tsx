"use client";

import { ArrowRight, Check, LoaderCircle, Plus } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { MAX_ITEMS, saveDraft } from "@/lib/booking";
import { cn, inr } from "@/lib/utils";

export type RateRow = { name: string; price: number; unit: "kg" | "pc"; kind: string; photo: string | null };
export type RateSection = { id: string; title: string; rows: RateRow[] };

/**
 * The rate list with an "Add" button on each row. Added items carry their booking kinds over the login step,
 * the same way the home page tiles do, so the booking opens with those rows filled in.
 */
export function RateList({ sections }: { sections: RateSection[] }) {
  const router = useRouter();
  const [added, setAdded] = useState<RateRow[]>([]);
  const [going, setGoing] = useState(false);
  const toggle = (r: RateRow) => setAdded((a) => (a.includes(r) ? a.filter((x) => x !== r) : [...a, r]));

  function go() {
    saveDraft({ kinds: added.map((r) => r.name).slice(0, MAX_ITEMS) });
    setGoing(true);
    router.push("/account");
  }

  const n = added.length;
  return (
    <>
      <div className="mt-6 grid gap-8 md:grid-cols-2">
        {sections.map((s) => (
          <section key={s.id} id={s.id} aria-labelledby={`${s.id}-title`} className="scroll-mt-40">
            <h2 id={`${s.id}-title`} className="mb-3 font-serif text-2xl text-navy">
              {s.title}
            </h2>
            <ul className="divide-y divide-line overflow-hidden rounded-lg border border-navy/10 bg-white">
              {s.rows.map((r) => {
                const on = added.includes(r);
                return (
                  <li key={r.name} className="flex items-center gap-3 px-3 py-3 sm:px-4">
                    {r.photo ? (
                      <Image src={r.photo} alt="" width={56} height={56} className="size-14 shrink-0 rounded-md bg-sunk object-cover" />
                    ) : (
                      <span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-md bg-cream font-serif text-xl text-forest">
                        {r.name[0]}
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-[15px] font-medium leading-snug text-ink">{r.name}</p>
                      <p className="font-mono text-[15px] font-bold text-navy tabular">
                        {inr(r.price)}
                        <span className="font-sans text-sm font-normal text-faint">/{r.unit === "kg" ? "kg" : "piece"}</span>
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-pressed={on}
                      aria-label={`${on ? "Remove" : "Add"} ${r.name}`}
                      onClick={() => toggle(r)}
                      className={cn(
                        "flex h-10 shrink-0 items-center gap-1 rounded-sm border px-3 text-xs font-bold uppercase tracking-[0.1em] transition-colors active:scale-[0.97]",
                        on ? "border-forest bg-forest text-white" : "border-forest/40 text-forest hover:border-forest",
                      )}
                    >
                      {on ? <Check className="size-4" aria-hidden /> : <Plus className="size-4" aria-hidden />}
                      {on ? "Added" : "Add"}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>

      {n > 0 && (
        <div id="rate-bar" className="fixed inset-x-0 bottom-[calc(var(--bar)+env(safe-area-inset-bottom))] z-30 px-3 pb-3">
          <button
            type="button"
            onClick={go}
            disabled={going}
            className="mx-auto flex h-14 w-full max-w-xl items-center justify-between rounded-sm bg-forest px-5 text-sm font-bold text-white shadow-xl active:scale-[0.99] disabled:opacity-70"
          >
            <span>
              {n} {n === 1 ? "item" : "items"} added
            </span>
            <span className="flex items-center gap-2 text-xs uppercase tracking-[0.15em]">
              Book pickup {going ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : <ArrowRight className="size-4" aria-hidden />}
            </span>
          </button>
        </div>
      )}
    </>
  );
}
