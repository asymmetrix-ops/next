// Bell notifications — Xano group `User` (jlAOWruI), normal user token.
const USER = "https://xdil-abvj-o7rq.e2.xano.io/api:jlAOWruI";

type Raw = Record<string, unknown>;

export type PlatformNotification = {
  id: number;
  isRead: boolean;
  title: string;
  body: string;
  /** Raw event type, e.g. "news_match". */
  type: string;
  createdAt: number | null;
  href?: string;
  /** Lists that generated this notification (more than one → let the user pick). */
  lists: { id: number; name: string }[];
};

export type NotificationsPage = {
  items: PlatformNotification[];
  total: number;
  nextPage: number | null;
  unreadCount: number;
};

export type NotificationSettings = { mutedEvents: string[]; dailyEmail: boolean };

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

function authToken(): string {
  const t = typeof window !== "undefined" ? localStorage.getItem("asymmetrix_auth_token") : null;
  if (!t) throw Object.assign(new Error("Please sign in."), { status: 401 });
  return t;
}

async function call<T>(
  path: string,
  opts: { params?: Record<string, string | number | boolean | undefined>; method?: string; body?: unknown; signal?: AbortSignal } = {}
): Promise<T> {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(opts.params ?? {})) if (v !== undefined) qs.set(k, String(v));
  const res = await fetch(`${USER}${path}${qs.size ? `?${qs}` : ""}`, {
    method: opts.method ?? "GET",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${authToken()}`,
      ...(opts.body ? { "Content-Type": "application/json" } : {}),
    },
    ...(opts.body ? { body: JSON.stringify(opts.body) } : {}),
    signal: opts.signal,
    cache: "no-store",
  });
  if (!res.ok) throw Object.assign(new Error(`Request failed: ${res.status}`), { status: res.status });
  return (await res.json()) as T;
}

const ENTITY_PATHS: Record<string, string> = {
  user_list: "/my-portfolio?list=",
  company: "/company",
  investor: "/investors",
  advisor: "/advisor",
  individual: "/individual",
  sector: "/sector",
  corporate_event: "/corporate-event",
  event: "/corporate-event",
  article: "/article",
  content: "/article",
  list: "/my-portfolio?list=",
};

function hrefOf(r: Raw): string | undefined {
  const direct = str(r.link) || str(r.url) || str(r.href) || str(r.path);
  if (direct) return direct;
  const type = (str(r.entity_type) || str(r.target_type)).toLowerCase();
  const id = Number(r.entity_id ?? r.target_id);
  const base = ENTITY_PATHS[type];
  if (!base || !Number.isFinite(id) || id <= 0) return undefined;
  return base.endsWith("=") ? `${base}${id}` : `${base}/${id}`;
}

function listsOf(r: Raw): { id: number; name: string }[] {
  const out = new Map<number, string>();
  const add = (id: unknown, name: unknown) => {
    const n = Number(id);
    if (Number.isFinite(n) && n > 0 && !out.has(n)) out.set(n, str(name) || `List #${n}`);
  };
  add(r.list_id, r.list_name);
  for (const key of ["lists", "list_ids", "user_lists"]) {
    const v = r[key];
    if (!Array.isArray(v)) continue;
    for (const x of v) {
      if (x && typeof x === "object") add((x as Raw).id ?? (x as Raw).list_id, (x as Raw).name ?? (x as Raw).list_name);
      else add(x, "");
    }
  }
  const t = (str(r.entity_type) || str(r.target_type)).toLowerCase();
  if (t === "user_list" || t === "list") add(r.entity_id ?? r.target_id, r.list_name);
  return Array.from(out, ([id, name]) => ({ id, name }));
}

function readFlag(r: Raw): boolean {
  const v = r.is_read ?? r.isRead ?? r.read;
  if (v === true || v === 1 || v === "true" || v === "1") return true;
  return !v && !!r.read_at;
}

