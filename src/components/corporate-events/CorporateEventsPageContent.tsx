"use client";

import React, {
  useState,
  useEffect,
  useCallback,
  useRef,
} from "react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { useAuth } from "@/components/providers/AuthProvider";
import { CorporateEventsDashboard } from "@/components/corporate-events/CorporateEventsDashboard";
import {
  CorporateEventsSearchSection,
  type Filters,
} from "@/components/corporate-events/CorporateEventsSearchSection";
import {
  createDefaultCorporateEventFilters,
  mergeCorporateEventsUrlFilters,
  parseCorporateEventsUrlFilters,
} from "@/lib/corporateEventsFilterPayload";
import { DEFAULT_VISIBLE_CORPORATE_EVENT_COLUMN_KEYS } from "@/components/corporate-events/corporateEventsColumnCategories";
import { getColumnKeysForActiveFilters } from "@/components/corporate-events/corporateEventsColumnFilterMap";
import {
  EMPTY_CORPORATE_EVENTS_SUMMARY_STATS,
  type CorporateEventsSummaryStats,
} from "@/components/corporate-events/corporateEventsFilterConfig";
import {
  fetchCorporateEventsServer,
  fetchCorporateEventsCountsServer,
} from "@/app/corporate-events/actions";
import type { CorporateEventListItem } from "@/app/corporate-events/actions";
import type { CorporateEventsSearchFilters } from "@/lib/corporateEventsFilterPayload";
import { usePlatformCurrency } from "@/components/providers/PlatformCurrencyProvider";
import { CorporateEventsSavedFilters } from "@/components/corporate-events/CorporateEventsSavedFilters";
import type { ListExportRequest } from "@/lib/listExport/types";

