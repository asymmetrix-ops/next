export type BuyerInvestorType =
  | "private_equity"
  | "venture_capital"
  | "da_strategic"
  | "other_strategic";

export interface CorporateEventsFilters {
  primary_sectors_ids: number[];
  Secondary_sectors_ids: number[];
  deal_types: string[];
  Countries: string[];
  Provinces: string[];
  Cities: string[];
  // Optional geographic grouping filters (match Companies page UI)
  continentalRegions?: string[];
  subRegions?: string[];
  Date_start: string | null;
  Date_end: string | null;
  search_query: string;
  Page: number;
  Per_page: number;
  Deal_Status: string[];
  Funding_stage?: string[];
  Buyer_Investor_Types?: BuyerInvestorType[];
  user_id?: number | null;
  portfolio_only?: boolean;
  followed_entity_types?: string[];
  // New portfolio filter fields
  show_followed?: boolean;
  filter_advisor_ids?: number[];
  filter_company_ids?: number[];
  filter_investor_ids?: number[];
  filter_sector_ids?: number[];
  filter_individual_ids?: number[];
  EV_min?: string;
  EV_max?: string;
  Amount_min?: string;
  Amount_max?: string;
  Product_Types?: string[];
  target_company_id?: number;
  new_company_id?: number;
  individual_id?: number;
  investor_id?: number;
  /** Platform currency for converted deal amounts (USD=15, EUR=6, GBP=7). */
  preferred_currency_id?: number;
}

export interface CorporateEventsStats {
  acquisitions: number;
  investments: number;
  ipos: number;
}

export interface Currency {
  Currency: string;
}

export interface InvestmentData {
  investment_amount_m: string;
  currency: Currency;
  investment_amount_m_native_currency_id?: number;
  // Optional funding stage for investment-type events. API currently uses
  // `Funding_stage` (capital F) but we also accept a lowercase variant.
  Funding_stage?: string;
  funding_stage?: string;
}

export interface EnterpriseValueData {
  enterprise_value_m: string;
  currency: Currency;
  enterprise_value_m_native_currency_id?: number;
}

export interface Sector {
  sector_name: string;
}

// Rich sector variants for new API shapes
export interface PrimarySector extends Sector {
  Sector_importance?: string;
}

export interface SubSector extends Sector {
  Sector_importance?: string;
  related_primary_sector?: Sector; // legacy
  related_primary_sectors?: Sector[]; // new
}

export interface Company {
  id: number;
  name: string;
  country: string;
  locations_id?: number;
  sectors_id?: number[];
  // New API fields: arrays of strings or sector objects
  primary_sectors?: Array<string | Sector>;
  secondary_sectors?: Array<string | Sector>;
  _sectors_primary: Sector[];
  _sectors_secondary: Sector[];
}

export interface TargetCounterparty {
  id: number;
  new_company_counterparty: number;
  new_company: Company;
}

export interface OtherCounterparty {
  id: number;
  new_company_counterparty: number;
  _new_company: {
    id: number;
    name: string;
    _is_that_investor: boolean;
    _is_that_data_analytic_company: boolean;
    _url?: string;
  };
  _counterparty_type: {
    counterparty_status: string;
  };
}

export interface Advisor {
  _new_company: {
    id: number;
    name: string;
  };
}

export interface Target {
  id: number;
  name: string;
  path: string;
  route: string;
  entity_type: string;
  hq_iso2?: string | null;
  hq_country?: string | null;
}

export interface CorporateEvent {
  id: number;
  description: string;
  announcement_date: string;
  deal_type: string;
  target_counterparty: TargetCounterparty;
  targets?: Target[];
  investment_data: InvestmentData;
  ev_data: EnterpriseValueData;
  other_counterparties: OtherCounterparty[];
  advisors: Advisor[];
}

export interface CorporateEventsResponse {
  itemsReceived: number;
  curPage: number;
  nextPage: number | null;
  prevPage: number | null;
  offset: number;
  /** Real ceil(itemsTotal / Per_page), minimum 1 — reliable even on empty/out-of-range pages. */
  pageTotal: number;
  /** Canonical total match count. Use this for "N results". */
  itemsTotal: number;
  /** @deprecated Legacy alias of itemsTotal, kept for backward compatibility. Use itemsTotal. */
  itemTotal: number;
  items: CorporateEvent[];
  acquisitions: number;
  investments: number;
  ipos: number;
  ev_buckets_present: boolean;
  ev_buckets: unknown[];
  total_ev_m: number;
}

