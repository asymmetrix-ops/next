"use client";

import { trackListQuery } from "@/lib/listTracking";
import React, {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from "react";
import { useRouter } from "next/navigation";
import AppShell from "@/components/layout/AppShell";
import Footer from "@/components/Footer";
import { useAuth } from "@/components/providers/AuthProvider";
import { usePlatformCurrency } from "@/components/providers/PlatformCurrencyProvider";
import {
  ACCESS_DENIED_PATH,
  MCP_GUEST_ALLOWED_PATH,
} from "@/lib/mcpGuest";
import {
  buildCompaniesSearchPayload,
  buildMcpGuestCompaniesFilters,
  buildMcpGuestCompaniesCountsFilters,
} from "@/lib/companiesFilterPayload";
import {
  type CompaniesUrlBootstrap,
  parseCompaniesUrlBootstrap,
} from "@/lib/companiesSearchUrl";
import { CompanyDashboard } from "@/components/companies/CompanyDashboard";
import {
  CompanySection,
  createDefaultFilters,
  type Company,
  type Filters,
} from "@/components/companies/CompanySection";
import { DEFAULT_VISIBLE_COMPANY_COLUMN_KEYS } from "@/components/companies/companiesColumnCategories";
import { getColumnKeysForActiveFilters } from "@/components/companies/companiesColumnFilterMap";
import {
  EMPTY_OWNERSHIP_COUNTS,
  type CompaniesOwnershipCounts,
} from "@/components/companies/companiesFilterConfig";
import {
  fetchCompaniesServer,
  fetchCompaniesCountsServer,
  CompaniesFilters as ServerFilters,
  type CompaniesResultPayload,
} from "./actions";
import {
  INITIAL_API_COLUMNS_SIG,
  type CompaniesInitialPayload,
} from "./initialPayload";
import { CompaniesEditContext } from "./CompaniesEditContext";
import { useEntitySelection } from "@/components/search/useEntitySelection";
import { collectAllCompanyIds } from "@/lib/listExport/companiesListExport";
import type { ListExportRequest } from "@/lib/listExport/types";
import { ListViewPortfolioBar } from "@/components/portfolio/ListViewPortfolioBar";
import { hasActiveFilters } from "@/lib/savedFilterUtils";

const useCompaniesAPI = (
  isMcpGuest: boolean,
  authLoading: boolean,
  preferredCurrencyId: number,
  urlBootstrap: CompaniesUrlBootstrap | null,
  initialPayload: Promise<CompaniesInitialPayload | null> | null
) => {
  // Server-started first request (streamed in with the page). Consumed once by
  // the first default fetch whose requested columns match what the server used.
  const initialPayloadRef = useRef(initialPayload);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const lastRequestIdRef = useRef(0);
  const lastCountsRequestIdRef = useRef(0);
  const countsTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Seed initial filters synchronously so the very first list request can start
  // on mount (from CompanySection) without waiting for auth to resolve — the
  // server action reads the auth cookie itself and resolves guest/contributor.
  const [initialFilters] = useState<Filters>(() =>
    urlBootstrap?.filterBarState
      ? (buildCompaniesSearchPayload({
          state: urlBootstrap.filterBarState,
          primarySectors: [],
          secondarySectors: [],
          ownershipTypes: [],
        }) as Filters)
      : createDefaultFilters()
  );
  const currentFiltersRef = useRef<Filters | undefined>(initialFilters);
  const requestColumnsRef = useRef<string[]>([]);
  const [currentFilters, setCurrentFilters] = useState<Filters | undefined>(
    initialFilters
  );
  const [pagination, setPagination] = useState({
    itemsReceived: 0,
    curPage: 1,
    nextPage: null as number | null,
    prevPage: null as number | null,
    offset: 0,
    perPage: 20,
    pageTotal: 0,
    totalCount: 0,
  });
  const [ownershipCounts, setOwnershipCounts] =
    useState<CompaniesOwnershipCounts>(EMPTY_OWNERSHIP_COUNTS);

  const setRequestColumns = useCallback((columns: string[]) => {
    requestColumnsRef.current = columns;
  }, []);

  const scheduleCountsFetch = useCallback((countsFilters: ServerFilters) => {
    if (countsTimeoutRef.current) clearTimeout(countsTimeoutRef.current);
    countsTimeoutRef.current = setTimeout(() => {
      const countsRequestId = ++lastCountsRequestIdRef.current;
      void fetchCompaniesCountsServer(countsFilters)
        .then((countsData) => {
          if (countsRequestId !== lastCountsRequestIdRef.current || !countsData) {
            return;
          }
          setOwnershipCounts({
            totalCount: countsData.totalCount || 0,
            publicCompanies: countsData.publicCompanies || 0,
            peOwnedCompanies: countsData.peOwnedCompanies || 0,
            vcOwnedCompanies: countsData.vcOwnedCompanies || 0,
            privateCompanies: countsData.privateCompanies || 0,
            subsidiaryCompanies: countsData.subsidiaryCompanies || 0,
            acquiredCompanies: countsData.acquiredCompanies || 0,
            otherCompanies: countsData.otherCompanies || 0,
          });
        })
        .catch((countsError) => {
          console.error("Error fetching companies counts:", countsError);
        });
    }, 400);
  }, []);

  const applyList = useCallback((result1: CompaniesResultPayload) => {
    setCompanies((result1.items || []) as Company[]);
    setPagination({
      itemsReceived: result1.itemsReceived || 0,
      curPage: result1.curPage || 1,
      nextPage: result1.nextPage || null,
      prevPage: result1.prevPage || null,
      offset: result1.offset || 0,
      perPage: result1.perPage || 20,
      pageTotal: result1.pageTotal || 0,
      totalCount: result1.totalCount ?? 0,
    });
  }, []);

  const currentCountsFiltersRef = useRef<Filters | undefined>(undefined);
  const skipCurrencyRefetchRef = useRef(true);

  const fetchCompanies = useCallback(
    async (page: number = 1, filters?: Filters, countsFilters?: Filters) => {
      const requestId = ++lastRequestIdRef.current;
      setLoading(true);
      setError(null);

      const pending = initialPayloadRef.current;
      if (
        pending &&
        page === 1 &&
        filters === undefined &&
        !isMcpGuest &&
        requestColumnsRef.current.slice().sort().join("\0") ===
          INITIAL_API_COLUMNS_SIG
      ) {
        initialPayloadRef.current = null;
        pending
          .then((res) => {
            if (requestId !== lastRequestIdRef.current) return;
            if (res?.list) {
              applyList(res.list);
              if (res.counts) setOwnershipCounts({ ...EMPTY_OWNERSHIP_COUNTS, ...res.counts });
              setLoading(false);
            } else {
              void fetchCompanies(1, undefined);
            }
          })
          .catch(() => {
            if (requestId === lastRequestIdRef.current) void fetchCompanies(1, undefined);
          });
        return;
      }

      if (filters !== undefined) {
        currentFiltersRef.current = filters;
        setCurrentFilters(filters);
      }
      if (countsFilters !== undefined) {
        currentCountsFiltersRef.current = countsFilters;
      }

      const filtersToUse = isMcpGuest
        ? buildMcpGuestCompaniesFilters()
        : filters !== undefined
          ? filters
          : currentFiltersRef.current ?? createDefaultFilters();
      const countsFiltersToUse = isMcpGuest
        ? buildMcpGuestCompaniesCountsFilters()
        : countsFilters ??
          currentCountsFiltersRef.current ??
          filtersToUse;

      try {
        const serverFilters: ServerFilters = {
          ...filtersToUse,
          columns: requestColumnsRef.current,
        };
        const countsServerFilters: ServerFilters = {
          ...countsFiltersToUse,
          columns: requestColumnsRef.current,
        };

        if (page === 1) {
          scheduleCountsFetch(countsServerFilters);
        }

        const data = await fetchCompaniesServer(page, serverFilters);

        if (page === 1 && filters !== undefined && !isMcpGuest && data) {
          trackListQuery({
            section: "companies",
            filters: filtersToUse as unknown as Record<string, unknown>,
            defaults: createDefaultFilters() as unknown as Record<string, unknown>,
            resultsCount: data?.result1?.totalCount,
          });
        }

        if (!data) {
          throw new Error("Failed to fetch companies. Please try again or adjust your filters.");
        }

        if (requestId === lastRequestIdRef.current) {
          setCompanies((data.result1?.items || []) as Company[]);
          const totalCount = data.result1?.totalCount ?? 0;
          setPagination({
            itemsReceived: data.result1?.itemsReceived || 0,
            curPage: data.result1?.curPage || 1,
            nextPage: data.result1?.nextPage || null,
            prevPage: data.result1?.prevPage || null,
            offset: data.result1?.offset || 0,
            perPage: data.result1?.perPage || 20,
            pageTotal: data.result1?.pageTotal || 0,
            totalCount,
          });
          if (isMcpGuest && totalCount > 0) {
            setOwnershipCounts((prev) => ({
              ...prev,
              totalCount,
            }));
          }
        }
      } catch (err) {
        if (requestId === lastRequestIdRef.current) {
          setError(
            err instanceof Error ? err.message : "Failed to fetch companies"
          );
        }
        console.error("Error fetching companies:", err);
      } finally {
        if (requestId === lastRequestIdRef.current) {
          setLoading(false);
        }
      }
    },
    [scheduleCountsFetch, isMcpGuest]
  );

  useEffect(() => {
    if (skipCurrencyRefetchRef.current) {
      skipCurrencyRefetchRef.current = false;
      return;
    }
    if (authLoading) return;
    const filters = isMcpGuest
      ? buildMcpGuestCompaniesFilters()
      : currentFiltersRef.current ?? createDefaultFilters();
    fetchCompanies(pagination.curPage || 1, filters);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preferredCurrencyId]);

  // The initial fetch is triggered immediately by CompanySection once column
  // prefs are read (no auth wait). Only MCP guests need a corrective refetch.
  useEffect(() => {
    if (authLoading || !isMcpGuest) return;
    fetchCompanies(1, buildMcpGuestCompaniesFilters());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMcpGuest, authLoading]);

  return {
    companies,
    loading,
    error,
    pagination,
    ownershipCounts,
    fetchCompanies,
    setRequestColumns,
    currentFilters,
  };
};

function CompaniesPageInner({
  initialPayload,
}: {
  initialPayload: Promise<CompaniesInitialPayload | null> | null;
}) {
  const router = useRouter();
  const { isMcpGuest, isContributor, loading: authLoading } = useAuth();
  const { currencyId: preferredCurrencyId } = usePlatformCurrency();
  const [urlBootstrap] = useState<CompaniesUrlBootstrap | null>(() => {
    if (typeof window === "undefined") return null;
    return parseCompaniesUrlBootstrap(new URLSearchParams(window.location.search));
  });
  const {
    companies,
    loading,
    error,
    pagination,
    ownershipCounts,
    fetchCompanies,
    setRequestColumns,
    currentFilters,
  } = useCompaniesAPI(
    isMcpGuest,
    authLoading,
    preferredCurrencyId,
    urlBootstrap,
    initialPayload
  );

  const [isPortfolioOnlyFilter, setIsPortfolioOnlyFilter] = useState(false);

  const handleSearch = useCallback(
    (listFilters: Filters, countsFilters: Filters, portfolioOnly?: boolean) => {
      if (isMcpGuest) return;
      setIsPortfolioOnlyFilter(Boolean(portfolioOnly));
      fetchCompanies(1, listFilters, countsFilters);
    },
    [fetchCompanies, isMcpGuest]
  );

  const [filterPinnedColumnKeys, setFilterPinnedColumnKeys] = useState<string[]>(
    []
  );

  const handleFilterColumnsChange = useCallback(
    ({
      filters,
      ownershipTabActive,
    }: {
      filters: Array<{ id: string; value: unknown }>;
      ownershipTabActive: boolean;
    }) => {
      setFilterPinnedColumnKeys(
        getColumnKeysForActiveFilters(filters, ownershipTabActive)
      );
    },
    []
  );

  const [initialSearch, setInitialSearch] = useState<string | undefined>(
    undefined
  );

  useEffect(() => {
    if (authLoading) return;

    if (isContributor) {
      router.replace(ACCESS_DENIED_PATH);
      return;
    }

    if (isMcpGuest && typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.toString()) {
        router.replace(MCP_GUEST_ALLOWED_PATH);
        return;
      }
    }

    if (isMcpGuest) return;

    if (typeof window !== "undefined") {
      const parsed = parseCompaniesUrlBootstrap(
        new URLSearchParams(window.location.search)
      );
      setInitialSearch(parsed.search);
    }
  }, [authLoading, isContributor, isMcpGuest, router]);

  const [showColumnsModal, setShowColumnsModal] = useState(false);
  const [columnsCount, setColumnsCount] = useState(
    DEFAULT_VISIBLE_COMPANY_COLUMN_KEYS.length
  );
  const exportCSVRef = useRef<
    ((request: ListExportRequest) => Promise<void>) | null
  >(null);
  const [exporting, setExporting] = useState(false);
  const filtersKey = useMemo(
    () => JSON.stringify(currentFilters ?? {}),
    [currentFilters]
  );
  const {
    selectedIds: selectedCompanyIds,
    toggleSelection: toggleCompanySelection,
    togglePageSelection,
    selectMany,
    clearSelection,
  } = useEntitySelection(filtersKey);

  return (
    <AppShell>
    <div className="min-h-screen">
      <CompanyDashboard
        onSearch={handleSearch}
        onFilterColumnsChange={handleFilterColumnsChange}
        initialSearch={isMcpGuest ? undefined : initialSearch ?? urlBootstrap?.search}
        initialFilterBarState={
          isMcpGuest ? undefined : urlBootstrap?.filterBarState
        }
        ownershipCounts={ownershipCounts}
        onColumnsClick={
          isMcpGuest ? undefined : () => setShowColumnsModal((v) => !v)
        }
        onExport={
          isMcpGuest
            ? undefined
            : (mode) => exportCSVRef.current?.({ mode, scope: "full_list" })
        }
        exporting={exporting}
        columnsCount={columnsCount}
        columnsActive={showColumnsModal}
        guestMode={isMcpGuest}
        matchCountOverride={
          isMcpGuest
            ? pagination.totalCount || ownershipCounts.totalCount
            : undefined
        }
      />
      <ListViewPortfolioBar
        entityType="company"
        entityPlural="Companies"
        filters={currentFilters as Record<string, unknown> | undefined}
        hasFilters={hasActiveFilters(
          currentFilters as Record<string, unknown> | undefined,
          createDefaultFilters() as unknown as Record<string, unknown>
        )}
        resultCount={pagination.totalCount || 0}
        collectIds={(maxIds) => collectAllCompanyIds((currentFilters ?? createDefaultFilters()) as never, maxIds)}
        onSelectAll={selectMany}
        onApplySaved={(f) => {
          void fetchCompanies(1, { ...createDefaultFilters(), ...f } as Filters);
        }}
      />
      <CompanySection
        companies={companies}
        loading={loading}
        error={error}
        pagination={pagination}
        ownershipCounts={ownershipCounts}
        fetchCompanies={fetchCompanies}
        setRequestColumns={setRequestColumns}
        currentFilters={currentFilters}
        filterPinnedColumnKeys={filterPinnedColumnKeys}
        onEditCompany={React.useContext(CompaniesEditContext)}
        externalShowColumnsModal={isMcpGuest ? false : showColumnsModal}
        externalSetShowColumnsModal={
          isMcpGuest ? undefined : setShowColumnsModal
        }
        onColumnsCountChange={setColumnsCount}
        onRegisterExportCSV={
          isMcpGuest
            ? undefined
            : (fn) => {
                exportCSVRef.current = fn;
              }
        }
        onExportingChange={isMcpGuest ? undefined : setExporting}
        selectedCompanyIds={selectedCompanyIds}
        onToggleCompanySelection={toggleCompanySelection}
        onTogglePageSelection={togglePageSelection}
        onClearSelection={clearSelection}
        isPortfolioOnlyFilter={isPortfolioOnlyFilter}
        readOnlyGuestMode={isMcpGuest}
      />
      {!isMcpGuest && <Footer />}
    </div>
    </AppShell>
  );
}

export default function CompaniesPageClient({
  initialPayload,
}: {
  initialPayload: Promise<CompaniesInitialPayload | null> | null;
}) {
  return <CompaniesPageInner initialPayload={initialPayload} />;
}
