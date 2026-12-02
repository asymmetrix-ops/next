import type { ListChange } from "@/components/portfolio/summary/types";

const XANO_LIST_CHANGES_BASE = "https://xdil-abvj-o7rq.e2.xano.io/api:jlAOWruI";

export type ListChanges = {
  days: number;
  added: number;
  removed: number;
  events: number;
  news: number;
  items: ListChange[];
};

const str = (v: unknown): string | undefined =>
  typeof v === "string" && v.trim() ? v.trim() : undefined;

function formatDay(v: unknown): string {
  const n = typeof v === "number" ? v : Number(v);
  const d = typeof v === "string" && Number.isNaN(n) ? new Date(v) : new Date(n);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

/**
 * `items` was empty in the sample response, so the item shape is not confirmed.
 * This reads the likely field names defensively; adjust once a non-empty
 * response is available.
 */
function toItem(raw: unknown): ListChange | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const kindRaw = (str(r.kind) ?? str(r.change_type) ?? str(r.type) ?? str(r.action) ?? "").toLowerCase();
  const kind: ListChange["kind"] = kindRaw.startsWith("remov") ? "removed" : "added";
  const entityName = str(r.entity_name) ?? str(r.name) ?? str(r.label);
  if (!entityName) return null;
  const entityType = str(r.entity_type) ?? str(r.entity);
  const id = Number(r.entity_id ?? r.id);
  const paths: Record<string, string> = {
    company: "/company",
    investor: "/investors",
    advisor: "/advisor",
    individual: "/individual",
    sector: "/sector",
  };
  const base = entityType ? paths[entityType.toLowerCase()] : undefined;
  const meta = [entityType && entityType[0].toUpperCase() + entityType.slice(1), str(r.location) ?? str(r.hq)]
    .filter(Boolean)
    .join(" · ");
  return {
    kind,
    entityName,
    entityHref: base && Number.isFinite(id) && id > 0 ? `${base}/${id}` : undefined,
    entityMeta: meta || undefined,
    field: str(r.field) ?? str(r.field_label),
    from: str(r.from) ?? str(r.old_value),
    to: str(r.to) ?? str(r.new_value),
    note: str(r.note) ?? str(r.description),
    dateLabel: formatDay(r.date ?? r.changed_at ?? r.created_at),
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
  const items = Array.isArray(json.items) ? json.items : [];
  return {
    days: Number(json.days) || days,
    added: Number(json.added) || 0,
    removed: Number(json.removed) || 0,
    events: Number(json.corporate_events) || 0,
    news: Number(json.news) || 0,
    items: items.map(toItem).filter((x): x is ListChange => x !== null),
  };
}
