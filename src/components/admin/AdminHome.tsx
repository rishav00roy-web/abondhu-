"use client";

// The admin home: a "Needs you" list ranked by urgency, a few numbers, dealers by area,
// and recent activity from the audit log. Also the dealer status cards used on the Dealers view.
// Reads only; every change still goes through the cards in the other views.
import { motion } from "framer-motion";
import {
  AlertTriangle, ArrowRight, Building2, CheckCircle2, Clock, Eye, FilePen, Inbox, MapPin, PauseCircle, PartyPopper, ShieldCheck, Truck, UserPlus, Users, XCircle,
  type LucideIcon,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import {
  byArea, describe, summarize, timeAgo,
  type ActivityLine, type AreaRow, type AuditLite, type Status, type Summary, type Tone, type VendorLite,
} from "@/lib/admin-stats";
import { OPEN_PICKUP, todos, type PickupLite, type Todo, type View } from "@/lib/admin-ops";
import { getSupabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";

export type Tab = Status;

const PAGE = 1000; // Supabase returns at most 1000 rows per request, so read in pages.

async function fetchAll<T>(page: (from: number, to: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>) {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as T[];
    out.push(...rows);
    if (rows.length < PAGE) return out;
  }
}

interface VendorQueryRow {
  id: string;
  status: Status;
  created_at: string;
  profile: { full_name: string | null } | null;
  address: { pincode: string } | null;
  areas: { pincode: string }[];
}

// Only single fields are pulled out of the audit JSON, never the whole old/new row.
const AUDIT_SELECT = `id, action, table_name, record_id, actor_id, at,
  new_status:new_data->>status, old_status:old_data->>status,
  new_role:new_data->>role, old_role:old_data->>role,
  new_blocked:new_data->>is_blocked, old_blocked:old_data->>is_blocked,
  kyc_vendor:new_data->>vendor_id, profile_name:new_data->>full_name`;

export interface Overview {
  summary: Summary;
  areas: AreaRow[];
  activity: ActivityLine[];
  todos: Todo[];
  counts: { openPickups: number; waitingPickups: number; requests: number; workers: number };
  loadedAt: Date;
}

/** Loads the admin home numbers once `enabled`. Bump `version` to reload (for example after an approval). */
export function useOverview(enabled: boolean, version: number) {
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const sb = getSupabase();
    if (!sb) return;
    try {
      const [vendorRows, pincodes, audit, session, pickups, enquiries, staff] = await Promise.all([
        fetchAll<VendorQueryRow>((from, to) =>
          sb.from("vendors")
            .select("id, status, created_at, profile:profiles!vendors_id_fkey(full_name), address:addresses!vendors_address_id_fkey(pincode), areas:vendor_service_areas(pincode)")
            .order("id").range(from, to)),
        sb.from("pincodes").select("pincode, area_name").eq("is_active", true),
        sb.from("audit_log").select(AUDIT_SELECT)
          .in("table_name", ["vendors", "vendor_kyc", "vendor_aadhaar_vault", "profiles"])
          .order("at", { ascending: false }).limit(80),
        sb.auth.getSession(),
        fetchAll<PickupLite>((from, to) =>
          sb.from("pickups").select("status, pincode, requested_at, customer_note").in("status", [...OPEN_PICKUP]).order("requested_at").range(from, to)),
        sb.from("enquiries").select("created_at").eq("status", "new").limit(1000),
        sb.from("vendor_staff").select("id", { count: "exact", head: true }).eq("status", "pending"),
      ]);
      for (const r of [pincodes, audit, enquiries, staff]) if (r.error) throw new Error(r.error.message);

      const vendors: VendorLite[] = vendorRows.map((r) => ({
        id: r.id, status: r.status, created_at: r.created_at, name: r.profile?.full_name ?? null, pincode: r.address?.pincode ?? null,
        serves: (r.areas ?? []).map((a) => a.pincode),
      }));
      const names = new Map(vendors.filter((x) => x.name).map((x) => [x.id, x.name as string]));
      const me = session.data.session?.user.id ?? null;
      const activity = ((audit.data ?? []) as unknown as AuditLite[])
        .map((row) => describe(row, names, me))
        .filter((x): x is ActivityLine => x !== null)
        .slice(0, 8);

      const summary = summarize(vendors);
      const areas = byArea(vendors, pincodes.data ?? []);
      const covered = new Set(areas.filter((a) => a.approved > 0).map((a) => a.pincode));
      const requests = (enquiries.data ?? []) as { created_at: string }[];
      const workers = staff.count ?? 0;
      const now = new Date();
      setData({
        summary, areas, activity, loadedAt: now,
        todos: todos({ pickups, covered, applications: summary.byStatus.submitted, workers, requests, gaps: (pincodes.data ?? []).filter((p) => !covered.has(p.pincode)).length }, now),
        counts: { openPickups: pickups.length, waitingPickups: pickups.filter((p) => p.status === "requested").length, requests: requests.length, workers },
      });
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, []);

  useEffect(() => {
    // Load on mount and whenever `version` changes; state is set after the network calls resolve.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (enabled) load();
  }, [enabled, load, version]);

  return { data, error, reload: load };
}

/* ------------------------------------------------------------------------- */

const STATUS_CARDS: { status: Tab; label: string; hint: string; icon: LucideIcon; accent: string }[] = [
  { status: "submitted", label: "To review", hint: "Waiting for you", icon: Inbox, accent: "text-navy" },
  { status: "approved", label: "Approved", hint: "Active dealers", icon: CheckCircle2, accent: "text-forest" },
  { status: "rejected", label: "Rejected", hint: "Sent back with a reason", icon: XCircle, accent: "text-danger" },
  { status: "draft", label: "Not finished", hint: "Started, not submitted", icon: FilePen, accent: "text-muted" },
  { status: "suspended", label: "Suspended", hint: "Paused by you", icon: PauseCircle, accent: "text-danger" },
];

const rise = { hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0, transition: { duration: 0.3, ease: "easeOut" as const } } };
const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.05 } } };

