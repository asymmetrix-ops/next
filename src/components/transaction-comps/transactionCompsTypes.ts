/** Period a multiple is based on, as returned by the API. */
export type MultipleBasis = "LTM" | "LFY" | "LFY-1" | "Fwd";

/** One item of GET /transaction_comps (Xano api:lqZy8LiD). */
export interface TransactionCompRow {
  company_id: number;
  company_name: string;
  logo?: string | null;
  hq_country?: string | null;
  hq_city?: string | null;
  /** EV / revenue / EBITDA in the user's preferred currency (see TransactionCompsResponse.preferred_currency_code). */
  ev_m?: number | null;
  revenue_m?: number | null;
  ebitda_m?: number | null;
  ev_m_usd?: number | null;
  ev_revenue?: number | null;
  /** Null when there is no EV / Revenue. */
  ev_revenue_basis?: MultipleBasis | null;
  ev_ebitda?: number | null;
  /** Null when there is no EV / EBITDA. */
  ev_ebitda_basis?: MultipleBasis | null;
  revenue_m_usd?: number | null;
  ebitda_m_usd?: number | null;
  revenue_growth_pc?: number | null;
  ebitda_margin_pc?: number | null;
  rule_of_40?: number | null;
  financial_year?: number | null;
  /** ISO date (YYYY-MM-DD). */
  deal_date?: string | null;
  deal_type?: string | null;
  /** Name the target traded under before the deal, when it changed. */
  former_name?: string | null;
  corporate_event?: { id: number; name: string } | null;
  acquirers?: { id: number; name: string; logo?: string | null }[] | null;
  primary_sectors?: { id: number; name: string }[] | null;
  ownership?: string | null;
  /** "Proprietary" if EV or Revenue source starts with Proprietary, "Public" if set otherwise, null if neither set. */
  source_tag?: "Public" | "Proprietary" | null;
  /** Always [] for Proprietary comps. */
  source_urls?: string[] | null;
  /** "Structure" and/or "Earnout". Deal Terms Notes are never returned. */
  deal_terms?: string[] | null;
}

export interface TransactionCompsResponse {
  preferred_currency_id?: number;
  preferred_currency_code?: string;
  total: number;
  page: number;
  per_page: number;
  items: TransactionCompRow[];
  /** Present on export requests: {limit, truncated, row_count}. */
  export?: { limit?: number; truncated?: boolean; row_count?: number };
}

export type RangeValue = { min?: number; max?: number };

export interface TransactionCompsQuery {
  /** Fetching rows for a download: the server caps them at the user's export limit. */
  exportMode?: boolean;
  page: number;
  perPage: number;
  searchText: string;
  sortBy: string;
  sortDir: "asc" | "desc";
  /** Range filters keyed by API param stem (ev, ev_revenue, rev_growth, ...). */
  ranges: Record<string, RangeValue>;
  dealDateFrom?: string;
  dealDateTo?: string;
  sectorIds: number[];
  secondarySectorIds: number[];
  countries: string[];
  ownershipIds: number[];
  dealTypes: string[];
  evSourceTypes: string[];
  /** Omitted (all) unless exactly one of Public / Proprietary is chosen. */
  source?: "Public" | "Proprietary";
  /** Structure, Earnout, None: combined as OR. */
  dealTerms: string[];
  acquirerIds: number[];
  ceIds: number[];
  ids: number[];
}

export const DEFAULT_TRANSACTION_COMPS_QUERY: TransactionCompsQuery = {
  page: 1,
  perPage: 25,
  searchText: "",
  sortBy: "deal_date",
  sortDir: "desc",
  ranges: {},
  sectorIds: [],
  secondarySectorIds: [],
  countries: [],
  ownershipIds: [],
  dealTypes: [],
  evSourceTypes: [],
  dealTerms: [],
  acquirerIds: [],
  ceIds: [],
  ids: [],
};

export type TransactionCompsOptionType = "acquirer" | "corporate_event" | "secondary_sector";

export interface TransactionCompsOption {
  id: number;
  label: string;
}

/** One item of GET /corporate_event_transaction_comps?ce_id= (Xano api:lqZy8LiD). */
export interface CorporateEventTransactionComp {
  id: number;
  company_id: number;
  company_name: string;
  logo?: string | null;
  /** ISO date (YYYY-MM-DD). */
  deal_date?: string | null;
  financial_year?: number | null;
  ev_m?: number | null;
  ev_currency?: string | null;
  ev_source_type?: string | null;
  source_tag?: "Public" | "Proprietary" | null;
  source_urls?: string[] | null;
  deal_terms?: string[] | null;
  ev_m_usd?: number | null;
  revenue_m_usd?: number | null;
  ebitda_m_usd?: number | null;
  ev_revenue?: number | null;
  ev_revenue_basis?: MultipleBasis | null;
  ev_ebitda?: number | null;
  ev_ebitda_basis?: MultipleBasis | null;
  revenue_growth_pc?: number | null;
  ebitda_margin_pc?: number | null;
  rule_of_40?: number | null;
  acquirers?: { id: number; name: string; logo?: string | null }[] | null;
}
