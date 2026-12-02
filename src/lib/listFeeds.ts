import { readHqCountryIso2 } from "@/lib/dealRadar";
import { setListNotify } from "@/lib/platformNotifications";
import { formatCorporateEventAmountCell } from "@/lib/corporateEventAmountDisplay";
import { readPlatformCurrencyIdClient } from "@/lib/platformCurrency";
import type {
  ListActiveParty,
  ListAlertSettings,
  ListCompItem,
  ListDealRadarItem,
  ListEventItem,
  ListInsightItem,
  ListNewsItem,
} from "@/components/portfolio/summary/types";

// Canonical Xano groups (v1). `list_id` on the content/events/comps endpoints
// limits results to the list; omitted/0 keeps the old behaviour.
const USER = "https://xdil-abvj-o7rq.e2.xano.io/api:jlAOWruI";
const CONTENT = "https://xdil-abvj-o7rq.e2.xano.io/api:Z3F6JUiu";
const EVENTS = "https://xdil-abvj-o7rq.e2.xano.io/api:617tZc8l";
const COMPS = "https://xdil-abvj-o7rq.e2.xano.io/api:lqZy8LiD";

type Raw = Record<string, unknown>;

function token(): string {
  const t = typeof window !== "undefined" ? localStorage.getItem("asymmetrix_auth_token") : null;
  if (!t) throw Object.assign(new Error("Please sign in."), { status: 401 });
  return t;
}