const useCorporateEventsAPI = (
  userId: number | null,
  preferredCurrencyId: number,
  investorId?: number,
  advisorId?: number
) => {
  const [events, setEvents] = useState<CorporateEventListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const lastRequestIdRef = useRef(0);
  const lastCountsRequestIdRef = useRef(0);
  const countsTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const currentFiltersRef = useRef<Filters | undefined>(undefined);
  const currentCountsFiltersRef = useRef<Filters | undefined>(undefined);
  const urlFiltersRef = useRef<Partial<CorporateEventsSearchFilters>>(
    parseCorporateEventsUrlFilters()
  );
  const [urlFiltersReady, setUrlFiltersReady] = useState(false);
  const [currentFilters, setCurrentFilters] = useState<Filters | undefined>(
    undefined
  );
  const [pagination, setPagination] = useState({
    itemsReceived: 0,
    curPage: 1,
    nextPage: null as number | null,
    prevPage: null as number | null,
    offset: 0,
    perPage: 50,
    pageTotal: 0,
    itemsTotal: 0,
  });
  const [summaryStats, setSummaryStats] =
    useState<CorporateEventsSummaryStats>(EMPTY_CORPORATE_EVENTS_SUMMARY_STATS);

  const mergeUrlFilters = useCallback(
    (filters: Filters): Filters => {
      let merged = mergeCorporateEventsUrlFilters(
        filters,
        urlFiltersRef.current
      );
      // Neither `investor_id` nor an `advisor_id` singular param is accepted
      // by get_all_corporate_events — the API only filters entity
      // involvement via the `filter_*_ids[]` array params (the same ones
      // the "portfolio entity"/"followed" filters use).
      if (investorId) {
        merged = {
          ...merged,
          filter_investor_ids: Array.from(
            new Set([...(merged.filter_investor_ids ?? []), investorId])
          ),
        };
      }
      if (advisorId) {
        merged = {
          ...merged,
          filter_advisor_ids: Array.from(
            new Set([...(merged.filter_advisor_ids ?? []), advisorId])
          ),
        };
      }
      return merged;
    },
    [investorId, advisorId]
  );

  useEffect(() => {
    urlFiltersRef.current = parseCorporateEventsUrlFilters();
    setUrlFiltersReady(true);
  }, []);

  const scheduleCountsFetch = useCallback(
    (countsFilters: Filters) => {
      if (countsTimeoutRef.current) clearTimeout(countsTimeoutRef.current);
      countsTimeoutRef.current = setTimeout(() => {
        const countsRequestId = ++lastCountsRequestIdRef.current;
        void fetchCorporateEventsCountsServer(
          mergeUrlFilters({
            ...countsFilters,
            user_id: userId,
            preferred_currency_id: preferredCurrencyId,
          })
        )
          .then((countsData) => {
            if (
              countsRequestId !== lastCountsRequestIdRef.current ||
              !countsData
            ) {
              return;
            }
            setSummaryStats((current) => ({
              ...countsData,
              totalCount:
                countsData.totalCount > 0
                  ? countsData.totalCount
                  : current.totalCount,
            }));
          })
          .catch((countsError) => {
            console.error("Error fetching corporate event counts:", countsError);
          });
      }, 400);
    },
    [userId, mergeUrlFilters, preferredCurrencyId]
  );

  const fetchCorporateEvents = useCallback(
    async (
      page: number = 1,
      filters?: Filters,
      countsFilters?: Filters,
      refreshCounts: boolean = true
    ) => {
      const requestId = ++lastRequestIdRef.current;
      setLoading(true);
      setError(null);

      if (filters !== undefined) {
        const mergedListFilters = mergeUrlFilters(filters);
        currentFiltersRef.current = mergedListFilters;
        setCurrentFilters(mergedListFilters);
      }
      if (countsFilters !== undefined) {
        currentCountsFiltersRef.current = mergeUrlFilters(countsFilters);
      }

      const filtersToUse =
        filters !== undefined
          ? filters
          : currentFiltersRef.current ?? createDefaultCorporateEventFilters();
      const countsFiltersToUse =
        countsFilters ?? currentCountsFiltersRef.current ?? filtersToUse;
      const resolvedFilters: Filters = mergeUrlFilters({
        ...filtersToUse,
        user_id: userId,
        Page: page,
        preferred_currency_id: preferredCurrencyId,
      });

      try {
        if (page === 1 && refreshCounts) {
          scheduleCountsFetch({
            ...mergeUrlFilters(countsFiltersToUse),
            user_id: userId,
            preferred_currency_id: preferredCurrencyId,
          });
        }

        const data = await fetchCorporateEventsServer(page, resolvedFilters);

        if (!data) {
          throw new Error(
            "Failed to fetch corporate events - authentication required"
          );
        }

        if (requestId === lastRequestIdRef.current) {
          setEvents(data.items);
          setPagination({
            itemsReceived: data.itemsReceived,
            curPage: data.curPage,
            nextPage: data.nextPage,
            prevPage: data.prevPage,
            offset: data.offset,
            perPage: data.perPage,
            pageTotal: data.pageTotal,
            itemsTotal: data.itemTotal,
          });
          if (
            page === 1 &&
            filtersToUse.deal_types.length === 0 &&
            data.itemTotal > 0
          ) {
            setSummaryStats((current) => ({
              ...current,
              totalCount:
                current.totalCount > 0 ? current.totalCount : data.itemTotal,
            }));
          }
        }
      } catch (err) {
        if (requestId === lastRequestIdRef.current) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to fetch corporate events"
          );
        }
        console.error("Error fetching corporate events:", err);
      } finally {
        if (requestId === lastRequestIdRef.current) {
          setLoading(false);
        }
      }
    },
    [userId, scheduleCountsFetch, mergeUrlFilters, preferredCurrencyId]
  );

  useEffect(() => {
    if (!urlFiltersReady) return;
    const defaults = mergeUrlFilters({
      ...createDefaultCorporateEventFilters(),
      search_query: urlFiltersRef.current.search_query?.trim() || "",
      preferred_currency_id: preferredCurrencyId,
    });
    fetchCorporateEvents(1, defaults, defaults);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, urlFiltersReady, preferredCurrencyId, investorId, advisorId]);

  return {
    events,
    loading,
    error,
    pagination,
    summaryStats,
    fetchCorporateEvents,
    currentFilters,
  };
};