// Corporate Event Detail Page Interfaces
export interface CorporateEventDetail {
  id: number;
  created_at: number;
  description: string;
  long_description: string;
  deal_status: string;
  announcement_date: string;
  closed_date: string;
  deal_type: string;
  investment_data: {
    investment_amount_source: string;
    investment_amount_m: string;
    currency_id: number;
    Funding_stage: string;
  };
  deal_terms_data: {
    deal_terms: string;
    deal_terms_source: string;
  };
  ev_data: {
    ev_source: string;
    EV_source_type: string;
    enterprise_value_m: string;
    currency_id: number;
    ev_band: string;
    _currency: {
      id: number;
      created_at: number;
      Currency: string;
    };
  };
}

export interface CorporateEventCounterparty {
  id: number;
  new_company_counterparty: number;
  counterparty_type: number;
  counterparty_announcement_url: string;
  counterparty_individuals: Array<{
    id: number;
    individuals_id: number;
    advisor_individuals: string;
  }>;
  _counterpartys_type?: {
    id: number;
    created_at: number;
    counterparty_status: string;
    notion_id: string;
  };
  // New API variant name
  _counterparty_type?: {
    id?: number;
    created_at?: number;
    counterparty_status?: string;
    notion_id?: string;
  };
  _new_company: {
    id: number;
    name: string;
    primary_business_focus_id: number[];
    sectors_id: number[];
    linkedin_data: {
      linkedin_logo: string;
    };
    _is_that_investor: boolean;
    _is_that_data_analytic_company: boolean;
    _url?: string;
    _linkedin_data_of_new_company?: {
      linkedin_logo: string;
    };
  };
}

export interface CorporateEventAdvisor {
  id: number;
  corporate_events_id: number;
  counterparty_advised: number;
  new_company_advised: number;
  advisor_role_id: number;
  individuals_id: number[];
  announcement_url: string;
  _new_company: {
    id: number;
    name: string;
  };
  _counterparties: {
    id: number;
    new_company_counterparty: number;
    counterparty_name: string;
    _new_company: {
      id: number;
      name: string;
      _linkedin_data_of_new_company?: { linkedin_logo: string };
    };
  };
  _advisor_role: {
    id: number;
    counterparty_status: string;
  };
}

/** Company involved in a Leadership change (joined or left). */
export interface LeadershipChangeCompany {
  id: number;
  name: string;
  logo?: string | null;
  hq_iso2?: string | null;
  hq_country?: string | null;
  sector?: string | null;
  sector_id?: number | null;
  ownership?: string | null;
  is_data_analytics?: boolean;
}

/** One past/current role of the individual (backend returns the last 3). */
export interface LeadershipChangeRole {
  role: string;
  company_id?: number | null;
  company_name?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  is_current?: boolean;
}

/**
 * `leadership_change` block of `corporate_event_v2` (null for other deal types).
 * Shape agreed with the backend; the individual and company details are
 * expected alongside the fields already returned by `cms_events_get`.
 */
export interface LeadershipChangeDetail {
  sub_type: string;
  status?: string | null;
  announcement_date?: string | null;
  effective_date?: string | null;
  is_interim?: boolean;
  departure_reason?: string | null;
  role_joined?: string | null;
  role_left?: string | null;
  description?: string | null;
  individual_id?: number | null;
  person_name?: string | null;
  individual_last_roles?: LeadershipChangeRole[] | null;
  company_joined?: LeadershipChangeCompany | null;
  company_left?: LeadershipChangeCompany | null;
}

export interface CorporateEventDetailResponse {
  Event: CorporateEventDetail[];
  leadership_change?: LeadershipChangeDetail | null;
  Event_counterparties: CorporateEventCounterparty[];
  Event_advisors: CorporateEventAdvisor[];
  Primary_sectors: PrimarySector[];
  "Sub-sectors": SubSector[];
  Previous_Corporate_Events?: PreviousCorporateEvent[];
}

export interface PreviousCorporateEventCounterparty {
  id: number;
  company_id: number;
  company_name: string;
  company_logo?: string;
  counterparty_type?: number;
  counterparty_status?: string;
}

export interface PreviousCorporateEvent {
  id: number;
  description?: string;
  deal_type?: string;
  deal_status?: string;
  announcement_date?: string;
  closed_date?: string;
  // New API shape (preferred)
  date?: string;
  target?: {
    company_id: number;
    company_name: string;
    company_logo?: string;
  };
  investors?: PreviousCorporateEventCounterparty[] | null;
  investment_amount_m?: number | null;
  enterprise_value_m?: number | null;
  investment_currency?: string;
  enterprise_value_currency?: string;
  target_company_role?: {
    counterparty_status?: string;
    counterparty_type_id?: number;
  };
  // Legacy shape
  counterparties?: PreviousCorporateEventCounterparty[];
}

export interface FilterOptions {
  primary_sectors: Array<{ id: number; name: string }>;
  secondary_sectors: Array<{ id: number; name: string }>;
  deal_types: string[];
  countries: string[];
  provinces: string[];
  cities: string[];
  deal_statuses: string[];
}
