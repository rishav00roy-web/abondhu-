"use client";

import { MotionConfig } from "framer-motion";
import { Building2, Check, ExternalLink, Eye, Home, Loader2, LogOut, RefreshCw, Truck, Users, X, type LucideIcon } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { getSupabase, postJson } from "@/lib/supabase";
import { openPhoto } from "./open-photo";
import { useAction } from "@/lib/use-action";
import { isValid, type VendorStatus } from "@/lib/vendor";
import { EnquiriesPanel } from "./EnquiriesPanel";
import { PickupsPanel } from "./PickupsPanel";
import { StaffReview } from "./StaffReview";
import { ActivityPanel, AreaPanel, EmptyList, NeedsYou, StatCards, TodayNumbers, useOverview, type Tab } from "./AdminHome";
import type { Todo, View } from "@/lib/admin-ops";
import { cn } from "@/lib/utils";

const TAB_TITLES: Record<Tab, string> = {
  submitted: "Applications to review",
  approved: "Approved dealers",
  rejected: "Rejected applications",
  draft: "Unfinished sign-ups",
  suspended: "Suspended dealers",
};
const isTab = (s: string | null): s is Tab => !!s && s in TAB_TITLES;

const VIEWS: { id: View; label: string; icon: LucideIcon }[] = [
  { id: "today", label: "Today", icon: Home },
  { id: "pickups", label: "Pickups", icon: Truck },
  { id: "dealers", label: "Dealers", icon: Users },
  { id: "requests", label: "Requests", icon: Building2 },
];
const isView = (s: string | null): s is View => VIEWS.some((v) => v.id === s);

interface VendorRow {
  id: string;
  application_code: string | null;
  business_name: string | null;
  trade_licence_no: string | null;
  vendor_type: string | null;
  vehicle_type: string | null;
  status: VendorStatus;
  submitted_at: string | null;
  rejection_reason: string | null;
  profile: { full_name: string | null; phone: string | null; email: string | null } | null;
  address: { line1: string; pincode: string } | null;
  kyc: { aadhaar_last4: string | null; status: string }[];
  docs: { doc_type: string; storage_path: string }[];
  staff: { full_name: string; status: string }[];
}

const SELECT = `id, application_code, business_name, trade_licence_no, vendor_type, vehicle_type, status, submitted_at, rejection_reason,
  profile:profiles!vendors_id_fkey(full_name, phone, email),
  address:addresses!vendors_address_id_fkey(line1, pincode),
  kyc:vendor_kyc(aadhaar_last4, status),
  docs:vendor_documents(doc_type, storage_path),
  staff:vendor_staff(full_name, status)`;

