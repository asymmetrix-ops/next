import type {
  FilterBarState,
  FilterCombineLogic,
  FilterItem,
} from "@/components/companies/CompaniesFilterBar";
import type {
  BuyerInvestorType,
  CorporateEventsFilters,
} from "@/types/corporateEvents";
import { appendPreferredCurrencyIdToSearchParams } from "@/lib/platformCurrency";

export type CorporateEventsSearchFilters = CorporateEventsFilters;

type SectorRef = { id: number; sector_name: string };

function combineOp(
  item: FilterItem,
  hasPriorClause: boolean,
  defaultLogic: FilterCombineLogic
): "AND" | "OR" {
  if (!hasPriorClause) return "AND";
  const logic = item.combineLogic ?? defaultLogic;
  return logic === "or" ? "OR" : "AND";
}

function hasDateRangeValue(
  value: unknown
): value is { from?: string; to?: string } {
  if (!value || typeof value !== "object") return false;
  const rv = value as { from?: string; to?: string };
  return Boolean(rv.from || rv.to);
}

function hasRangeValue(
  value: unknown
): value is { min?: number; max?: number } {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const rv = value as { min?: number; max?: number };
  return rv.min !== undefined || rv.max !== undefined;
}

function toSentinel(value: number | undefined): string {
  if (value == null || !Number.isFinite(value) || value <= 0) return "0";
  return String(value);
}

function resolveSectorIds(names: string[], sectors: SectorRef[]): number[] {
  const ids = names
    .map((name) => sectors.find((sector) => sector.sector_name === name)?.id)
    .filter((id): id is number => id != null);
  return Array.from(new Set(ids));
}

function parsePortfolioEntityValues(values: string[]): {
  filter_advisor_ids: number[];
  filter_company_ids: number[];
  filter_investor_ids: number[];
  filter_sector_ids: number[];
  filter_individual_ids: number[];
} {
  const result = {
    filter_advisor_ids: [] as number[],
    filter_company_ids: [] as number[],
    filter_investor_ids: [] as number[],
    filter_sector_ids: [] as number[],
    filter_individual_ids: [] as number[],
  };

  for (const rawValue of values) {
    const value = rawValue.includes("|")
      ? rawValue.split("|")[1] ?? rawValue
      : rawValue;
    const dashIdx = value.indexOf("-");
    if (dashIdx === -1) continue;
    const entityType = value.slice(0, dashIdx);
    const id = Number(value.slice(dashIdx + 1));
    if (!Number.isFinite(id)) continue;

    if (entityType === "advisor") result.filter_advisor_ids.push(id);
    else if (entityType === "company") result.filter_company_ids.push(id);
    else if (entityType === "investor") result.filter_investor_ids.push(id);
    else if (entityType === "sector") result.filter_sector_ids.push(id);
    else if (entityType === "individual") result.filter_individual_ids.push(id);
  }

  return result;
}

export type FollowedEntityIds = {
  companies: number[];
  sectors: number[];
  individuals: number[];
  investors: number[];
  advisors: number[];
};

const EMPTY_FOLLOWED_ENTITY_IDS: FollowedEntityIds = {
  companies: [],
  sectors: [],
  individuals: [],
  investors: [],
  advisors: [],
};

