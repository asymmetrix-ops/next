import { COMPANIES_API_BASE } from "@/lib/companiesFilterPayload";

export type TimelineCategory = "acquisition" | "merger" | "funding";

export type TimelineItem = {
  id: number;
  date: string;
  date_display: string;
  deal_type: string;
  category: TimelineCategory;
  lane: "above" | "below";
  company_role: "target" | "buyer" | "seller" | "other";
  title: string;
  value_usd_m: number | null;
  value_label: string;
  value_kind: "disclosed" | "estimated" | "undisclosed";
  size_ratio: number | null;
  counterparties: { id: number; name: string; role: string }[];
  source_url: string | null;
};

export type TimelineMilestone = {
  id: number;
  date: string;
  date_display: string;
  deal_type: string;
  label: string;
  description: string;
};

export type CompanyTimeline = {
  range: { start: string | null; end: string };
  counts: {
    acquisition: number;
    merger: number;
    funding: number;
    undisclosed: number;
    total: number;
  };
  scale_max_usd_m: Record<TimelineCategory, number | null>;
  items: TimelineItem[];
  milestones: TimelineMilestone[];
  skipped_no_date: number;
};

export type CompanyHeadstats = {
  corporate_events: {
    total: number;
    breakdown_display: string;
  };
  capital_deployed: {
    display: string | null;
    note: string | null;
  };
  capital_raised: {
    display: string | null;
    date_range_display: string | null;
  };
  ownership: {
    current_owner: {
      id: number;
      name: string;
      path: string;
      majority_since_display: string | null;
      hold_display: string | null;
    } | null;
    ownership_type: { id: number; name: string } | null;
  };
  last_event: {
    id: number;
    deal_type: string;
    announcement_display: string;
    relative_display: string;
  } | null;
};

type Party = { id: number; name: string; path?: string };

export type TimelineTableEvent = {
  id: number;
  description: string | null;
  announcement_date: string | null;
  deal_type: string | null;
  deal_status: string | null;
  this_company_status: string | null;
  targets: Party[];
  buyers_investors: Party[];
  sellers: Party[];
  investment_display: string | null;
  ev_display: string | null;
  advisors_names: string[];
  target_company?: { counterparty_announcement_url?: string | null } | null;
};

function authHeaders(): Record<string, string> | null {
  if (typeof window === "undefined") return null;
  const token = localStorage.getItem("asymmetrix_auth_token");
  if (!token) return null;
  return { Authorization: `Bearer ${token}`, Accept: "application/json" };
}

async function getJson<T>(path: string): Promise<T | null> {
  const headers = authHeaders();
  if (!headers) return null;
  try {
    const res = await fetch(`${COMPANIES_API_BASE}/${path}`, {
      method: "GET",
      headers,
      credentials: "include",
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export const fetchCompanyTimeline = (id: number | string) =>
  getJson<CompanyTimeline>(`get_company_timeline/${encodeURIComponent(String(id))}`);

export const fetchCompanyHeadstats = (id: number | string) =>
  getJson<CompanyHeadstats>(`get_company_headstats/${encodeURIComponent(String(id))}`);

/** Loads every published event (table always shows all), 100 per page. */
export async function fetchAllCompanyEvents(
  id: number | string
): Promise<TimelineTableEvent[]> {
  const all: TimelineTableEvent[] = [];
  for (let page = 1; page <= 20; page++) {
    const data = await getJson<{
      items?: TimelineTableEvent[];
      next_page?: number | null;
    }>(`get_company_corporate_events/${encodeURIComponent(String(id))}?page=${page}&page_size=100`);
    if (!data) break;
    all.push(...(data.items ?? []));
    if (!data.next_page) break;
  }
  return all;
}

export const TIMELINE_COLORS: Record<TimelineCategory, string> = {
  acquisition: "#16a34a",
  merger: "#0891b2",
  funding: "#7c3aed",
};