function toNotification(raw: unknown): PlatformNotification | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Raw;
  const id = Number(r.id);
  if (!Number.isFinite(id)) return null;
  const type = str(r.event_type) || str(r.type) || str(r.kind);
  const created = r.created_at ?? r.createdAt;
  const createdAt = typeof created === "number" ? created : created ? Date.parse(String(created)) : NaN;
  return {
    id,
    isRead: readFlag(r),
    title: str(r.message) || str(r.title) || str(r.headline) || str(r.text) || eventTypeLabel(type),
    body: str(r.body) || str(r.description) || str(r.detail),
    type,
    createdAt: Number.isFinite(createdAt) ? createdAt : null,
    href: hrefOf(r),
    lists: listsOf(r),
  };
}

const EVENT_LABELS: Record<string, string> = {
  smart_list_companies_added: "List updates",
  followed_company_update: "Followed companies",
  followed_investor_update: "Followed investors",
  followed_advisor_update: "Followed advisors",
};

/** Human label for an `event_type` (also used by the settings toggles). */
export function eventTypeLabel(type: string): string {
  return EVENT_LABELS[type] ?? humanizeEventType(type);
}

export function humanizeEventType(type: string): string {
  const t = type.replace(/[_-]+/g, " ").trim();
  return t ? t[0].toUpperCase() + t.slice(1) : "Notification";
}

/** GET platform/notifications/unread_count */
export async function fetchUnreadCount(signal?: AbortSignal): Promise<number> {
  const res = await call<Raw>("/platform/notifications/unread_count", { signal });
  const n = Number(res.unread_count);
  return Number.isFinite(n) ? n : 0;
}

/** GET platform/notifications */
export async function fetchNotifications(
  opts: { page?: number; perPage?: number; unreadOnly?: boolean; signal?: AbortSignal } = {}
): Promise<NotificationsPage> {
  const res = await call<Raw>("/platform/notifications", {
    params: {
      page: opts.page ?? 1,
      per_page: Math.min(opts.perPage ?? 20, 50),
      is_read: opts.unreadOnly ? false : undefined,
    },
    signal: opts.signal,
  });
  const page = ((res.page ?? res) as Raw) || {};
  const rows = Array.isArray(page.items) ? (page.items as unknown[]) : [];
  const next = Number(page.nextPage);
  return {
    // Defensive: if the API ignores `is_read=false`, the Unread tab must still hide read rows.
    items: rows
      .map(toNotification)
      .filter((x): x is PlatformNotification => x !== null && !(opts.unreadOnly && x.isRead)),
    total: Number(page.itemsTotal) || rows.length,
    nextPage: Number.isFinite(next) && next > 0 ? next : null,
    unreadCount: Number(res.unread_count) || 0,
  };
}

/** POST platform/notifications/{id}/read */
export async function markNotificationRead(id: number): Promise<void> {
  await call(`/platform/notifications/${id}/read`, { method: "POST" });
}

/** POST platform/notifications/read_all */
export async function markAllNotificationsRead(): Promise<void> {
  await call("/platform/notifications/read_all", { method: "POST" });
}

function toSettings(r: Raw): NotificationSettings {
  return {
    mutedEvents: Array.isArray(r.muted_events) ? (r.muted_events as unknown[]).map(str).filter(Boolean) : [],
    dailyEmail: r.daily_email === true,
  };
}

/** GET platform/notification_settings */
export async function fetchNotificationSettings(signal?: AbortSignal): Promise<NotificationSettings> {
  return toSettings(await call<Raw>("/platform/notification_settings", { signal }));
}

/** PATCH platform/notification_settings (partial) */
export async function saveNotificationSettings(
  patch: Partial<{ mutedEvents: string[]; dailyEmail: boolean }>
): Promise<NotificationSettings> {
  const body: Raw = {};
  if (patch.mutedEvents) body.muted_events = patch.mutedEvents;
  if (patch.dailyEmail !== undefined) body.daily_email = patch.dailyEmail;
  return toSettings(await call<Raw>("/platform/notification_settings", { method: "PATCH", body }));
}

/** PATCH lists/{id}/notify */
export async function setListNotify(listId: number, notify: boolean): Promise<boolean> {
  const res = await call<Raw>(`/lists/${listId}/notify`, { method: "PATCH", body: { notify } });
  return res.notify !== false;
}

export function timeAgo(ts: number | null, now = Date.now()): string {
  if (!ts) return "";
  const s = Math.max(0, Math.round((now - ts) / 1000));
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)}d ago`;
  return new Date(ts).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}
