import { fetchFiPeers } from "./apiClient";
import { FI_PEERS_PER_PAGE } from "./filterPayload";
import type {
  FiCompanyRow,
  FiFetchResult,
  FiPeersRequest,
  FiPeersResponse,
} from "./types";

/** How the curated peer list and the filters combine into one peer set. */
export type FiPeerLogic = "or" | "and";

export interface FiPeerSetConfig {
  /** Curated "Peers & competitors" for the target (from company_peers_and_targets). */
  curatedIds: number[];
  /** Whether the curated list is currently a term of the peer set. */
  peersOn: boolean;
  logic: FiPeerLogic;
}

/**
 * - curated: curated peers only (no filters) — the default when curated peers exist
 * - filters: filters only (curated list switched off, or none exists)
 * - union: curated OR filters ("Match any")
 * - intersection: curated AND filters ("Match all")
 * - none: nothing selected
 */
export type FiPeerSetKind = "curated" | "filters" | "union" | "intersection" | "none";

export function classifyPeerSet(config: FiPeerSetConfig, hasFilters: boolean): FiPeerSetKind {
  const curatedActive = config.peersOn && config.curatedIds.length > 0;
  if (curatedActive) {
    if (!hasFilters) return "curated";
    return config.logic === "or" ? "union" : "intersection";
  }
  return hasFilters ? "filters" : "none";
}

/** Kinds whose rows are resolved on the client (small sets, paginated locally). */
export function isLocalPeerSet(kind: FiPeerSetKind): boolean {
  return kind === "curated" || kind === "intersection" || kind === "none";
}

export function uniqueIds(...lists: number[][]): number[] {
  return Array.from(new Set(lists.flat().filter((id) => Number.isFinite(id) && id > 0)));
}

/**
 * Peers API request that matches no filter on its own, so only
 * `company_ids_include` companies come back. Used to load an explicit list.
 * Callers still filter the response to the requested ids.
 */
export function toIncludeOnlyRequest(request: FiPeersRequest): FiPeersRequest {
  return {
    ...request,
    sectors_id: [],
    regions: [],
    location_ids: [],
    revenue_min_usd_m: "999999999",
    revenue_max_usd_m: "0",
    ebitda_margin_min: "0",
    ebitda_margin_max: "0",
    ev_min_usd_m: "0",
    ev_max_usd_m: "0",
  };
}

/** Loads page 1, then every row when the peer set spans more than one page. */
export async function fetchAllPeers(
  request: FiPeersRequest
): Promise<FiFetchResult<FiPeersResponse>> {
  const first = await fetchFiPeers({ ...request, page: 1, per_page: FI_PEERS_PER_PAGE });
  if (!first.ok) return first;
  if (first.data.total_peers <= first.data.peers.length) return first;
  const full = await fetchFiPeers({
    ...request,
    page: 1,
    per_page: first.data.total_peers,
  });
  return full.ok ? full : first;
}

/** Loads exactly the given companies via the peers API (include-only). */
export async function fetchPeersByIds(
  request: FiPeersRequest,
  ids: number[]
): Promise<FiFetchResult<FiPeersResponse>> {
  const wanted = new Set(ids);
  const result = await fetchFiPeers({
    ...toIncludeOnlyRequest({ ...request, company_ids_include: ids }),
    page: 1,
    per_page: Math.max(ids.length, FI_PEERS_PER_PAGE),
  });
  if (!result.ok) return result;
  const peers = result.data.peers.filter((peer) => wanted.has(peer.company_id));
  return { ok: true, data: { ...result.data, peers, total_peers: peers.length } };
}

/** Largest revenue first, rows without revenue last. */
export function sortByRevenueDesc(rows: FiCompanyRow[]): FiCompanyRow[] {
  return [...rows].sort((a, b) => {
    const av = a.revenue_m_usd;
    const bv = b.revenue_m_usd;
    if (av == null && bv == null) return a.company_name.localeCompare(b.company_name);
    if (av == null) return 1;
    if (bv == null) return -1;
    return bv - av;
  });
}