function buildFiltersFromFilterBar(args: {
  state: FilterBarState;
  primarySectors: SectorRef[];
  secondarySectors: SectorRef[];
  userId?: number | null;
  page?: number;
  perPage?: number;
  /** All entities the current user follows — used to resolve the generic
   * "Followed Only" toggle into explicit entity id filters, since the
   * backend doesn't reliably scope `show_followed` on its own. */
  followedEntityIds?: FollowedEntityIds;
}): CorporateEventsSearchFilters {
  const {
    state,
    primarySectors,
    secondarySectors,
    userId = null,
    page = 1,
    perPage = 50,
    followedEntityIds = EMPTY_FOLLOWED_ENTITY_IDS,
  } = args;

  const filters: CorporateEventsSearchFilters = {
    Countries: [],
    Provinces: [],
    Cities: [],
    continentalRegions: [],
    subRegions: [],
    primary_sectors_ids: [],
    Secondary_sectors_ids: [],
    deal_types: [],
    Deal_Status: [],
    Funding_stage: [],
    Buyer_Investor_Types: [],
    Date_start: null,
    Date_end: null,
    search_query: state.searchText?.trim() || "",
    Page: page,
    Per_page: perPage,
    show_followed: false,
    user_id: userId,
    filter_advisor_ids: [],
    filter_company_ids: [],
    filter_investor_ids: [],
    filter_sector_ids: [],
    filter_individual_ids: [],
    EV_min: "0",
    EV_max: "0",
    Amount_min: "0",
    Amount_max: "0",
    Product_Types: [],
    target_company_id: 0,
    new_company_id: 0,
    individual_id: 0,
    investor_id: 0,
  };

  let hasPriorClause = false;

  for (const item of state.filters) {
    const v = item.value;
    if (v == null) continue;
    combineOp(item, hasPriorClause, state.filterLogic);
    hasPriorClause = true;

    if (item.id === "deal_type" && Array.isArray(v) && v.length > 0) {
      filters.deal_types = v as string[];
      continue;
    }
    if (item.id === "deal_status" && Array.isArray(v) && v.length > 0) {
      filters.Deal_Status = v as string[];
      continue;
    }
    if (item.id === "buyer_investor_type" && Array.isArray(v) && v.length > 0) {
      filters.Buyer_Investor_Types = v as BuyerInvestorType[];
      continue;
    }
    if (item.id === "funding_stage" && Array.isArray(v) && v.length > 0) {
      filters.Funding_stage = v as string[];
      continue;
    }
    if (item.id === "region" && Array.isArray(v) && v.length > 0) {
      filters.continentalRegions = v as string[];
      continue;
    }
    if (item.id === "sub_region" && Array.isArray(v) && v.length > 0) {
      filters.subRegions = v as string[];
      continue;
    }
    if (item.id === "country" && Array.isArray(v) && v.length > 0) {
      filters.Countries = v as string[];
      continue;
    }
    if (item.id === "state" && Array.isArray(v) && v.length > 0) {
      filters.Provinces = v as string[];
      continue;
    }
    if (item.id === "city" && Array.isArray(v) && v.length > 0) {
      filters.Cities = v as string[];
      continue;
    }
    if (item.id === "primary_sector" && Array.isArray(v) && v.length > 0) {
      filters.primary_sectors_ids = resolveSectorIds(v as string[], primarySectors);
      continue;
    }
    if (item.id === "secondary_sector" && Array.isArray(v) && v.length > 0) {
      filters.Secondary_sectors_ids = resolveSectorIds(
        v as string[],
        secondarySectors
      );
      continue;
    }
    if (item.id === "announcement_date" && hasDateRangeValue(v)) {
      filters.Date_start = v.from || null;
      filters.Date_end = v.to || null;
      continue;
    }
    if (item.id === "investment_amount" && hasRangeValue(v)) {
      filters.Amount_min = toSentinel(v.min);
      filters.Amount_max = toSentinel(v.max);
      continue;
    }
    if (item.id === "enterprise_value" && hasRangeValue(v)) {
      filters.EV_min = toSentinel(v.min);
      filters.EV_max = toSentinel(v.max);
      continue;
    }
    if (item.id === "followed" && v === true) {
      filters.show_followed = true;
      // Resolve "Followed Only" into explicit entity id filters (in addition
      // to the show_followed flag) so the filter reliably narrows results
      // even if the backend doesn't scope show_followed by itself.
      filters.filter_advisor_ids = Array.from(
        new Set([
          ...(filters.filter_advisor_ids ?? []),
          ...followedEntityIds.advisors,
        ])
      );
      filters.filter_company_ids = Array.from(
        new Set([
          ...(filters.filter_company_ids ?? []),
          ...followedEntityIds.companies,
        ])
      );
      filters.filter_investor_ids = Array.from(
        new Set([
          ...(filters.filter_investor_ids ?? []),
          ...followedEntityIds.investors,
        ])
      );
      filters.filter_sector_ids = Array.from(
        new Set([
          ...(filters.filter_sector_ids ?? []),
          ...followedEntityIds.sectors,
        ])
      );
      filters.filter_individual_ids = Array.from(
        new Set([
          ...(filters.filter_individual_ids ?? []),
          ...followedEntityIds.individuals,
        ])
      );
      continue;
    }
    if (item.id === "portfolio_entity" && Array.isArray(v) && v.length > 0) {
      const parsed = parsePortfolioEntityValues(v as string[]);
      filters.filter_advisor_ids = parsed.filter_advisor_ids;
      filters.filter_company_ids = parsed.filter_company_ids;
      filters.filter_investor_ids = parsed.filter_investor_ids;
      filters.filter_sector_ids = parsed.filter_sector_ids;
      filters.filter_individual_ids = parsed.filter_individual_ids;
      continue;
    }
    if (item.id === "product_type" && Array.isArray(v) && v.length > 0) {
      filters.Product_Types = v as string[];
    }
  }

  return filters;
}

