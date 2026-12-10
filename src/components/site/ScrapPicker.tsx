"use client";

import { Check, ChevronDown, PenLine } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { photoFor, SCRAP_ITEMS } from "@/lib/site-data";
import { cn, inr } from "@/lib/utils";
import { ScrapThumb } from "./ScrapPhoto";

const OTHER = "Other";

/**
 * A fixed-height box that scrolls through every rate item, grouped like /rates, each with its photo and rate.
 * `options` limits what is listed (the booking hides items other rows already picked); "Other" goes last when offered.
 */
export function ScrapList({ options, selected, onPick, label, className }: { options: readonly string[]; selected: readonly string[]; onPick: (name: string) => void; label: string; className?: string }) {
  const offered = new Set(options);
  const sections = [...new Set(SCRAP_ITEMS.map((i) => i.section))]
    .map((title) => ({ title, items: SCRAP_ITEMS.filter((i) => i.section === title && offered.has(i.name)) }))
    .filter((s) => s.items.length);
  const row = (on: boolean) =>
    cn(
      "flex min-h-14 w-full items-center gap-3 px-3 py-1.5 text-left text-[15px] transition-colors duration-150 focus:outline-none focus-visible:bg-cream",
      on ? "bg-[#F3F8F6] font-semibold text-forest" : "text-ink hover:bg-cream/60",
    );
  return (
    <div role="group" aria-label={label} className={cn("max-h-[22rem] overflow-y-auto overscroll-contain rounded-sm border border-navy/15 bg-white", className)}>
      {sections.map((s) => (
        <div key={s.title}>
          <p className="sticky top-0 z-10 border-b border-line bg-white/95 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.15em] text-forest backdrop-blur">{s.title}</p>
          <ul>
            {s.items.map((i) => {
              const on = selected.includes(i.name);
              return (
                <li key={i.name}>
                  <button type="button" aria-pressed={on} onClick={() => onPick(i.name)} className={row(on)}>
                    <ScrapThumb src={i.photo} className="size-10" />
                    <span className="min-w-0 flex-1 leading-snug">{i.name}</span>
                    <span className="shrink-0 font-mono text-sm text-muted tabular">
                      {inr(i.price)}/{i.unit}
                    </span>
                    {on && <Check className="size-4 shrink-0" aria-hidden />}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      {offered.has(OTHER) && (
        <button type="button" aria-pressed={selected.includes(OTHER)} onClick={() => onPick(OTHER)} className={cn(row(selected.includes(OTHER)), "border-t border-line")}>
          <span className="grid size-10 shrink-0 place-items-center rounded-md bg-cream text-forest" aria-hidden>
            <PenLine className="size-4" />
          </span>
          <span className="flex-1">Something else (type it)</span>
        </button>
      )}
    </div>
  );
}

/** Same size as the other boxes on the form; opens the scrolling list below it and closes on a pick, Esc or a tap outside. */
export function ScrapSelect({ value, options, onChange, label }: { value: string; options: readonly string[]; onChange: (name: string) => void; label: string }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => box.current && !box.current.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  return (
    <div ref={box} className="relative min-w-0 flex-1">
      <button
        ref={button}
        type="button"
        aria-label={`${label}: ${value || "choose"}`}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex h-12 w-full items-center gap-2.5 rounded-sm border border-navy/15 bg-white pl-1.5 pr-3 text-left text-base text-ink transition-colors duration-200 hover:border-navy/40 focus:border-navy focus:outline-none focus:ring-2 focus:ring-gold/60 sm:text-[15px]"
      >
        {value ? <ScrapThumb src={photoFor(value)} kind={value} className="size-9" /> : <span className="w-1.5" />}
        <span className={cn("min-w-0 flex-1 truncate", !value && "text-faint")}>{value === OTHER ? "Something else" : value || "Choose a kind"}</span>
        <ChevronDown className={cn("size-4 shrink-0 text-muted transition-transform duration-200", open && "rotate-180")} aria-hidden />
      </button>
      {open && (
        <ScrapList
          label={label}
          options={options}
          selected={value ? [value] : []}
          onPick={(n) => {
            onChange(n);
            setOpen(false);
            button.current?.focus();
          }}
          className="absolute inset-x-0 top-full z-30 mt-1 min-w-[18rem] shadow-xl"
        />
      )}
    </div>
  );
}
