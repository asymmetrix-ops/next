"use client";

import React, {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from "react";
import { locationsService } from "@/lib/locationsService";
import {
  fetchUserPortfolioData,
  portfolioDataToUserPortfolioRecord,
} from "@/lib/portfolioData";
import {
  buildCorporateEventsCountsSearchPayload,
  buildCorporateEventsSearchPayload,
  type CorporateEventsSearchFilters,
  type FollowedEntityIds,
} from "@/lib/corporateEventsFilterPayload";
import {
  CompaniesFilterBar,
  FilterBarState,
} from "@/components/companies/CompaniesFilterBar";
import {
  FILTER_CATEGORIES,
  buildCorporateEventsFilterDefs,
  EMPTY_CORPORATE_EVENTS_SUMMARY_STATS,
  CORPORATE_EVENT_DEAL_TAB_CONFIG,
  CORPORATE_EVENT_DEAL_TAB_ORDER,
  type CorporateEventDealTab,
  type CorporateEventsSummaryStats,
  type Country,
  type Province,
  type PrimarySector,
  type SecondarySector,
} from "@/components/corporate-events/corporateEventsFilterConfig";
import { CANONICAL_CORPORATE_EVENT_COLUMN_KEYS } from "@/components/corporate-events/corporateEventsColumnCategories";
import { SearchColumnsButton } from "@/components/search/SearchColumnsButton";
import { SearchExportMenu } from "@/components/search/SearchExportMenu";
import type { ListExportMode } from "@/lib/listExport/types";
import RequestDataResearchButton from "@/components/RequestDataResearchButton";
import {
  SEARCH_HEADER_ACTION_BUTTON_STYLE,
} from "@/components/search/searchHeaderActions";
import {
  SEARCH_DASHBOARD_ACTIONS,
  SEARCH_DASHBOARD_EYEBROW,
  SEARCH_DASHBOARD_HEADER_ROW,
  SEARCH_DASHBOARD_MATCH_COUNT,
  SEARCH_DASHBOARD_TITLE,
  SearchListTabs,
} from "@/components/search/searchDashboardLayout";

export type CorporateEventsDashboardProps = {
  onSearch?: (
    listFilters: CorporateEventsSearchFilters,
    countsFilters: CorporateEventsSearchFilters,
    portfolioOnly?: boolean,
    refreshCounts?: boolean
  ) => void;
  onFilterColumnsChange?: (payload: {
    filterIds: string[];
    dealTabActive: boolean;
  }) => void;
  initialSearch?: string;
  /** Deep-link filters (`f.*` URL params). The dashboard fires the first search once lookups load. */
  initialFilterBarState?: FilterBarState;
  summaryStats?: CorporateEventsSummaryStats;
  userId?: number | null;
  onColumnsClick?: () => void;
  onExport?: (mode: ListExportMode) => void | Promise<void>;
  exporting?: boolean;
  columnsActive?: boolean;
  columnsCount?: number;
  hidePageHeader?: boolean;
  embedded?: boolean;
  hideFilterBar?: boolean;
  hideExport?: boolean;
  hideColumns?: boolean;
  excludeFilterIds?: string[];
  scopedPrimarySectorIds?: number[];
  scopedSecondarySectorIds?: number[];
  scopedAdvisorIds?: number[];
  matchCountOverride?: number;
};

const NO_PROVINCES: Province[] = [];

export const CorporateEventsDashboard = ({
  onSearch,
  onFilterColumnsChange,
  initialSearch,
  initialFilterBarState,
  summaryStats = EMPTY_CORPORATE_EVENTS_SUMMARY_STATS,
  userId = null,
  onColumnsClick,
  onExport,
  exporting = false,
  columnsActive = false,
  columnsCount = 0,
  hidePageHeader = false,
  embedded = false,
  hideFilterBar = false,
  hideExport = false,
  hideColumns = false,
  excludeFilterIds = [],
  scopedPrimarySectorIds = [],
  scopedSecondarySectorIds = [],
  scopedAdvisorIds,
  matchCountOverride,
}: CorporateEventsDashboardProps) => {
  const [filterBarState, setFilterBarState] = useState<FilterBarState>({
    filters: initialFilterBarState?.filters ?? [],
    viewId: null,
    searchText: initialSearch || initialFilterBarState?.searchText || "",
    filterLogic: initialFilterBarState?.filterLogic ?? "and",
  });

  const [countries, setCountries] = useState<Country[]>([]);
  const [continentalRegions, setContinentalRegions] = useState<string[]>([]);
  const [subRegions, setSubRegions] = useState<string[]>([]);
  // State options load lazily (paged + searchable) inside the filter editor.
  const provinces = NO_PROVINCES;
  const [primarySectors, setPrimarySectors] = useState<PrimarySector[]>([]);
  const [secondarySectors, setSecondarySectors] = useState<SecondarySector[]>(
    []
  );
  const [fundingStages, setFundingStages] = useState<string[]>([]);
  const [portfolioEntityOptions, setPortfolioEntityOptions] = useState<string[]>(
    []
  );
  const [followedEntityIds, setFollowedEntityIds] =
    useState<FollowedEntityIds>({
      companies: [],
      sectors: [],
      individuals: [],
      investors: [],
      advisors: [],
    });
  const [activeDealTab, setActiveDealTab] = useState<CorporateEventDealTab>("all");


  const selectedPrimaryNames = useMemo(() => {
    const item = filterBarState.filters.find((f) => f.id === "primary_sector");
    return Array.isArray(item?.value) ? (item.value as string[]) : [];
  }, [filterBarState.filters]);

  useEffect(() => {
    if (!initialSearch) return;
    setFilterBarState((state) =>
      state.searchText === initialSearch
        ? state
        : { ...state, searchText: initialSearch }
    );
  }, [initialSearch]);

  useEffect(() => {
    locationsService.getCountries().then(setCountries).catch(console.error);
    locationsService.getContinentalRegions().then(setContinentalRegions).catch(console.error);
    locationsService.getSubRegions().then(setSubRegions).catch(console.error);
    locationsService.getPrimarySectors().then(setPrimarySectors).catch(console.error);
    locationsService
      .getAllSecondarySectorsWithPrimary()
      .then((sectors) =>
        setSecondarySectors(sectors.map((s) => ({ id: s.id, sector_name: s.sector_name })))
      )
      .catch(console.error);
    fetch(
      "https://xdil-abvj-o7rq.e2.xano.io/api:8KyIulob:develop/funding_stage_options"
    )
      .then((response) => (response.ok ? response.json() : []))
      .then((data) => {
        if (Array.isArray(data)) {
          setFundingStages(
            data
              .map((value) => (typeof value === "string" ? value : ""))
              .filter((value): value is string => Boolean(value))
          );
        }
      })
      .catch(console.error);
    fetchUserPortfolioData()
      .then((portfolioData) => {
        const typeLabel: Record<string, string> = {
          advisor: "Advisor",
          company: "Company",
          individual: "Individual",
          investor: "Investor",
          sector: "Sector",
        };
        setPortfolioEntityOptions(
          portfolioData.items.map(
            (item) =>
              `${item.name} (${typeLabel[item.entity] ?? item.entity})|${item.entity}-${item.id}`
          )
        );
        setFollowedEntityIds(portfolioDataToUserPortfolioRecord(portfolioData));
      })
      .catch(console.error);
  }, []);

  useEffect(() => {
    if (selectedPrimaryNames.length === 0) return;
    const ids = selectedPrimaryNames
      .map((name) => primarySectors.find((sector) => sector.sector_name === name)?.id)
      .filter((id): id is number => id != null);
    if (ids.length > 0) {
      locationsService.getSecondarySectors(ids).then(setSecondarySectors).catch(console.error);
    }
  }, [selectedPrimaryNames, primarySectors]);

  const filterDefs = useMemo(
    () =>
      buildCorporateEventsFilterDefs({
        continentalRegions,
        subRegions,
        countries,
        provinces,
        cities: [],
        primarySectors,
        secondarySectors,
        fundingStages,
        portfolioEntityOptions,
      }).filter(
        (def) => def.id !== "state" && !excludeFilterIds.includes(def.id)
      ),
    [
      continentalRegions,
      subRegions,
      countries,
      provinces,
      primarySectors,
      secondarySectors,
      fundingStages,
      portfolioEntityOptions,
      excludeFilterIds,
    ]
  );

  const onFilterColumnsChangeRef = useRef(onFilterColumnsChange);
  onFilterColumnsChangeRef.current = onFilterColumnsChange;

  useEffect(() => {
    onFilterColumnsChangeRef.current?.({
      filterIds: filterBarState.filters.map((filter) => filter.id),
      dealTabActive: activeDealTab !== "all",
    });
  }, [filterBarState.filters, activeDealTab]);

  const buildSearchFilters = useCallback((): CorporateEventsSearchFilters => {
    const tabConfig =
      activeDealTab !== "all"
        ? CORPORATE_EVENT_DEAL_TAB_CONFIG[activeDealTab]
        : null;
    return buildCorporateEventsSearchPayload({
      state: filterBarState,
      primarySectors,
      secondarySectors,
      userId,
      scopedPrimarySectorIds,
      scopedSecondarySectorIds,
      scopedAdvisorIds,
      dealTabTypes: tabConfig?.dealTypes,
      followedEntityIds,
    });
  }, [
    filterBarState,
    primarySectors,
    secondarySectors,
    userId,
    scopedPrimarySectorIds,
    scopedSecondarySectorIds,
    scopedAdvisorIds,
    activeDealTab,
    followedEntityIds,
  ]);

  const buildCountsSearchFilters = useCallback(
    (): CorporateEventsSearchFilters =>
      buildCorporateEventsCountsSearchPayload({
        state: filterBarState,
        primarySectors,
        secondarySectors,
        userId,
        scopedPrimarySectorIds,
        scopedSecondarySectorIds,
        scopedAdvisorIds,
        followedEntityIds,
      }),
    [
      filterBarState,
      primarySectors,
      secondarySectors,
      userId,
      scopedPrimarySectorIds,
      scopedSecondarySectorIds,
      scopedAdvisorIds,
      followedEntityIds,
    ]
  );

  const isPortfolioFilterActive = filterBarState.filters.some(
    (filter) =>
      (filter.id === "followed" && filter.value === true) ||
      (filter.id === "portfolio_entity" &&
        Array.isArray(filter.value) &&
        filter.value.length > 0)
  );
  const isPortfolioFilterActiveRef = useRef(isPortfolioFilterActive);
  isPortfolioFilterActiveRef.current = isPortfolioFilterActive;

  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const skipInitialSearchRef = useRef(true);
  const buildSearchFiltersRef = useRef(buildSearchFilters);
  buildSearchFiltersRef.current = buildSearchFilters;
  const buildCountsSearchFiltersRef = useRef(buildCountsSearchFilters);
  buildCountsSearchFiltersRef.current = buildCountsSearchFilters;
  const onSearchRef = useRef(onSearch);
  onSearchRef.current = onSearch;

  const filterSearchKey = useMemo(
    () =>
      JSON.stringify({
        filters: filterBarState.filters,
        searchText: filterBarState.searchText,
      }),
    [filterBarState.filters, filterBarState.searchText]
  );

  useEffect(() => {
    if (skipInitialSearchRef.current) {
      skipInitialSearchRef.current = false;
      return;
    }
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    searchDebounceRef.current = setTimeout(() => {
      onSearchRef.current?.(
        buildSearchFiltersRef.current(),
        buildCountsSearchFiltersRef.current(),
        isPortfolioFilterActiveRef.current
      );
    }, 350);
    return () => {
      if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    };
  }, [filterSearchKey]);

  // Deep link bootstrap: the page skipped its default fetch. Fire the first search here once the
  // sector lookups (names -> ids) have loaded, or after a short timeout if a lookup fails.
  const initialLookupSearchDoneRef = useRef(!initialFilterBarState);
  const lookupsReady = primarySectors.length > 0 && secondarySectors.length > 0;
  useEffect(() => {
    if (initialLookupSearchDoneRef.current) return;
    const run = () => {
      if (initialLookupSearchDoneRef.current) return;
      initialLookupSearchDoneRef.current = true;
      onSearchRef.current?.(
        buildSearchFiltersRef.current(),
        buildCountsSearchFiltersRef.current(),
        isPortfolioFilterActiveRef.current
      );
    };
    const t = setTimeout(run, lookupsReady ? 0 : 5000);
    return () => clearTimeout(t);
  }, [lookupsReady]);

  const skipInitialDealTabRef = useRef(true);
  useEffect(() => {
    if (skipInitialDealTabRef.current) {
      skipInitialDealTabRef.current = false;
      return;
    }
    onSearchRef.current?.(
      buildSearchFiltersRef.current(),
      buildCountsSearchFiltersRef.current(),
      isPortfolioFilterActiveRef.current,
      false
    );
  }, [activeDealTab]);

  const dealTabs: {
    id: CorporateEventDealTab;
    label: string;
    count: number;
    dot: string;
  }[] = [
    { id: "all", label: "All", count: summaryStats.totalCount, dot: "#64748b" },
    ...CORPORATE_EVENT_DEAL_TAB_ORDER.map((id) => ({
      id,
      label: CORPORATE_EVENT_DEAL_TAB_CONFIG[id].label,
      count: summaryStats[CORPORATE_EVENT_DEAL_TAB_CONFIG[id].countKey],
      dot: CORPORATE_EVENT_DEAL_TAB_CONFIG[id].dot,
    })),
  ];

  const matchCount =
    matchCountOverride ??
    (activeDealTab === "all"
      ? summaryStats.totalCount
      : dealTabs.find((tab) => tab.id === activeDealTab)?.count ??
        summaryStats.totalCount);

  const horizontalPad = embedded ? "0" : "28px";
  const topPad = embedded ? "16px" : "20px";
  const showHeaderActions =
    Boolean(onColumnsClick && !hideColumns) ||
    Boolean(onExport && !hideExport) ||
    !embedded;
  const showHeaderRow = !hidePageHeader || showHeaderActions;

  return (
    <div
      style={{
        background: embedded ? "var(--t-panel)" : "rgb(var(--palette-slate-50))",
        borderBottom: embedded ? "none" : "1px solid rgb(var(--palette-slate-200))",
      }}
    >
      <div style={{ width: "100%", padding: `${topPad} ${horizontalPad} 0` }}>
        {showHeaderRow && (
        <div
          style={{
            ...SEARCH_DASHBOARD_HEADER_ROW,
            marginBottom: embedded ? 12 : 16,
            width: embedded ? "100%" : undefined,
          }}
        >
          {!hidePageHeader && (
          <div>
            <div style={SEARCH_DASHBOARD_EYEBROW}>Corporate Events</div>
            <h1 style={SEARCH_DASHBOARD_TITLE}>
              Corporate event search
              <span style={SEARCH_DASHBOARD_MATCH_COUNT}>
                {matchCount.toLocaleString()} matches
              </span>
            </h1>
          </div>
          )}

          {showHeaderActions && (
          <div
            style={{
              ...SEARCH_DASHBOARD_ACTIONS,
              marginLeft: hidePageHeader ? "auto" : undefined,
              width: hidePageHeader && embedded ? "100%" : undefined,
              justifyContent: hidePageHeader && embedded ? "flex-end" : undefined,
            }}
          >
            {!hideColumns && onColumnsClick && (
            <SearchColumnsButton
              active={columnsActive}
              count={columnsCount}
              total={CANONICAL_CORPORATE_EVENT_COLUMN_KEYS.length}
              onClick={onColumnsClick}
            />
            )}
            {!embedded && (
            <RequestDataResearchButton
              label="Request Corporate Event Profile"
              context="corporate-event"
              sourcePage="Corporate Events Search"
              className="inline-flex items-center justify-center"
              style={SEARCH_HEADER_ACTION_BUTTON_STYLE}
            />
            )}
            {!hideExport && onExport && (
            <SearchExportMenu
              onExport={(mode) => onExport?.(mode)}
              exporting={exporting}
            />
            )}
          </div>
          )}
        </div>
        )}

        <div style={{ marginBottom: embedded ? 4 : 2 }}>
          <SearchListTabs
            tabs={dealTabs}
            activeTabId={activeDealTab}
            onTabClick={(tabId) => setActiveDealTab(tabId as CorporateEventDealTab)}
          />
        </div>
      </div>

      {!hideFilterBar && (
      <div
        style={{
          background: "var(--t-panel)",
          borderTop: "1px solid rgb(var(--palette-slate-200))",
          borderBottom: "1px solid rgb(var(--palette-slate-200))",
        }}
      >
        <div style={{ width: "100%", padding: `8px ${horizontalPad} 8px` }}>
          <CompaniesFilterBar
            filterDefs={filterDefs}
            filterCategories={FILTER_CATEGORIES}
            state={filterBarState}
            onStateChange={setFilterBarState}
            totalCount={matchCount}
            entityLabel="corporate events"
            portfolioOnlyChipLabel="Followed only"
            portfolioBooleanDescription="Show events tagged to followed companies, advisors, individuals, investors, or sectors."
          />
        </div>
      </div>
      )}
    </div>
  );
};