/** Admin: log in, then four views: Today (what needs you), Pickups, Dealers and Requests. */
export function AdminPanel() {
  const sb = getSupabase();
  const [state, setState] = useState<"loading" | "login" | "denied" | "ready">("loading");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { busy, err, run: act } = useAction();
  const [loadErr, setLoadErr] = useState("");
  // The view and the dealer list live in the URL (?view=dealers&tab=approved) so a refresh or a shared link keeps them.
  const [view, setViewState] = useState<View>(() => {
    const q = new URLSearchParams(window.location.search);
    const v = q.get("view");
    return isView(v) ? v : q.get("tab") ? "dealers" : "today";
  });
  const [tab, setTabState] = useState<Tab>(() => {
    const t = new URLSearchParams(window.location.search).get("tab");
    return isTab(t) ? t : "submitted";
  });
  const [pickupFilter, setPickupFilter] = useState("waiting");
  const [rows, setRows] = useState<VendorRow[] | null>(null);
  const [version, setVersion] = useState(0);
  // A "viewer" (for example an investor) sees every view but no buttons that change things and no ID documents.
  const [readOnly, setReadOnly] = useState(false);
  const overview = useOverview(state === "ready", version);

  const setUrl = (key: string, value: string) => {
    const url = new URL(window.location.href);
    url.searchParams.set(key, value);
    window.history.replaceState(null, "", url);
  };
  const setTab = (t: Tab) => {
    setTabState(t);
    setUrl("tab", t);
  };
  const setView = (v: View) => {
    setViewState(v);
    setUrl("view", v);
    window.scrollTo({ top: 0 });
  };
  const openTodo = (t: Todo) => {
    if (t.view === "dealers" && t.filter) setTab(t.filter as Tab);
    if (t.view === "pickups" && t.filter) setPickupFilter(t.filter);
    if (t.view === "today") return document.getElementById("areas")?.scrollIntoView({ behavior: "smooth", block: "start" });
    setView(t.view);
  };

  const check = useCallback(async () => {
    if (!sb) return;
    const { data } = await sb.auth.getSession();
    if (!data.session) return setState("login");
    const { data: p } = await sb.from("profiles").select("role, is_blocked").eq("id", data.session.user.id).single();
    const ok = (p?.role === "admin" || p?.role === "viewer") && !p.is_blocked;
    setReadOnly(p?.role === "viewer");
    setState(ok ? "ready" : "denied");
  }, [sb]);

  useEffect(() => {
    // Session check on load; state is set after the network calls resolve.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    check();
  }, [check]);

  const load = useCallback(async () => {
    if (!sb) return;
    setRows(null);
    const { data, error } = await sb.from("vendors").select(SELECT).eq("status", tab).order("submitted_at", { ascending: false, nullsFirst: false });
    setLoadErr(error?.message ?? "");
    setRows((data as unknown as VendorRow[]) ?? []);
  }, [sb, tab]);

  // After an approval or rejection, reload the list and the overview numbers.
  const reloadAll = useCallback(async () => {
    await load();
    setVersion((n) => n + 1);
  }, [load]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (state === "ready" && view === "dealers") load();
  }, [state, view, load]);

  if (!sb) return <Page><p>Supabase keys are not set yet.</p></Page>;
  if (state === "loading") return <Page><Loader2 className="size-6 animate-spin" /></Page>;

  if (state === "login") {
    return (
      <Page>
        <h1 className="text-2xl font-bold text-navy">Admin login</h1>
        <form className="contents" onSubmit={(e) => { e.preventDefault(); act(async () => {
          const { error } = await sb.auth.signInWithPassword({ email, password });
          if (error) throw error;
          await check();
        }); }}>
          <input className={input} type="email" autoComplete="username" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value.trim())} />
          <input className={input} type="password" autoComplete="current-password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <button type="submit" className={btn} disabled={busy || !isValid.email(email) || !password}>Log in</button>
        </form>
        {err && <p className="text-danger">{err}</p>}
      </Page>
    );
  }

  if (state === "denied") {
    return (
      <Page>
        <p>This account is not an admin.</p>
        <button className={btn} onClick={async () => { await sb.auth.signOut(); setState("login"); }}>Log out</button>
      </Page>
    );
  }

  const data = overview.data;
  const summary = data?.summary ?? null;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const badge: Record<View, number> = {
    today: data?.todos.filter((t) => t.tone === "urgent").length ?? 0,
    pickups: data?.counts.waitingPickups ?? 0,
    dealers: (summary?.byStatus.submitted ?? 0) + (data?.counts.workers ?? 0),
    requests: data?.counts.requests ?? 0,
  };
  const logOut = async () => { await sb.auth.signOut(); setState("login"); };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-dvh bg-sunk">
        <header className="sticky top-0 z-20 bg-midnight text-white shadow-sm">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 px-4 sm:px-6">
            <span className="py-3 font-serif text-xl">Abondhu <span className="text-gold">admin</span></span>
            {readOnly && <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-semibold text-white/85">View only</span>}
            {/* Phones: a bottom bar with four equal tabs, like the customer app. Wider screens: tabs in the header. */}
            <nav aria-label="Admin sections" className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 bg-midnight pb-[env(safe-area-inset-bottom)] shadow-[0_-1px_0_rgb(255_255_255/0.08)] sm:static sm:flex sm:bg-transparent sm:pb-0 sm:shadow-none">
              {VIEWS.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setView(id)}
                  aria-current={view === id ? "page" : undefined}
                  className={cn(
                    "relative flex min-h-16 flex-col items-center justify-center gap-1 px-1 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gold sm:min-h-12 sm:flex-row sm:gap-1.5 sm:px-3 sm:text-sm",
                    view === id ? "text-white after:absolute after:inset-x-3 after:top-0 after:h-0.5 after:bg-gold sm:after:top-auto sm:after:bottom-0" : "text-white/70 hover:text-white",
                  )}
                >
                  <Icon className="size-5 sm:size-4" aria-hidden /> {label}
                  {badge[id] > 0 && (
                    <span className={cn(
                      "absolute left-1/2 top-1.5 ml-2 min-w-5 rounded-full px-1.5 text-center text-xs font-bold leading-5 sm:static sm:ml-0",
                      id === "today" ? "bg-danger text-white" : "bg-gold text-midnight",
                    )}>{badge[id]}</span>
                  )}
                </button>
              ))}
            </nav>
            <div className="ml-auto flex items-center text-sm">
              <a href="/" target="_blank" rel="noreferrer" className={headLink} aria-label="Open the website">
                <ExternalLink className="size-4" aria-hidden /> <span className="hidden md:inline">Site</span>
              </a>
              <button className={headLink} onClick={logOut} aria-label="Log out">
                <LogOut className="size-4" aria-hidden /> <span className="hidden md:inline">Log out</span>
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto grid max-w-6xl gap-6 px-4 pb-28 pt-6 sm:px-6 sm:pb-6">
          <div className="flex items-end gap-3">
            <div className="min-w-0 flex-1">
              <h1 className="font-serif text-3xl text-navy">{view === "today" ? greeting : VIEWS.find((v) => v.id === view)!.label}</h1>
              <p className="mt-1 text-sm text-muted">
                {view === "today" && <>{new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })} · Jorhat</>}
                {view === "pickups" && "Booked pickups that are not finished. Most urgent first."}
                {view === "dealers" && (readOnly ? "Dealers who signed up, by status." : "Approve new dealers and check their workers.")}
                {view === "requests" && (readOnly ? "Business, society, vehicle and contact forms waiting for a call back." : "Business, society, vehicle and contact forms. Call back, then mark done.")}
              </p>
            </div>
            <button
              type="button"
              onClick={reloadAll}
              className="flex min-h-11 shrink-0 items-center gap-2 rounded-lg border border-line bg-white px-3 text-sm font-semibold text-navy transition-colors hover:border-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
            >
              <RefreshCw className="size-4" aria-hidden /> <span className="sr-only sm:not-sr-only">Refresh</span>
              {data && <span className="font-normal text-muted"><span className="hidden sm:inline">· </span>{data.loadedAt.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}</span>}
            </button>
          </div>

          {(err || loadErr || overview.error) && <p role="alert" className="rounded-lg bg-red-50 p-3 text-danger">{err || loadErr || overview.error}</p>}

          {view === "today" && (
            <>
              <NeedsYou items={data?.todos ?? null} onOpen={openTodo} />
              <TodayNumbers data={data} onView={setView} />
              <div className="grid items-start gap-6 lg:grid-cols-2">
                <div id="areas" className="scroll-mt-20"><AreaPanel areas={data?.areas ?? null} /></div>
                <ActivityPanel activity={data?.activity ?? null} />
              </div>
            </>
          )}

          {view === "pickups" && <PickupsPanel version={version} filter={pickupFilter} onFilter={setPickupFilter} readOnly={readOnly} />}

          {view === "requests" && <EnquiriesPanel version={version} onDone={() => setVersion((n) => n + 1)} readOnly={readOnly} />}

          {view === "dealers" && (
            <>
              {!readOnly && <StaffReview version={version} onChange={() => setVersion((n) => n + 1)} />}
              <StatCards summary={summary} tab={tab} onTab={setTab} />
              <section id="vendor-list" className="grid scroll-mt-20 gap-4" aria-busy={rows === null}>
                <h2 className="font-serif text-2xl text-navy">
                  {TAB_TITLES[tab]}
                  {rows && rows.length > 0 && <span className="ml-2 font-sans text-base text-muted">{rows.length}</span>}
                </h2>
                {rows === null ? (
                  <div className="grid gap-4 lg:grid-cols-2">
                    {[0, 1].map((i) => <div key={i} className="h-40 animate-pulse rounded-xl bg-white motion-reduce:animate-none" />)}
                  </div>
                ) : rows.length === 0 ? (
                  <EmptyList tab={tab} />
                ) : (
                  <div className="grid items-start gap-4 lg:grid-cols-2">
                    {rows.map((v) => <VendorCard key={v.id} v={v} busy={busy} act={act} reload={reloadAll} readOnly={readOnly} />)}
                  </div>
                )}
              </section>
            </>
          )}
        </main>
      </div>
    </MotionConfig>
  );
}

