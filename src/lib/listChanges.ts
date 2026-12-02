import { readHqCountryIso2 } from "@/lib/dealRadar";
import type { ListChange } from "@/components/portfolio/summary/types";

const XANO_LIST_CHANGES_BASE = "https://xdil-abvj-o7rq.e2.xano.io/api:jlAOWruI";

export type ListChanges = {
  days: number;
  added: number;
  removed: number;
  events: number;
  news: number;
  /** Tab badge totals. */
  newsTotal: number;
  newsNew: number;
  insightsTotal: number;
  dealRadarTotal: number;
  eventsTotal: number;
  compsTotal: number;
  items: ListChange[];
};

const str = (v: unknown): string | undefined =>
  typeof v === "string" && v.trim() ? v.trim() : undefined;

function formatDay(v: unknown): string {
  const n = typeof v === "number" ? v : Number(v);
  const d = typeof v === "string" && Number.isNaN(n) ? new Date(v) : new Date(n);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

const PATHS: Record<string, string> = {
  company: "/company",
  investor: "/investors",
  advisor: "/advisor",
  individual: "/individual",
  sector: "/sector",
};

function toItem(raw: unknown): ListChange | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const entityName = str(r.entity_name) ?? str(r.company_name);
  if (!entityName) return null;
  const entityType = str(r.entity_type) ?? "company";
  const id = Number(r.entity_id ?? r.company_id);
  const base = PATHS[entityType.toLowerCase()];
  const location = str(r.location) ?? str(r.city);
  const meta = [entityType[0].toUpperCase() + entityType.slice(1), location].filter(Boolean).join(" · ");
  return {
    kind: str(r.kind) === "removed" ? "removed" : "added",
    entityName,
    entityHref: base && Number.isFinite(id) && id > 0 ? `${base}/${id}` : undefined,
    entityMeta: meta,
    entityIso2: readHqCountryIso2(r),
    field: str(r.field),
    from: str(r.from),
    to: str(r.to),
    note: str(r.note) ?? str(r.reason_text),
    dateLabel: formatDay(r.date ?? r.created_at),
  };
}

/** GET lists/{id}/summary?days=30 */
export async function fetchListChanges(
  listId: number,
  opts: { days?: number; signal?: AbortSignal } = {}
): Promise<ListChanges> {
  const token =
    typeof window !== "undefined" ? localStorage.getItem("asymmetrix_auth_token") : null;
  if (!token) throw Object.assign(new Error("Please sign in."), { status: 401 });

  const days = opts.days ?? 30;
  const res = await fetch(`${XANO_LIST_CHANGES_BASE}/lists/${listId}/summary?days=${days}`, {
    method: "GET",
    headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
    signal: opts.signal,
  });
  if (!res.ok) {
    throw Object.assign(new Error(`Request failed: ${res.status} ${res.statusText}`), {
      status: res.status,
    });
  }
  const json = (await res.json()) as Record<string, unknown>;
  const n = (v: unknown) => Number(v) || 0;
  const items = Array.isArray(json.items) ? json.items : [];
  return {
    days: n(json.days) || days,
    added: n(json.added),
    removed: n(json.removed),
    events: n(json.corporate_events),
    news: n(json.news),
    newsTotal: n(json.news_total),
    newsNew: n(json.news_new),
    insightsTotal: n(json.insights_total),
    dealRadarTotal: n(json.deal_radar_total),
    eventsTotal: n(json.events_total),
    compsTotal: n(json.comps_total),
    items: items.map(toItem).filter((x): x is ListChange => x !== null),
  };
}
