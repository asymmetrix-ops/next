"use client";

import { CorporateEventsSavedFilters } from "@/components/corporate-events/CorporateEventsSavedFilters";
import { trackListQuery } from "@/lib/listTracking";
import React, {
  useState,
  useEffect,
  useCallback,
  useRef,
  Suspense,
} from "react";
import { useSearchParams } from "next/navigation";
import AppShell from "@/components/layout/AppShell";
import Footer from "@/components/Footer";
import { useAuth } from "@/components/providers/AuthProvider";
import { usePlatformCurrency } from "@/components/providers/PlatformCurrencyProvider";
import { CorporateEventsDashboard } from "@/components/corporate-events/CorporateEventsDashboard";
import {
  CorporateEventsSearchSection,
  type Filters,
} from "@/components/corporate-events/CorporateEventsSearchSection";
import {
  applyCorporateEventsUrlScope,
  createDefaultCorporateEventFilters,
  parseScopedNewCompanyIdFromQuery,
} from "@/lib/corporateEventsFilterPayload";
import {
  parseCorporateEventsUrlBootstrap,
  type CorporateEventsUrlBootstrap,
} from "@/lib/corporateEventsSearchUrl";
import { DEFAULT_VISIBLE_CORPORATE_EVENT_COLUMN_KEYS } from "@/components/corporate-events/corporateEventsColumnCategories";
import { getColumnKeysForActiveFilters } from "@/components/corporate-events/corporateEventsColumnFilterMap";
import {
  EMPTY_CORPORATE_EVENTS_SUMMARY_STATS,
  type CorporateEventsSummaryStats,
} from "@/components/corporate-events/corporateEventsFilterConfig";
import { fetchCorporateEventsServer, fetchCorporateEventsCountsServer } from "./actions";
import type { CorporateEventListItem } from "./actions";
import type { ListExportRequest } from "@/lib/listExport/types";