/** Five dealer status cards that double as the list filter. */
export function StatCards({ summary, tab, onTab }: { summary: Summary | null; tab: Tab; onTab: (t: Tab) => void }) {
  return (
    <motion.div variants={stagger} initial="hidden" animate="show" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {STATUS_CARDS.map(({ status, label, hint, icon: Icon, accent }) => {
        const active = tab === status;
        return (
          <motion.button
            key={status}
            variants={rise}
            type="button"
            onClick={() => onTab(status)}
            aria-pressed={active}
            aria-controls="vendor-list"
            className={cn(
              "group flex min-h-24 flex-col rounded-xl border bg-white p-4 text-left shadow-sm transition-[border-color,box-shadow] duration-200",
              "hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest",
              active ? "border-navy ring-1 ring-navy" : "border-line",
            )}
          >
            <span className="flex items-center gap-2 text-sm font-semibold text-muted">
              <Icon className={cn("size-4", accent)} aria-hidden /> {label}
            </span>
            <span className="mt-2 text-3xl font-bold leading-none tabular-nums text-navy">{summary ? summary.byStatus[status] : <Bar w="w-10" h="h-9" />}</span>
            <span className="mt-auto pt-2 text-xs text-muted">{active ? "Showing below" : hint}</span>
          </motion.button>
        );
      })}
    </motion.div>
  );
}

const TODO_STYLE: Record<Todo["tone"], { icon: LucideIcon; dot: string }> = {
  urgent: { icon: AlertTriangle, dot: "bg-danger/10 text-danger" },
  soon: { icon: Clock, dot: "bg-gold/20 text-navy" },
  info: { icon: MapPin, dot: "bg-navy/10 text-navy" },
};

