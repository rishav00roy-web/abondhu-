"use client";

// Map on the booking form: the customer moves the map (or taps "Use my location") until the
// pin in the middle is on their house. The spot is saved with the address, so the dealer's
// directions go to the door. OpenStreetMap: free, no key or card. If the map can't load,
// it hides and the form works as before with the typed address.
import "leaflet/dist/leaflet.css";
import type { Map as LeafletMap } from "leaflet";
import { motion } from "framer-motion";
import { Crosshair, Loader2, MapPin } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { btn } from "@/components/site/ui";
import { JORHAT, readPlace, reverseUrl, roundPoint } from "@/lib/map-pick";
import { useReducedSafe } from "@/lib/use-reduced";
import { cn } from "@/lib/utils";

const label = "text-[11px] font-bold uppercase tracking-[0.15em] text-navy";

export type Point = { lat: number; lng: number };
export type Found = ReturnType<typeof readPlace>;

export function MapPicker({ start, onPick }: { start: Point | null; onPick: (p: Point, found: Found) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const pickRef = useRef(onPick);
  const startRef = useRef(start);
  const touched = useRef(false); // the customer moved the map themselves
  const lookup = useRef({ last: 0, seq: 0 });
  const [state, setState] = useState<"loading" | "ready" | "off">("loading");
  const [locating, setLocating] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [moving, setLifted] = useState(false); // the map is moving: the pin lifts, then drops when it stops
  const reduce = useReducedSafe();
  const lifted = moving && !reduce; // the pin stays still for people who ask for less motion

  useEffect(() => {
    pickRef.current = onPick;
  }, [onPick]);

  // A saved pin can arrive after the map opened on Jorhat: move there unless the customer already moved it.
  useEffect(() => {
    startRef.current = start;
    if (start && map.current && !touched.current) map.current.setView(start, 18);
  }, [start]);

  /** Hands the spot under the pin (or `at`, while the map is still flying there), with the address OpenStreetMap has there, to the form. */
  const pick = (at?: Point) => {
    const c = at ?? map.current?.getCenter();
    if (!c) return;
    const point = roundPoint({ lat: c.lat, lng: c.lng });
    const l = lookup.current;
    const seq = ++l.seq;
    // OpenStreetMap allows one lookup a second: wait if the last one was sooner, and only the newest counts.
    setTimeout(() => {
      if (seq !== l.seq) return;
      l.last = Date.now();
      fetch(reverseUrl(point))
        .then((r) => (r.ok ? r.json() : null))
        .then(
          (place) => seq === l.seq && pickRef.current(point, readPlace(place)),
          () => seq === l.seq && pickRef.current(point, null), // no address found: the spot is still saved, the typed address stays
        );
    }, Math.max(0, l.last + 1100 - Date.now()));
  };

  useEffect(() => {
    let gone = false;
    import("leaflet")
      .then(({ default: L }) => {
        if (gone || !box.current) return;
        const s = startRef.current;
        const m = L.map(box.current, {
          center: s ?? JORHAT,
          zoom: s ? 18 : 15,
          scrollWheelZoom: false, // the page scrolls past the map; the + and - buttons zoom
          touchZoom: "center", // pinching keeps the pin on the same spot
          doubleClickZoom: "center",
        });
        m.attributionControl.setPrefix(false);
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>',
        }).addTo(m);
        m.on("dragstart", () => {
          touched.current = true;
          setNote(null);
        });
        m.on("dragend", () => pick());
        m.on("movestart", () => setLifted(true));
        m.on("moveend", () => setLifted(false));
        map.current = m;
        setState("ready");
      })
      .catch(() => !gone && setState("off"));
    return () => {
      gone = true;
      map.current?.remove();
      map.current = null;
    };
    // pick only reads refs, so the map is set up once.
  }, []);

  const locate = () => {
    if (!navigator.geolocation) return setNote("This phone can't share its location. Move the map to your house instead.");
    setLocating(true);
    setNote(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        touched.current = true;
        const at = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        map.current?.setView(at, 18);
        pick(at);
      },
      (e) => {
        setLocating(false);
        setNote(
          e.code === e.PERMISSION_DENIED
            ? "Location is blocked for this site. Move the map to your house instead."
            : "Could not find your location. Move the map to your house instead.",
        );
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    );
  };

  if (state === "off") return null;
  return (
    <div className="grid gap-2 sm:col-span-2">
      <span className={label}>Where should the dealer come?</span>
      <button
        type="button"
        onClick={locate}
        disabled={state !== "ready" || locating}
        className={cn(btn.base, btn.quiet, "h-12! w-full sm:w-auto sm:justify-self-start")}
      >
        {locating ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Crosshair className="size-4" aria-hidden />} Use my location
      </button>
      {/* isolate: the map's own layers stay under the site's sticky menu. */}
      <div className="relative isolate mt-1 h-56 overflow-hidden rounded-sm border border-navy/15 bg-sunk sm:h-64">
        <div ref={box} className="absolute inset-0 z-0 font-sans" role="application" aria-label="Map. Move it so the pin is on your house." />
        {state === "loading" ? (
          <Loader2 className="absolute left-1/2 top-1/2 size-6 -translate-x-1/2 -translate-y-1/2 animate-spin text-forest" aria-label="Loading the map" />
        ) : (
          <>
            {/* The pin stays in the middle; the map moves under it. Its tip marks the spot. */}
            {/* It lifts while the map moves and drops with a small bounce (still when the phone asks for less motion). */}
            <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
              <motion.span
                className="block h-1.5 w-4 rounded-full bg-navy/30 blur-[1px]"
                animate={{ scale: lifted ? 1.5 : 1, opacity: lifted ? 0.5 : 1 }}
                transition={{ duration: 0.2 }}
              />
            </div>
            <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-full">
              <motion.div
                animate={{ y: lifted ? -12 : 0 }}
                transition={lifted ? { duration: 0.15, ease: "easeOut" } : { type: "spring", stiffness: 600, damping: 14 }}
              >
                <MapPin className="size-11 fill-navy text-white drop-shadow-lg" strokeWidth={1.5} />
              </motion.div>
            </div>
          </>
        )}
      </div>
      <p role={note ? "alert" : undefined} className={cn("text-sm", note ? "text-danger" : "text-muted")}>
        {note ?? "Move the map so the pin is on your house."}
      </p>
    </div>
  );
}