function parsePositiveScopedId(value: string | null): number | undefined {
  if (value == null || value.trim() === "") return undefined;
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return undefined;
  return parsed;
}

export function parseScopedNewCompanyIdFromQuery(
  search: string | URLSearchParams
): number | undefined {
  const params =
    typeof search === "string"
      ? new URLSearchParams(search.startsWith("?") ? search.slice(1) : search)
      : search;
  return (
    parsePositiveScopedId(params.get("new_company_id")) ??
    parsePositiveScopedId(params.get("target_company_id"))
  );
}

/** Applies deep-link query params (e.g. ?new_company_id=7733) onto API filters. */
export function applyCorporateEventsUrlScope(
  filters: CorporateEventsSearchFilters,
  search: string
): CorporateEventsSearchFilters {
  const query = search.startsWith("?") ? search.slice(1) : search;
  if (!query) return filters;

  const params = new URLSearchParams(query);
  const newCompanyId = parseScopedNewCompanyIdFromQuery(params);
  const individualId = parsePositiveScopedId(params.get("individual_id"));
  const investorId = parsePositiveScopedId(params.get("investor_id"));
  const advisorIds = parseEntityIdListParam(params, "filter_advisor_ids");

  if (
    newCompanyId == null &&
    individualId == null &&
    investorId == null &&
    advisorIds.length === 0
  ) {
    return filters;
  }

  return {
    ...filters,
    ...(advisorIds.length > 0
      ? {
          filter_advisor_ids: Array.from(
            new Set([...(filters.filter_advisor_ids ?? []), ...advisorIds])
          ),
        }
      : {}),
    ...(newCompanyId != null ? { new_company_id: newCompanyId } : {}),
    ...(individualId != null ? { individual_id: individualId } : {}),
    ...(investorId != null ? { investor_id: investorId } : {}),
  };
}

export const createDefaultCorporateEventFilters =
  (): CorporateEventsSearchFilters => ({
    Countries: [],
    Provinces: [],
    Cities: [],
    primary_sectors_ids: [],
    Secondary_sectors_ids: [],
    deal_types: [],
    Deal_Status: [],
    Funding_stage: [],
    Date_start: null,
    Date_end: null,
    search_query: "",
    Page: 1,
    Per_page: 50,
    show_followed: false,
    filter_advisor_ids: [],
    filter_company_ids: [],
    filter_investor_ids: [],
    filter_sector_ids: [],
    filter_individual_ids: [],
    EV_min: "0",
    EV_max: "0",
    Amount_min: "0",
    Amount_max: "0",
    Product_Types: [],
    target_company_id: 0,
    new_company_id: 0,
    individual_id: 0,
    investor_id: 0,
  });

export function buildCorporateEventsSearchPayload(args: {
  state: FilterBarState;
  primarySectors: SectorRef[];
  secondarySectors: SectorRef[];
  userId?: number | null;
  scopedPrimarySectorIds?: number[];
  scopedSecondarySectorIds?: number[];
  /** Pins the list to events advised by these advisors (advisor profile tab). */
  scopedAdvisorIds?: number[];
  page?: number;
  perPage?: number;
  dealTabTypes?: readonly string[];
  followedEntityIds?: FollowedEntityIds;
}): CorporateEventsSearchFilters {
  const filters = buildFiltersFromFilterBar(args);
  if (args.scopedAdvisorIds && args.scopedAdvisorIds.length > 0) {
    filters.filter_advisor_ids = Array.from(new Set(args.scopedAdvisorIds));
  }
  if (args.scopedPrimarySectorIds && args.scopedPrimarySectorIds.length > 0) {
    filters.primary_sectors_ids = Array.from(
      new Set([...args.scopedPrimarySectorIds, ...filters.primary_sectors_ids])
    );
  }
  if (args.scopedSecondarySectorIds && args.scopedSecondarySectorIds.length > 0) {
    filters.Secondary_sectors_ids = Array.from(
      new Set([
        ...args.scopedSecondarySectorIds,
        ...filters.Secondary_sectors_ids,
      ])
    );
  }
  if (args.dealTabTypes && args.dealTabTypes.length > 0) {
    return {
      ...filters,
      deal_types: [...args.dealTabTypes],
    };
  }
  return filters;
}

