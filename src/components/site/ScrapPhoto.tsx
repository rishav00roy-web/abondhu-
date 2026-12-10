import { Package } from "lucide-react";
import Image from "next/image";
import { namesIn, photoFor, scrapPhoto } from "@/lib/site-data";
import { cn } from "@/lib/utils";

/** Our photo of a scrap kind (or a box icon for mixed / other), so everyone sees what was picked. className sets the size (size-12 when left out). */
export function ScrapThumb({ kind, src, className }: { kind?: string; src?: string | null; className?: string }) {
  const photo = src ?? (kind ? scrapPhoto(kind) : null);
  const box = cn("shrink-0 rounded-md bg-cream", className ?? "size-12");
  return photo ? (
    <Image src={photo} alt="" width={96} height={96} className={cn(box, "object-cover")} />
  ) : (
    <span aria-hidden className={cn(box, "grid place-items-center text-forest")}>
      <Package className="size-5" strokeWidth={1.75} />
    </span>
  );
}

/** Photos of the kinds named in a pickup or request note; nothing when none are named. */
export function ScrapStrip({ text, className }: { text: string | null | undefined; className?: string }) {
  const kinds = namesIn(text);
  if (!kinds.length) return null;
  return (
    <ul className={cn("flex flex-wrap gap-2", className)} aria-label="Scrap kinds">
      {kinds.map((k) => (
        <li key={k} className="flex items-center gap-2 rounded-md border border-navy/10 bg-white py-1 pl-1 pr-3 text-sm text-ink">
          <ScrapThumb src={photoFor(k)} className="size-10" />
          {k.replace(/ \(.*\)$/, "")}
        </li>
      ))}
    </ul>
  );
}