export type CorporateEventsPageContentProps = {
  /** Scope results to corporate events where this investor was a counterparty. */
  investorId?: number;
  /** Scope results to corporate events this advisor advised on. */
  advisorId?: number;
  /** Render without the standalone page's Header/Footer (for embedding in a tab/card). */
  embedded?: boolean;
};

export function CorporateEventsPageContent({
  investorId,
  advisorId,
  embedded = false,
}: CorporateEventsPageContentProps = {}) {
  const { user } = useAuth();
  const { currencyId: preferredCurrencyId } = usePlatformCurrency();
  const userId =
    user?.id != null && Number.isFinite(Number.parseInt(String(user.id), 10))
      ? Number.parseInt(String(user.id), 10)
      : null;

  const {
    events,
    loading,
    error,
    pagination,
    summaryStats,
    fetchCorporateEvents,
    currentFilters,
  } = useCorporateEventsAPI(userId, preferredCurrencyId, investorId, advisorId);

  const [isPortfolioOnlyFilter, setIsPortfolioOnlyFilter] = useState(false);
  const [filterPinnedColumnKeys, setFilterPinnedColumnKeys] = useState<string[]>(
    []
  );
  const [showColumnsModal, setShowColumnsModal] = useState(false);
  const [columnsCount, setColumnsCount] = useState(
    DEFAULT_VISIBLE_CORPORATE_EVENT_COLUMN_KEYS.length
  );
  const [initialSearch, setInitialSearch] = useState<string | undefined>(
    undefined
  );
  const exportCSVRef = useRef<
    ((request: ListExportRequest) => Promise<void>) | null
  >(null);

  useEffect(() => {
    const urlFilters = parseCorporateEventsUrlFilters();
    setInitialSearch(urlFilters.search_query || undefined);
  }, []);

  const handleSearch = useCallback(
    (
      listFilters: Filters,
      countsFilters: Filters,
      portfolioOnly?: boolean,
      refreshCounts: boolean = true
    ) => {
      setIsPortfolioOnlyFilter(Boolean(portfolioOnly));
      void fetchCorporateEvents(1, listFilters, countsFilters, refreshCounts);
    },
    [fetchCorporateEvents]
  );

  const handleFilterColumnsChange = useCallback(
    ({ filterIds }: { filterIds: string[] }) => {
      setFilterPinnedColumnKeys(getColumnKeysForActiveFilters(filterIds));
    },
    []
  );

  return (
    <div className={embedded ? undefined : "min-h-screen"}>
      {!embedded && <Header />}
      <CorporateEventsDashboard
        onSearch={handleSearch}
        onFilterColumnsChange={handleFilterColumnsChange}
        initialSearch={initialSearch}
        summaryStats={summaryStats}
        userId={userId}
        onColumnsClick={() => setShowColumnsModal((value) => !value)}
        onExport={(mode) =>
          exportCSVRef.current?.({ mode, scope: "full_list" })
        }
        columnsActive={showColumnsModal}
        columnsCount={columnsCount}
      />
      <CorporateEventsSavedFilters
        scope={`corporate-events${
          investorId ? `:investor-${investorId}` : advisorId ? `:advisor-${advisorId}` : ":admin"
        }`}
        filters={currentFilters}
        baseline={createDefaultCorporateEventFilters()}
        total={pagination.itemsTotal}
        onApply={(f) => {
          const next = { ...createDefaultCorporateEventFilters(), ...f } as Filters;
          void fetchCorporateEvents(1, next, next);
        }}
      />
      <CorporateEventsSearchSection
        events={events}
        loading={loading}
        error={error}
        pagination={pagination}
        fetchCorporateEvents={fetchCorporateEvents}
        currentFilters={currentFilters}
        filterPinnedColumnKeys={filterPinnedColumnKeys}
        externalShowColumnsModal={showColumnsModal}
        externalSetShowColumnsModal={setShowColumnsModal}
        onColumnsCountChange={setColumnsCount}
        onRegisterExportCSV={(fn) => {
          exportCSVRef.current = fn;
        }}
        isPortfolioOnlyFilter={isPortfolioOnlyFilter}
      />
      {!embedded && <Footer />}
    </div>
  );
}