export function buildCorporateEventsCountsSearchPayload(args: {
  state: FilterBarState;
  primarySectors: SectorRef[];
  secondarySectors: SectorRef[];
  userId?: number | null;
  scopedPrimarySectorIds?: number[];
  scopedSecondarySectorIds?: number[];
  /** Pins the list to events advised by these advisors (advisor profile tab). */
  scopedAdvisorIds?: number[];
  page?: number;
  perPage?: number;
  followedEntityIds?: FollowedEntityIds;
}): CorporateEventsSearchFilters {
  const filters = buildFiltersFromFilterBar(args);
  if (args.scopedAdvisorIds && args.scopedAdvisorIds.length > 0) {
    filters.filter_advisor_ids = Array.from(new Set(args.scopedAdvisorIds));
  }
  if (args.scopedPrimarySectorIds && args.scopedPrimarySectorIds.length > 0) {
    filters.primary_sectors_ids = Array.from(
      new Set([...args.scopedPrimarySectorIds, ...filters.primary_sectors_ids])
    );
  }
  if (args.scopedSecondarySectorIds && args.scopedSecondarySectorIds.length > 0) {
    filters.Secondary_sectors_ids = Array.from(
      new Set([
        ...args.scopedSecondarySectorIds,
        ...filters.Secondary_sectors_ids,
      ])
    );
  }
  return {
    ...filters,
    deal_types: [],
  };
}

function appendSharedCorporateEventFilterParams(
  params: URLSearchParams,
  filters: CorporateEventsSearchFilters
): void {
  const hasSpecificEntityFilters =
    (filters.filter_advisor_ids?.length ?? 0) > 0 ||
    (filters.filter_company_ids?.length ?? 0) > 0 ||
    (filters.filter_investor_ids?.length ?? 0) > 0 ||
    (filters.filter_sector_ids?.length ?? 0) > 0 ||
    (filters.filter_individual_ids?.length ?? 0) > 0;

  if (filters.show_followed || hasSpecificEntityFilters) {
    params.append("show_followed", "true");
    if (filters.user_id != null && Number.isFinite(filters.user_id)) {
      params.append("user_id", String(filters.user_id));
    }
    (filters.filter_advisor_ids ?? []).forEach((id) =>
      params.append("filter_advisor_ids[]", String(id))
    );
    (filters.filter_company_ids ?? []).forEach((id) =>
      params.append("filter_company_ids[]", String(id))
    );
    (filters.filter_investor_ids ?? []).forEach((id) =>
      params.append("filter_investor_ids[]", String(id))
    );
    (filters.filter_sector_ids ?? []).forEach((id) =>
      params.append("filter_sector_ids[]", String(id))
    );
    (filters.filter_individual_ids ?? []).forEach((id) =>
      params.append("filter_individual_ids[]", String(id))
    );
  } else {
    params.append("show_followed", "false");
    params.append("user_id", "0");
  }

  params.append("new_company_id", String(filters.new_company_id ?? 0));
  params.append("target_company_id", String(filters.target_company_id ?? 0));
  params.append("individual_id", String(filters.individual_id ?? 0));
  params.append("investor_id", String(filters.investor_id ?? 0));

  if (filters.search_query) {
    params.append("search_query", filters.search_query);
  }

  if (filters.Countries.length > 0) {
    params.append("Countries", filters.Countries.join(","));
  }
  if (filters.Provinces.length > 0) {
    params.append("Provinces", filters.Provinces.join(","));
  }
  if (filters.Cities.length > 0) {
    params.append("Cities", filters.Cities.join(","));
  }
  if (filters.continentalRegions && filters.continentalRegions.length > 0) {
    params.append("Continental_Region", filters.continentalRegions.join(","));
  } else {
    params.append("Continental_Region", "");
  }
  if (filters.subRegions && filters.subRegions.length > 0) {
    params.append("geographical_sub_region", filters.subRegions.join(","));
  } else {
    params.append("geographical_sub_region", "");
  }

  filters.primary_sectors_ids.forEach((id) =>
    params.append("primary_sectors_ids[]", String(id))
  );
  filters.Secondary_sectors_ids.forEach((id) =>
    params.append("Secondary_sectors_ids[]", String(id))
  );

  if (filters.Deal_Status.length > 0) {
    params.append("Deal_Status", filters.Deal_Status.join(","));
  }
  if (filters.Funding_stage && filters.Funding_stage.length > 0) {
    filters.Funding_stage.forEach((stage) =>
      params.append("Funding_stage[]", stage)
    );
  }
  if (filters.Buyer_Investor_Types && filters.Buyer_Investor_Types.length > 0) {
    filters.Buyer_Investor_Types.forEach((type) =>
      params.append("Buyer_Investor_Types[]", type)
    );
  }
  if (filters.Product_Types && filters.Product_Types.length > 0) {
    filters.Product_Types.forEach((productType) =>
      params.append("Product_Types[]", productType)
    );
  }
  if (filters.Date_start) {
    params.append("Date_start", filters.Date_start);
  }
  if (filters.Date_end) {
    params.append("Date_end", filters.Date_end);
  }

  params.append("EV_min", filters.EV_min ?? "0");
  params.append("EV_max", filters.EV_max ?? "0");
  params.append("Amount_min", filters.Amount_min ?? "0");
  params.append("Amount_max", filters.Amount_max ?? "0");

  appendPreferredCurrencyIdToSearchParams(
    params,
    filters.preferred_currency_id
  );
}