const useCorporateEventsAPI = (
  userId: number | null,
  scopedNewCompanyId: number | null,
  skipDefaultInitialFetch: boolean = false
) => {
  const [events, setEvents] = useState<CorporateEventListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const lastRequestIdRef = useRef(0);
  const lastCountsRequestIdRef = useRef(0);
  const countsTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const currentFiltersRef = useRef<Filters | undefined>(undefined);
  const currentCountsFiltersRef = useRef<Filters | undefined>(undefined);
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
    itemTotal: 0,
  });
  const [summaryStats, setSummaryStats] =
    useState<CorporateEventsSummaryStats>(EMPTY_CORPORATE_EVENTS_SUMMARY_STATS);

  const scopedNewCompanyIdRef = useRef(scopedNewCompanyId);
  scopedNewCompanyIdRef.current = scopedNewCompanyId;

  const withCompanyScope = useCallback((filters: Filters): Filters => {
    const scopedId = scopedNewCompanyIdRef.current;
    if (scopedId != null && scopedId > 0) {
      return { ...filters, new_company_id: scopedId };
    }
    if (typeof window === "undefined") return filters;
    return applyCorporateEventsUrlScope(filters, window.location.search);
  }, []);

  const scheduleCountsFetch = useCallback((countsFilters: Filters) => {
    if (countsTimeoutRef.current) clearTimeout(countsTimeoutRef.current);
    countsTimeoutRef.current = setTimeout(() => {
      const countsRequestId = ++lastCountsRequestIdRef.current;
      void fetchCorporateEventsCountsServer(
        withCompanyScope({
          ...countsFilters,
          user_id: userId,
          deal_types: [],
        })
      )
        .then((countsData) => {
          if (countsRequestId !== lastCountsRequestIdRef.current || !countsData) {
            return;
          }
          setSummaryStats((current) => ({
            ...countsData,
            totalCount: Math.max(countsData.totalCount, current.totalCount),
          }));
        })
        .catch((countsError) => {
          console.error("Error fetching corporate event counts:", countsError);
        });
    }, 400);
  }, [userId, withCompanyScope]);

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
        currentFiltersRef.current = filters;
        setCurrentFilters(filters);
      }
      if (countsFilters !== undefined) {
        currentCountsFiltersRef.current = countsFilters;
      }

      const filtersToUse = withCompanyScope(
        filters !== undefined
          ? filters
          : currentFiltersRef.current ?? createDefaultCorporateEventFilters()
      );
      const countsFiltersToUse = withCompanyScope(
        countsFilters ??
          currentCountsFiltersRef.current ??
          filtersToUse
      );
      const resolvedFilters: Filters = {
        ...filtersToUse,
        user_id: userId,
        Page: page,
      };

      try {
        if (page === 1 && refreshCounts) {
          scheduleCountsFetch({
            ...countsFiltersToUse,
            user_id: userId,
            deal_types: [],
          });
        }

        const data = await fetchCorporateEventsServer(page, resolvedFilters);

        if (page === 1 && filters !== undefined && data) {
          trackListQuery({
            section: "corporate_events",
            filters: filtersToUse as unknown as Record<string, unknown>,
            defaults: withCompanyScope(createDefaultCorporateEventFilters()) as unknown as Record<string, unknown>,
            resultsCount: data?.itemsTotal,
          });
        }

        if (!data) {
          throw new Error(
            "Failed to fetch corporate events. Please try again or adjust your filters."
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
            itemsTotal: data.itemsTotal,
            itemTotal: data.itemsTotal,
          });
          if (page === 1 && filtersToUse.deal_types.length === 0) {
            setSummaryStats((current) => ({
              ...current,
              totalCount: data.itemsTotal,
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
    [userId, scheduleCountsFetch, withCompanyScope]
  );

  useEffect(() => {
    // Deep link with f.* filters: CorporateEventsDashboard fires the first search itself
    // once sector lookups have loaded, so skip the unfiltered default fetch.
    if (skipDefaultInitialFetch) return;
    const defaults = withCompanyScope(createDefaultCorporateEventFilters());
    fetchCorporateEvents(1, defaults, defaults);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, scopedNewCompanyId]);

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

function CorporateEventsPageInner() {
  const searchParams = useSearchParams();
  const scopedNewCompanyId = parseScopedNewCompanyIdFromQuery(searchParams) ?? null;

  const { user } = useAuth();
  const { currencyId: preferredCurrencyId } = usePlatformCurrency();
  const preferredCurrencyReadyRef = useRef(false);
  const userId =
    user?.id != null && Number.isFinite(Number.parseInt(String(user.id), 10))
      ? Number.parseInt(String(user.id), 10)
      : null;

  const [urlBootstrap] = useState<CorporateEventsUrlBootstrap | null>(() => {
    if (typeof window === "undefined") return null;
    return parseCorporateEventsUrlBootstrap(
      new URLSearchParams(window.location.search)
    );
  });

  const {
    events,
    loading,
    error,
    pagination,
    summaryStats,
    fetchCorporateEvents,
    currentFilters,
  } = useCorporateEventsAPI(
    userId,
    scopedNewCompanyId,
    urlBootstrap !== null && scopedNewCompanyId == null
  );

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
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    setInitialSearch(params.get("search") || undefined);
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

  useEffect(() => {
    if (!preferredCurrencyReadyRef.current) {
      preferredCurrencyReadyRef.current = true;
      return;
    }
    if (!currentFilters) return;
    void fetchCorporateEvents(1, currentFilters, currentFilters);
    // Only refetch when currency changes; currentFilters is read from the closure above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preferredCurrencyId, fetchCorporateEvents]);

  const handleFilterColumnsChange = useCallback(
    ({
      filterIds,
      dealTabActive,
    }: {
      filterIds: string[];
      dealTabActive: boolean;
    }) => {
      setFilterPinnedColumnKeys(
        getColumnKeysForActiveFilters(filterIds, dealTabActive)
      );
    },
    []
  );

  return (
    <AppShell>
    <div className="min-h-screen">
      <CorporateEventsDashboard
        onSearch={handleSearch}
        onFilterColumnsChange={handleFilterColumnsChange}
        initialSearch={initialSearch}
        initialFilterBarState={
          scopedNewCompanyId == null ? urlBootstrap?.filterBarState : undefined
        }
        summaryStats={summaryStats}
        userId={userId}
        matchCountOverride={
          pagination.itemsTotal > 0 ? pagination.itemsTotal : undefined
        }
        onColumnsClick={() => setShowColumnsModal((value) => !value)}
        onExport={(mode) =>
          exportCSVRef.current?.({ mode, scope: "full_list" })
        }
        exporting={exporting}
        columnsActive={showColumnsModal}
        columnsCount={columnsCount}
      />
      <CorporateEventsSavedFilters
        scope="corporate-events"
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
        onExportingChange={setExporting}
        isPortfolioOnlyFilter={isPortfolioOnlyFilter}
      />
      <Footer />
    </div>
    </AppShell>
  );
}

export default function CorporateEventsPage() {
  return (
    <Suspense fallback={null}>
      <CorporateEventsPageKeyedByUrl />
    </Suspense>
  );
}

// Remount on query change so AsymmIQ deep links (client-side <Link>) re-read f.<id> params and sort.
function CorporateEventsPageKeyedByUrl() {
  const searchParams = useSearchParams();
  return <CorporateEventsPageInner key={searchParams.toString()} />;
}