async function call<T>(
  base: string,
  path: string,
  opts: { params?: URLSearchParams; method?: string; body?: unknown; signal?: AbortSignal } = {}
): Promise<T> {
  const qs = opts.params ? `?${opts.params.toString()}` : "";
  const res = await fetch(`${base}${path}${qs}`, {
    method: opts.method ?? "GET",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token()}`,
      ...(opts.body ? { "Content-Type": "application/json" } : {}),
    },
    ...(opts.body ? { body: JSON.stringify(opts.body) } : {}),
    signal: opts.signal,
  });
  if (!res.ok) {
    throw Object.assign(new Error(`Request failed: ${res.status} ${res.statusText}`), { status: res.status });
  }
  return (await res.json()) as T;
}

// ── formatting helpers ──────────────────────────────────────────────────
const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
const num = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

function toDate(v: unknown): Date | null {
  if (v == null || v === "") return null;
  const n = Number(v);
  const d = typeof v === "string" && Number.isNaN(n) ? new Date(v) : new Date(n);
  return Number.isNaN(d.getTime()) ? null : d;
}

function fullDate(v: unknown): string {
  const d = toDate(v);
  return d ? d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "";
}

/** "Today", "Yesterday", otherwise "Nov 28". */
function relativeDay(v: unknown): string {
  const d = toDate(v);
  if (!d) return "";
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((startOf(new Date()) - startOf(d)) / 86_400_000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

// ── News ────────────────────────────────────────────────────────────────
function newsTone(category: string): ListNewsItem["tone"] {
  const c = category.toLowerCase();
  if (/sale|process/.test(c)) return "sale";
  if (/appoint/.test(c)) return "appointment";
  if (/fund|invest|rais/.test(c)) return "fundraise";
  return "sector";
}

export type ListNewsResult = { items: ListNewsItem[]; total: number; newCount: number };

/** GET news/feed?list_id=…&new_days=… */
export async function fetchListNews(
  listId: number,
  opts: { perPage?: number; newDays?: number; signal?: AbortSignal } = {}
): Promise<ListNewsResult> {
  const newDays = opts.newDays ?? 7;
  const params = new URLSearchParams({
    page: "1",
    per_page: String(opts.perPage ?? 20),
    list_id: String(listId),
    new_days: String(newDays),
  });
  const rows = await call<Raw[]>(CONTENT, "/news/feed", { params, signal: opts.signal });
  const list = Array.isArray(rows) ? rows : [];
  const cutoff = Date.now() - newDays * 86_400_000;
  const items = list.map((r): ListNewsItem => {
    const match = (r.match ?? null) as Raw | null;
    const mType = str(match?.type);
    const entityId = num(match?.entity_id);
    const category = str(r.News_Sub_Type) || "News";
    const pub = toDate(r.Publication_Date);
    return {
      id: String(r.id),
      category,
      tone: newsTone(category),
      dateLabel: relativeDay(r.Publication_Date),
      relation: mType === "focus" ? "Focus on" : mType === "mention" ? "Mentions" : mType === "sector" ? "Sector" : "",
      entityName: str(match?.entity_name),
      entityIso2: match ? readHqCountryIso2(match) : null,
      entityHref:
        entityId > 0 ? (mType === "sector" ? `/sector/${entityId}` : `/company/${entityId}`) : undefined,
      title: str(r.Headline),
      href: `/article/${r.id}`,
      isNew: pub ? pub.getTime() >= cutoff : false,
    };
  });
  return {
    items,
    total: num(list[0]?.total_count) || items.length,
    newCount: num(list[0]?.new_count),
  };
}

// ── Insights ────────────────────────────────────────────────────────────
function insightTone(type: string): ListInsightItem["tone"] {
  if (/deal/i.test(type)) return "deal";
  if (/company/i.test(type)) return "company";
  return "sector";
}

export type ListInsightsResult = { items: ListInsightItem[]; total: number };

/** GET Get_All_Content_Articles?list_id=… */
export async function fetchListInsights(
  listId: number,
  opts: { perPage?: number; signal?: AbortSignal } = {}
): Promise<ListInsightsResult> {
  const params = new URLSearchParams({
    Offset: "1",
    Per_page: String(opts.perPage ?? 20),
    portfolio_only: "false",
    list_id: String(listId),
  });
  const res = await call<Raw>(CONTENT, "/Get_All_Content_Articles", { params, signal: opts.signal });
  const rows = Array.isArray(res.items) ? (res.items as Raw[]) : [];
  const items = rows.map((r): ListInsightItem => {
    const type = str(r.Content_Type);
    return {
      id: String(r.id),
      type,
      tone: insightTone(type),
      dateLabel: fullDate(r.Publication_Date),
      title: str(r.Headline),
      summary: str(r.summary) || str(r.Strapline),
      href: `/article/${r.id}`,
    };
  });
  return { items, total: num(res.totalItems ?? res.itemsTotal) || items.length };
}

// ── Corporate events ────────────────────────────────────────────────────
function eventTone(type: string): ListEventItem["tone"] {
  const t = type.toLowerCase();
  if (/acqui/.test(t)) return "acq";
  if (/invest/.test(t)) return "inv";
  return "pt";
}

export type ListEventsResult = { items: ListEventItem[]; total: number };

/** GET get_all_corporate_events?list_id=… (last 12 months) */
export async function fetchListEvents(
  listId: number,
  opts: { perPage?: number; signal?: AbortSignal } = {}
): Promise<ListEventsResult> {
  const from = new Date();
  from.setFullYear(from.getFullYear() - 1);
  const params = new URLSearchParams({
    Page: "0",
    Per_page: String(opts.perPage ?? 20),
    list_id: String(listId),
    portfolio_only: "false",
    Date_start: from.toISOString().slice(0, 10),
    EV_min: "0",
    EV_max: "0",
    Amount_min: "0",
    Amount_max: "0",
    preferred_currency_id: String(readPlatformCurrencyIdClient()),
  });
  const res = await call<Raw>(EVENTS, "/get_all_corporate_events", { params, signal: opts.signal });
  const rows = Array.isArray(res.items) ? (res.items as Raw[]) : [];
  const items = rows.map((r): ListEventItem => {
    const type = str(r.deal_type);
    const others = Array.isArray(r.other_counterparties) ? (r.other_counterparties as Raw[]) : [];
    const advisors = Array.isArray(r.advisors) ? (r.advisors as Raw[]) : [];
    const parties: ListEventItem["parties"] = [];
    const company = (x: Raw): Raw => ((x._new_company ?? x.new_company ?? x.company ?? x) as Raw) || {};
    const seen = new Set<string>();
    const push = (role: string, c: Raw, advisor: boolean) => {
      const name = str(c.name) || str(c.company_name);
      if (!name) return;
      const key = `${role}|${name}`;
      if (seen.has(key)) return;
      seen.add(key);
      const id = num(c.id);
      const isInvestor = Boolean(c._is_that_investor);
      parties.push({
        role,
        name,
        iso2: readHqCountryIso2(c),
        href: id > 0 ? (advisor ? `/advisor/${id}` : isInvestor ? `/investors/${id}` : `/company/${id}`) : undefined,
      });
    };
    for (const o of others) {
      const ct = (o._counterparty_type ?? o._counterpartys_type ?? {}) as Raw;
      push(str(ct.counterparty_status) || str(o.counterparty_status) || "Party", company(o), false);
    }
    for (const a of advisors) push("Advisor", company(a), true);
    let value = formatCorporateEventAmountCell(r, "Undisclosed");
    // The platform table dashes partnerships; the list view shows the stake when one is known.
    if (/partnership/i.test(type) && (!value || value === "Undisclosed" || value === "-")) {
      value = formatCorporateEventAmountCell({ ...r, deal_type: "" }, "Undisclosed");
    }
    return {
      id: String(r.id),
      title: str(r.description),
      href: `/corporate-event/${r.id}`,
      dateLabel: fullDate(r.announcement_date),
      type,
      tone: eventTone(type),
      parties: parties.slice(0, 4),
      dealValue: value && value !== "-" ? value : "Undisclosed",
    };
  });
  return { items, total: num(res.itemsTotal ?? res.itemTotal) || items.length };
}

// ── Transaction comps ───────────────────────────────────────────────────
const LOGO_COLORS = ["#1F5FBF", "#3D4657", "#0F7040", "#C2453C", "#7A5BD0", "#182A9B", "#0A5E75", "#7A5605"];
const CURRENCY_SYMBOL: Record<string, string> = { USD: "$", EUR: "€", GBP: "£" };

function initials(name: string): string {
  const parts = name.split(/\s+/).filter(Boolean);
  return (parts.length > 1 ? parts[0][0] + parts[1][0] : name.slice(0, 2)).toUpperCase();
}

function logoColor(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return LOGO_COLORS[h % LOGO_COLORS.length];
}

function multiple(v: unknown): string | null {
  const n = Number(v);
  return v == null || !Number.isFinite(n) ? null : `${n.toFixed(1)}x`;
}

export type ListCompsResult = { items: ListCompItem[]; total: number; currencySymbol: string };

/** GET transaction_comps_list?list_id=… (`transaction_comps` as a fallback name). */
export async function fetchListComps(
  listId: number,
  opts: { perPage?: number; signal?: AbortSignal } = {}
): Promise<ListCompsResult> {
  const params = new URLSearchParams({
    page: "1",
    per_page: String(opts.perPage ?? 20),
    sort_by: "deal_date",
    sort_dir: "desc",
    list_id: String(listId),
    list_match: "target",
    preferred_currency_id: String(readPlatformCurrencyIdClient()),
  });
  let res: Raw;
  try {
    res = await call<Raw>(COMPS, "/transaction_comps_list", { params, signal: opts.signal });
  } catch (e) {
    if ((e as { status?: number }).status !== 404) throw e;
    res = await call<Raw>(COMPS, "/transaction_comps", { params, signal: opts.signal });
  }
  const rows = Array.isArray(res.items) ? (res.items as Raw[]) : [];
  const items = rows.map((r): ListCompItem => {
    const name = str(r.company_name);
    const id = num(r.company_id);
    const acquirers = Array.isArray(r.acquirers) ? (r.acquirers as Raw[]) : [];
    const date = fullDate(r.deal_date);
    const to = acquirers[0] ? ` · to ${str(acquirers[0].name)}` : "";
    return {
      id: `${id}-${str(r.deal_date)}-${rows.indexOf(r)}`,
      target: name,
      href: id > 0 ? `/company/${id}` : undefined,
      subtitle: `${date}${to}`,
      evGbpM: r.ev_m == null || !Number.isFinite(Number(r.ev_m)) ? null : Math.round(Number(r.ev_m)),
      evRevenue: multiple(r.ev_revenue),
      evRevenueBasis: str(r.ev_revenue_basis) || undefined,
      evEbitda: multiple(r.ev_ebitda),
      evEbitdaBasis: str(r.ev_ebitda_basis) || undefined,
      logoColor: logoColor(name),
      logoText: initials(name),
      iso2: readHqCountryIso2(r),
      logo: typeof r.logo === "string" && r.logo ? r.logo : null,
    };
  });
  const code = str(res.preferred_currency_code).toUpperCase();
  return {
    items,
    total: num(res.total) || items.length,
    currencySymbol: CURRENCY_SYMBOL[code] ?? (code || "£"),
  };
}

// ── Deal Radar ──────────────────────────────────────────────────────────
export type ListDealRadarResult = { items: ListDealRadarItem[]; total: number };

/** GET lists/{id}/deal-radar */
export async function fetchListDealRadar(
  listId: number,
  opts: { limit?: number; signal?: AbortSignal } = {}
): Promise<ListDealRadarResult> {
  const params = new URLSearchParams({
    limit: String(opts.limit ?? 25),
    offset: "0",
    preferred_currency_id: String(readPlatformCurrencyIdClient()),
  });
  const res = await call<Raw>(USER, `/lists/${listId}/deal-radar`, { params, signal: opts.signal });
  const rows = Array.isArray(res.items) ? (res.items as Raw[]) : [];
  const items = rows.map((r): ListDealRadarItem => {
    const id = num(r.company_id);
    const stage = str(r.transaction_status);
    const sectors = Array.isArray(r.primary_sectors) ? (r.primary_sectors as Raw[]) : [];
    return {
      id: String(id || r.name),
      company: str(r.name),
      href: id > 0 ? `/company/${id}` : undefined,
      sectors: sectors.map((s) => str(s.name)).filter(Boolean),
      iso2: readHqCountryIso2(r),
      stage,
      stageTone: /reported/i.test(stage) ? "reported" : "anticipated",
    };
  });
  const total = num(((res.pagination ?? {}) as Raw).total_items);
  return { items, total: total || items.length };
}

// ── Most active ─────────────────────────────────────────────────────────
/** GET lists/{id}/most-active?type=investors|advisors */
export async function fetchListMostActive(
  listId: number,
  type: "investors" | "advisors",
  opts: { limit?: number; signal?: AbortSignal } = {}
): Promise<ListActiveParty[]> {
  const params = new URLSearchParams({ type, limit: String(opts.limit ?? 5) });
  const rows = await call<Raw[]>(USER, `/lists/${listId}/most-active`, { params, signal: opts.signal });
  return (Array.isArray(rows) ? rows : []).map((r) => {
    const id = num(r.id);
    const names = Array.isArray(r.items) ? (r.items as unknown[])
          .map((x) =>
            typeof x === "string"
              ? x.trim()
              : str((x as Raw | null)?.name) || str((x as Raw | null)?.company_name) || str((x as Raw | null)?.title)
          )
          .filter(Boolean) : [];
    const count = num(r.count);
    const shown = names.slice(0, 3).join(", ");
    const more = names.length > 3 ? ` +${names.length - 3}` : "";
    const unit = type === "investors" ? "compan" : "deal";
    return {
      name: str(r.name),
      href: id > 0 ? (type === "investors" ? `/investors/${id}` : `/advisor/${id}`) : undefined,
      iso2: readHqCountryIso2(r),
      detail: type === "advisors" && !shown ? `Advised on ${count} list deals` : `${shown}${more}`,
      countLabel:
        type === "investors"
          ? `${count} ${count === 1 ? "company" : "companies"}`
          : `${count} ${count === 1 ? unit : `${unit}s`}`,
    };
  });
}

// ── Alerts ──────────────────────────────────────────────────────────────
// Xano GET/PUT lists/{id}/alerts. Every switch is on unless it is explicitly false.
type RawAlerts = {
  notify?: boolean;
  new_entity_added?: boolean;
  news?: boolean;
  insights?: boolean;
  corporate_events?: boolean;
  /** Shown in the bell. */
  in_app?: boolean;
  /** Included in the platform email digest. */
  daily_digest?: boolean;
};

function toAlerts(r: RawAlerts): ListAlertSettings {
  return {
    notify: r.notify !== false,
    newEntity: r.new_entity_added !== false,
    news: r.news !== false,
    insights: r.insights !== false,
    events: r.corporate_events !== false,
    inApp: r.in_app !== false,
    dailyDigest: r.daily_digest !== false,
  };
}

/** GET lists/{id}/alerts */
export async function fetchListAlerts(listId: number, signal?: AbortSignal): Promise<ListAlertSettings> {
  return toAlerts(await call<RawAlerts>(USER, `/lists/${listId}/alerts`, { signal }));
}

/** PUT lists/{id}/alerts — partial: keys not sent keep their value. */
export async function saveListAlerts(
  listId: number,
  patch: Partial<ListAlertSettings>,
  /** Full state after the patch (used to keep the master switch when only it changes). */
  next?: ListAlertSettings
): Promise<ListAlertSettings> {
  // The master switch has its own endpoint.
  if (patch.notify !== undefined) {
    const notify = await setListNotify(listId, patch.notify);
    const rest = { ...patch };
    delete rest.notify;
    if (Object.keys(rest).length === 0) return { ...(next as ListAlertSettings), notify };
    const saved = await saveListAlerts(listId, rest, next);
    return { ...saved, notify };
  }
  const settings: RawAlerts = {};
  if (patch.newEntity !== undefined) settings.new_entity_added = patch.newEntity;
  if (patch.news !== undefined) settings.news = patch.news;
  if (patch.insights !== undefined) settings.insights = patch.insights;
  if (patch.events !== undefined) settings.corporate_events = patch.events;
  if (patch.inApp !== undefined) settings.in_app = patch.inApp;
  if (patch.dailyDigest !== undefined) settings.daily_digest = patch.dailyDigest;
  const saved = toAlerts(await call<RawAlerts>(USER, `/lists/${listId}/alerts`, { method: "PUT", body: { settings } }));
  // PUT does not return the master switch; keep the one we already know.
  return { ...saved, notify: next ? next.notify : saved.notify };
}
