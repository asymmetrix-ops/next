import type { ListCompositionSegment } from "@/components/portfolio/summary/types";

const XANO_LIST_SUMMARY_BASE = "https://xdil-abvj-o7rq.e2.xano.io/api:FCVNNEam";

export type ListComposition = {
  total: number;
  entityType: ListCompositionSegment[];
  ownership: ListCompositionSegment[];
  secondarySectors: ListCompositionSegment[];
};

const ENTITY_COLORS: Record<string, string> = {
  companies: "var(--lp-blue-500)",
  investors: "var(--lp-purple-dot)",
  advisors: "var(--lp-teal-dot)",
};

const PALETTE = [
  "var(--lp-blue-500)",
  "var(--lp-purple-dot)",
  "var(--lp-teal-dot)",
  "var(--lp-pos-dot)",
  "var(--lp-warn-dot)",
  "#9AA6BE",
];

type RawItem = { key?: string; id?: number; label?: string; count?: number };

function toSegments(raw: unknown, colorFor: (item: RawItem, i: number) => string): ListCompositionSegment[] {
  if (!Array.isArray(raw)) return [];
  return (raw as RawItem[])
    .filter((r) => r && typeof r.label === "string" && Number(r.count) > 0)
    .map((r, i) => ({ label: r.label as string, count: Number(r.count), color: colorFor(r, i) }));
}

/** GET lists/{id}/composition?top_sectors=5 */
export async function fetchListComposition(
  listId: number,
  opts: { topSectors?: number; signal?: AbortSignal } = {}
): Promise<ListComposition> {
  const token =
    typeof window !== "undefined" ? localStorage.getItem("asymmetrix_auth_token") : null;
  if (!token) throw Object.assign(new Error("Please sign in."), { status: 401 });

  const url = `${XANO_LIST_SUMMARY_BASE}/lists/${listId}/composition?top_sectors=${opts.topSectors ?? 5}`;
  const res = await fetch(url, {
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
  return {
    total: Number(json.total) || 0,
    entityType: toSegments(json.entity_type, (r, i) => ENTITY_COLORS[r.key ?? ""] ?? PALETTE[i % PALETTE.length]),
    ownership: toSegments(json.ownership, (_r, i) => PALETTE[(i + 5) % PALETTE.length]),
    secondarySectors: toSegments(json.top_secondary_sectors, (_r, i) => PALETTE[i % PALETTE.length]),
  };
}