function appendCorporateEventDealTypeParams(
  params: URLSearchParams,
  filters: CorporateEventsSearchFilters
): void {
  if (filters.deal_types.length > 0) {
    filters.deal_types.forEach((dealType) =>
      params.append("deal_types[]", dealType)
    );
  }
}

export function corporateEventsCountsFiltersToSearchParams(
  filters: CorporateEventsSearchFilters
): URLSearchParams {
  const params = new URLSearchParams();
  appendSharedCorporateEventFilterParams(params, {
    ...filters,
    deal_types: [],
  });
  return params;
}

export function corporateEventsFiltersToSearchParams(
  filters: CorporateEventsSearchFilters
): URLSearchParams {
  const params = new URLSearchParams();
  const page = Math.max(1, filters.Page || 1);
  const perPage = filters.Per_page > 0 ? filters.Per_page : 50;

  params.append("Page", String(page));
  params.append("Per_page", String(perPage));

  appendSharedCorporateEventFilterParams(params, filters);
  appendCorporateEventDealTypeParams(params, filters);

  return params;
}

function parsePositiveIntParam(raw: string | null): number {
  const parsed = Number.parseInt(raw ?? "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function parseEntityIdListParam(
  params: URLSearchParams,
  key: string
): number[] {
  const values = [...params.getAll(`${key}[]`), ...params.getAll(key)];
  if (values.length === 0) return [];

  return Array.from(
    new Set(
      values
        .flatMap((value) => value.split(","))
        .map((value) => Number.parseInt(value.trim(), 10))
        .filter((id) => Number.isFinite(id) && id > 0)
    )
  );
}

/** Parse profile-page deep-link filters from the corporate events URL. */
export function parseCorporateEventsUrlFilters(
  search?: string
): Partial<CorporateEventsSearchFilters> {
  if (typeof window === "undefined" && search == null) return {};

  const params = new URLSearchParams(
    search ?? (typeof window !== "undefined" ? window.location.search : "")
  );

  const targetCompanyId = parsePositiveIntParam(
    params.get("target_company_id")
  );
  const newCompanyId = parsePositiveIntParam(params.get("new_company_id"));
  const individualId = parsePositiveIntParam(params.get("individual_id"));
  const investorId = parsePositiveIntParam(params.get("investor_id"));

  let filterCompanyIds = parseEntityIdListParam(params, "filter_company_ids");
  if (filterCompanyIds.length === 0 && newCompanyId > 0) {
    filterCompanyIds = [newCompanyId];
  } else if (filterCompanyIds.length === 0 && targetCompanyId > 0) {
    filterCompanyIds = [targetCompanyId];
  }

  return {
    search_query: params.get("search")?.trim() || "",
    target_company_id: targetCompanyId,
    new_company_id: newCompanyId,
    individual_id: individualId,
    investor_id: investorId,
    filter_advisor_ids: parseEntityIdListParam(params, "filter_advisor_ids"),
    filter_company_ids: filterCompanyIds,
  };
}

export function mergeCorporateEventsUrlFilters(
  filters: CorporateEventsSearchFilters,
  urlFilters: Partial<CorporateEventsSearchFilters>
): CorporateEventsSearchFilters {
  return {
    ...filters,
    target_company_id: urlFilters.target_company_id ?? 0,
    new_company_id: urlFilters.new_company_id ?? 0,
    individual_id: urlFilters.individual_id ?? 0,
    investor_id: urlFilters.investor_id ?? 0,
    filter_advisor_ids:
      urlFilters.filter_advisor_ids ?? filters.filter_advisor_ids ?? [],
    filter_company_ids:
      urlFilters.filter_company_ids ?? filters.filter_company_ids ?? [],
  };
}