/** The ranked list of things waiting on the admin. Each row opens the view that fixes it. */
export function NeedsYou({ items, onOpen }: { items: Todo[] | null; onOpen: (t: Todo) => void }) {
  return (
    <section className="rounded-xl border border-line bg-white shadow-sm" aria-labelledby="needs-you">
      <h2 id="needs-you" className="flex items-center gap-2 border-b border-line px-5 py-4 font-serif text-xl text-navy">
        Needs you {items && items.length > 0 && <span className="rounded-full bg-navy px-2 py-0.5 font-sans text-xs font-bold text-white">{items.length}</span>}
      </h2>
      {items === null ? (
        <div className="p-5"><Skeleton rows={3} /></div>
      ) : items.length === 0 ? (
        <p className="flex items-center gap-3 p-5 text-ink">
          <span className="grid size-9 place-items-center rounded-full bg-forest/10 text-forest"><PartyPopper className="size-5" aria-hidden /></span>
          All clear. No pickup, dealer or request is waiting on you.
        </p>
      ) : (
        <ul className="divide-y divide-line">
          {items.map((t) => {
            const { icon: Icon, dot } = TODO_STYLE[t.tone];
            return (
              <li key={t.key}>
                <button
                  type="button"
                  onClick={() => onOpen(t)}
                  className="group flex min-h-14 w-full items-center gap-3 px-5 py-3 text-left transition-colors hover:bg-sunk focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-forest"
                >
                  <span className={cn("grid size-9 shrink-0 place-items-center rounded-full", dot)}><Icon className="size-4" aria-hidden /></span>
                  <span className={cn("flex-1 text-sm", t.tone === "urgent" ? "font-semibold text-ink" : "text-ink")}>{t.text}</span>
                  <ArrowRight className="size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-navy" aria-hidden />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** Four plain numbers for the day. Each opens its view. */
export function TodayNumbers({ data, onView }: { data: Overview | null; onView: (v: View) => void }) {
  const tiles: { label: string; value?: number; sub?: string; icon: LucideIcon; view: View }[] = [
    { label: "Open pickups", value: data?.counts.openPickups, sub: data ? `${data.counts.waitingPickups} waiting for a dealer` : "", icon: Truck, view: "pickups" },
    { label: "Active dealers", value: data?.summary.byStatus.approved, sub: data ? `${data.areas.filter((a) => a.approved > 0).length} of ${data.areas.length} pincodes covered` : "", icon: Users, view: "dealers" },
    { label: "New dealer sign-ups", value: data?.summary.newThisWeek, sub: data ? `this week · ${data.summary.newToday} today` : "", icon: UserPlus, view: "dealers" },
    { label: "Requests to call", value: data?.counts.requests, sub: "businesses, societies, messages", icon: Building2, view: "requests" },
  ];
  return (
    <motion.div variants={stagger} initial="hidden" animate="show" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {tiles.map(({ label, value, sub, icon: Icon, view }) => (
        <motion.button
          key={label}
          variants={rise}
          type="button"
          onClick={() => onView(view)}
          className="flex min-h-24 flex-col rounded-xl border border-line bg-white p-4 text-left shadow-sm transition-[border-color,box-shadow] hover:border-navy hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
        >
          <span className="flex items-center gap-2 text-sm font-semibold text-muted"><Icon className="size-4 text-forest" aria-hidden /> {label}</span>
          <span className="mt-2 text-3xl font-bold leading-none tabular-nums text-navy">{value ?? <Bar w="w-10" h="h-8" />}</span>
          <span className="mt-auto pt-2 text-xs text-muted">{sub}</span>
        </motion.button>
      ))}
    </motion.div>
  );
}

/** Approved dealers per pincode they serve as bars, with the waiting count beside them. Zeros show coverage gaps. */
export function AreaPanel({ areas }: { areas: AreaRow[] | null }) {
  const max = Math.max(1, ...(areas ?? []).map((a) => a.approved + a.waiting));
  const empty = areas !== null && areas.every((a) => a.approved + a.waiting === 0);
  return (
    <Panel title="Dealers by area" icon={MapPin}>
      {areas === null ? (
        <Skeleton rows={5} />
      ) : areas.length === 0 ? (
        <p className="text-sm text-muted">No active pincodes yet. Add Jorhat pincodes in Supabase to see coverage here.</p>
      ) : (
        <>
          {empty && <p className="mb-3 text-sm text-muted">No approved dealers yet. Each pincode fills in as dealers are approved.</p>}
          <ul className="grid gap-2.5">
            {areas.map((a) => (
              <li key={a.pincode} className="grid grid-cols-[minmax(0,7.5rem)_1fr_auto] items-center gap-3 text-sm">
                <span className="truncate" title={a.area ?? a.pincode}>
                  <span className="font-mono text-ink">{a.pincode}</span>
                  {a.area && <span className="block truncate text-xs text-muted">{a.area}</span>}
                </span>
                <span className="flex h-2.5 overflow-hidden rounded-full bg-sunk" aria-hidden>
                  <motion.span className="h-full bg-forest" initial={{ width: 0 }} animate={{ width: `${(a.approved / max) * 100}%` }} transition={{ duration: 0.5, ease: "easeOut" }} />
                  <motion.span className="h-full bg-gold" initial={{ width: 0 }} animate={{ width: `${(a.waiting / max) * 100}%` }} transition={{ duration: 0.5, ease: "easeOut" }} />
                </span>
                <span className="whitespace-nowrap text-right tabular-nums">
                  <span className="font-semibold text-ink">{a.approved}</span>
                  {a.waiting > 0 && <span className="text-muted"> +{a.waiting} waiting</span>}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-4 flex items-center gap-4 text-xs text-muted">
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-forest" /> Approved</span>
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-gold" /> Waiting</span>
          </p>
        </>
      )}
    </Panel>
  );
}

const TONE: Record<Tone, { icon: LucideIcon; cls: string }> = {
  good: { icon: CheckCircle2, cls: "bg-forest/10 text-forest" },
  bad: { icon: XCircle, cls: "bg-danger/10 text-danger" },
  info: { icon: Clock, cls: "bg-navy/10 text-navy" },
  watch: { icon: Eye, cls: "bg-gold/20 text-navy" },
};

/** The latest meaningful audit log entries, including every full-Aadhaar view. */
export function ActivityPanel({ activity }: { activity: ActivityLine[] | null }) {
  return (
    <Panel title="Recent activity" icon={ShieldCheck}>
      {activity === null ? (
        <Skeleton rows={4} />
      ) : activity.length === 0 ? (
        <p className="text-sm text-muted">Nothing yet. Sign-ups, approvals and full-Aadhaar views will be listed here as they happen.</p>
      ) : (
        <ol className="grid gap-3">
          {activity.map((a) => {
            const { icon: Icon, cls } = TONE[a.tone];
            return (
              <li key={a.id} className="flex gap-3 text-sm">
                <span className={cn("grid size-8 shrink-0 place-items-center rounded-full", cls)}><Icon className="size-4" aria-hidden /></span>
                <span className="min-w-0">
                  <span className="block text-ink">{a.text}{a.byYou && <span className="text-muted"> (by you)</span>}</span>
                  <time dateTime={a.at} title={new Date(a.at).toLocaleString("en-IN")} className="text-xs text-muted">{timeAgo(a.at)}</time>
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </Panel>
  );
}

const EMPTY: Record<Tab, { title: string; body: string }> = {
  submitted: { title: "No applications to review", body: "When a vendor finishes signing up and presses Submit, their application appears here for you to approve or reject." },
  approved: { title: "No approved vendors yet", body: "Approve an application from To review and the vendor moves here." },
  rejected: { title: "Nothing rejected", body: "Applications you reject show here with the reason you gave. The vendor can fix and resend." },
  suspended: { title: "No suspended vendors", body: "Use Suspend vendor on an approved vendor to pause them. They show here until you reinstate them." },
  draft: { title: "No unfinished sign-ups", body: "Vendors who start signing up but don't submit show here, so you can call and help them finish." },
};

/** What the list shows when a tab has no vendors, with a useful next step. */
export function EmptyList({ tab }: { tab: Tab }) {
  const [copied, setCopied] = useState(false);
  const { title, body } = EMPTY[tab];
  const link = typeof window === "undefined" ? "/partner" : `${window.location.origin}/partner`;
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed border-line bg-white px-6 py-12 text-center">
      <span className="grid size-12 place-items-center rounded-full bg-sand"><Inbox className="size-6 text-navy" aria-hidden /></span>
      <h3 className="mt-4 font-serif text-xl text-navy">{title}</h3>
      <p className="mt-2 max-w-md text-sm text-muted">{body}</p>
      {tab === "submitted" && (
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <button
            type="button"
            onClick={async () => { await navigator.clipboard?.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
            className="min-h-11 rounded-lg bg-navy px-4 text-sm font-semibold text-white transition-colors hover:bg-midnight focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
          >
            {copied ? "Link copied" : "Copy vendor sign-up link"}
          </button>
          <a href="/partner" target="_blank" rel="noreferrer" className="flex min-h-11 items-center rounded-lg border border-line px-4 text-sm font-semibold text-navy transition-colors hover:border-navy">
            Open sign-up page
          </a>
        </div>
      )}
      <span role="status" className="sr-only">{copied ? "Link copied" : ""}</span>
    </div>
  );
}

/* ------------------------------------------------------------------------- */

export function Panel({ title, icon: Icon, children }: { title: string; icon: LucideIcon; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-line bg-white p-5 shadow-sm">
      <h2 className="mb-4 flex items-center gap-2 font-serif text-lg text-navy"><Icon className="size-4 text-forest" aria-hidden /> {title}</h2>
      {children}
    </section>
  );
}

function Bar({ w, h }: { w: string; h: string }) {
  return <span className={cn("block animate-pulse rounded bg-sunk motion-reduce:animate-none", w, h)} />;
}

export function Skeleton({ rows }: { rows: number }) {
  return (
    <div aria-busy="true" aria-label="Loading" className="grid gap-3">
      {Array.from({ length: rows }, (_, i) => <Bar key={i} w="w-full" h="h-5" />)}
    </div>
  );
}