function VendorCard({ v, busy, act, reload, readOnly }: { v: VendorRow; busy: boolean; act: (fn: () => Promise<void>) => Promise<void>; reload: () => Promise<void>; readOnly: boolean }) {
  const sb = getSupabase()!;
  const [aadhaar, setAadhaar] = useState<string | null>(null);

  const setStatus = (status: "approved" | "rejected" | "suspended") =>
    act(async () => {
      let reason: string | null = null;
      if (status !== "approved") {
        const ask = status === "suspended"
          ? "Why pause this vendor? (they will see this; pickups not yet started go back to the open list)"
          : "Reason (the vendor will see this):";
        reason = window.prompt(ask)?.trim() || null;
        if (!reason) return;
      }
      const { data: s } = await sb.auth.getSession();
      const { error } = await sb.from("vendors").update({
        status, rejection_reason: reason, reviewed_at: new Date().toISOString(), reviewed_by: s.session?.user.id,
      }).eq("id", v.id);
      if (error) throw error;
      if (status === "approved" && v.status === "submitted") await sb.from("vendor_kyc").update({ status: "verified", verified_at: new Date().toISOString(), reviewed_by: s.session?.user.id }).eq("vendor_id", v.id);
      await reload();
    });

  const openDoc = (path: string) => act(() => openPhoto(path));

  const reveal = () =>
    act(async () => {
      const r = await postJson("/api/admin/aadhaar", { vendorId: v.id });
      setAadhaar(r.aadhaar);
    });

  return (
    <article className="rounded-xl bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-baseline gap-3">
        <h2 className="text-lg font-bold text-navy">{v.profile?.full_name ?? "No name"}</h2>
        <span className="font-mono text-sm text-muted">{v.application_code}</span>
        <span className="ml-auto text-sm text-muted">{v.submitted_at && new Date(v.submitted_at).toLocaleString("en-IN")}</span>
      </div>
      <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        <Item k="Phone" v={v.profile?.phone} />
        {v.profile?.email && <Item k="Email" v={v.profile.email} />}
        <Item k="Type / vehicle" v={[(v.vendor_type === "scrap_shop" ? "scrap dealer" : v.vendor_type?.replaceAll("_", " ")), v.vehicle_type].filter(Boolean).join(" · ")} />
        <Item k="Business name" v={v.business_name} />
        <Item k="Trade licence no." v={v.trade_licence_no} />
        <Item k="Address" v={v.address ? `${v.address.line1}, ${v.address.pincode}` : null} />
        <Item k="Aadhaar" v={aadhaar ?? (v.kyc[0]?.aadhaar_last4 ? `XXXX XXXX ${v.kyc[0].aadhaar_last4}` : null)} />
        {v.staff.length > 0 && <Item k="Workers" v={v.staff.map((p) => `${p.full_name} (${p.status})`).join(", ")} />}
        {v.rejection_reason && <Item k={v.status === "suspended" ? "Suspended because" : v.status === "rejected" ? "Rejected because" : "Last reason given"} v={v.rejection_reason} />}
      </dl>
      {!readOnly && <>
      <div className="mt-4 flex flex-wrap gap-2">
        {v.docs.map((d) => (
          <button key={d.storage_path} onClick={() => openDoc(d.storage_path)} className="flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-sm">
            <Eye className="size-4" /> {DOC_LABEL[d.doc_type] ?? d.doc_type.replaceAll("_", " ")}
          </button>
        ))}
        {v.kyc.length > 0 && !aadhaar && (
          <button onClick={reveal} className="rounded-full border border-line px-3 py-1.5 text-sm">Show full Aadhaar (logged)</button>
        )}
      </div>
      {v.status === "submitted" && (
        <div className="mt-5 flex gap-3">
          <button disabled={busy} onClick={() => setStatus("approved")} className="flex items-center gap-2 rounded-lg bg-forest px-5 py-3 font-semibold text-white disabled:opacity-50">
            <Check className="size-5" /> Approve
          </button>
          <button disabled={busy} onClick={() => setStatus("rejected")} className="flex items-center gap-2 rounded-lg border border-danger px-5 py-3 font-semibold text-danger disabled:opacity-50">
            <X className="size-5" /> Reject
          </button>
        </div>
      )}
      {v.status === "approved" && (
        <button disabled={busy} onClick={() => setStatus("suspended")} className="mt-5 rounded-lg border border-danger px-4 py-2 text-sm font-semibold text-danger disabled:opacity-50">
          Suspend vendor
        </button>
      )}
      {v.status === "suspended" && (
        <button disabled={busy} onClick={() => setStatus("approved")} className="mt-5 flex items-center gap-2 rounded-lg bg-forest px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
          <Check className="size-4" /> Reinstate vendor
        </button>
      )}
      </>}
    </article>
  );
}

const DOC_LABEL: Record<string, string> = {
  aadhaar_photo: "Aadhaar front",
  aadhaar_back: "Aadhaar back",
  trade_licence: "Trade licence",
  selfie: "Face photo",
  shop_photo: "Work place",
};

const Item = ({ k, v }: { k: string; v?: string | null }) => (
  <div>
    <dt className="text-muted">{k}</dt>
    <dd className="font-medium text-ink">{v || "—"}</dd>
  </div>
);

const headLink = "flex min-h-11 items-center gap-1.5 rounded-lg px-2.5 text-white/85 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-gold";
const input = "h-12 w-full rounded-lg border-2 border-line bg-white px-3 text-lg outline-none focus:border-forest";
const btn = "h-12 rounded-lg bg-navy px-5 font-semibold text-white disabled:opacity-50";
const Page = ({ children }: { children: React.ReactNode }) => (
  <div className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-4 p-6">{children}</div>
);
