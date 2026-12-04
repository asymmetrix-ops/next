"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CompaniesFilterBar,
  type FilterBarState,
} from "@/components/companies/CompaniesFilterBar";
import { ColumnsControlRoom } from "@/components/companies/ColumnsControlRoom";
import RequestDataResearchButton from "@/components/RequestDataResearchButton";
import { SEARCH_HEADER_ACTION_BUTTON_STYLE } from "@/components/search/searchHeaderActions";
import { SearchColumnsButton } from "@/components/search/SearchColumnsButton";
import { SearchExportMenu } from "@/components/search/SearchExportMenu";
import { localizeCompsLabel } from "./currencyLabels";
import { usePlatformCurrency } from "@/components/providers/PlatformCurrencyProvider";
import { getCurrencySymbol } from "@/lib/filterCurrencyFormat";
import { getExportFetchCap, noteServerExport } from "@/lib/listExport/exportLimit";
import type { ListExportMode } from "@/lib/listExport/types";
import { exportTransactionCompsList } from "@/lib/listExport/transactionCompsListExport";
import { trackKeyAction } from "@/lib/tracking";
import { locationsService } from "@/lib/locationsService";
import { BulkPortfolioActionToolbar } from "@/components/search/BulkPortfolioActionToolbar";
import { ListViewPortfolioBar } from "@/components/portfolio/ListViewPortfolioBar";
import { collectAllEntityIds } from "@/lib/listExport/collectEntityIds";
import { SearchTablePagination } from "@/components/search/SearchTablePagination";
import {
  fetchTransactionCompsOptionsServer,
  fetchTransactionCompsServer,
} from "@/app/transaction-comps/actions";
import {
  SEARCH_DASHBOARD_ACTIONS,
  SEARCH_DASHBOARD_FILTER_INNER,
  SEARCH_DASHBOARD_FILTER_SHELL,
  SEARCH_DASHBOARD_HEADER_ROW,
  SEARCH_DASHBOARD_INNER,
  SEARCH_DASHBOARD_SHELL,
  SEARCH_DASHBOARD_TITLE,
} from "@/components/search/searchDashboardLayout";
import {
  ALL_TRANSACTION_COMPS_COLUMN_KEYS,
  DEFAULT_TRANSACTION_COMPS_COLUMN_KEYS,
  TRANSACTION_COMPS_COLUMNS_STORAGE_KEY,
  TRANSACTION_COMPS_COLUMN_CATEGORIES,
  normalizeTransactionCompsColumnKeys,
  transactionCompsKeysToVisibility,
  transactionCompsVisibilityToKeys,
} from "./transactionCompsColumns";
import {
  TRANSACTION_COMPS_FILTER_CATEGORIES,
  buildTransactionCompsFilterDefs,
  filterStateToQuery,
  type TransactionCompsFilterOptions,
} from "./transactionCompsFilterConfig";
import { TransactionCompsTable } from "./TransactionCompsTable";
import {
  DEFAULT_TRANSACTION_COMPS_QUERY,
  type TransactionCompRow,
} from "./transactionCompsTypes";

const EMPTY_FILTER_STATE: FilterBarState = {
  filters: [],
  viewId: null,
  searchText: "",
  filterLogic: "and",
};

const SUB_TABS = [
  { id: "list", label: "List view", soon: false },
  { id: "comp_set", label: "Comp Set", soon: true },
  { id: "comp_identifier", label: "Comp identifier", soon: true },
];

const PER_PAGE = DEFAULT_TRANSACTION_COMPS_QUERY.perPage;

export interface TransactionCompsViewProps {
  /** Embedded in a sector / sub-sector page: no page title or sub-tabs, scoped to the sector. */
  embedded?: boolean;
  /** Restrict to companies tagged to this primary sector. */
  primarySectorId?: number;
  /** Restrict to companies tagged to this secondary sector (sub-sector). */
  secondarySectorId?: number;
}

export function TransactionCompsView({
  embedded = false,
  primarySectorId,
  secondarySectorId,
}: TransactionCompsViewProps = {}) {
  const { currency } = usePlatformCurrency();
  const currencySymbol = getCurrencySymbol(currency);
  const [filterState, setFilterState] = useState<FilterBarState>(EMPTY_FILTER_STATE);
  const [options, setOptions] = useState<TransactionCompsFilterOptions>({
    sectors: [],
    secondarySectors: [],
    ownershipTypes: [],
    countries: [],
    acquirers: [],
    corporateEvents: [],
  });

  // Filter ids double as the agreed action_detail values (lowercase, underscores).
  const prevFiltersRef = useRef(new Map<string, string>());
  useEffect(() => {
    const prev = prevFiltersRef.current;
    const next = new Map<string, string>();
    for (const f of filterState.filters) {
      const v = JSON.stringify(f.value) ?? "";
      next.set(f.id, v);
      const empty = v === "" || v === "[]" || v === '""' || v === "null";
      if (!empty && prev.get(f.id) !== v) {
        trackKeyAction({
          section: "transaction_comps",
          action: "filter_applied",
          actionDetail: f.id,
        });
      }
    }
    prevFiltersRef.current = next;
  }, [filterState.filters]);

  // One search event per settled search text, sent once its results are back.
  const searchTrackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTrackedSearchRef = useRef("");
  useEffect(
    () => () => {
      if (searchTrackTimerRef.current) clearTimeout(searchTrackTimerRef.current);
    },
    []
  );

  const [rows, setRows] = useState<TransactionCompRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState("deal_date");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [columnKeys, setColumnKeys] = useState<string[]>(DEFAULT_TRANSACTION_COMPS_COLUMN_KEYS);
  const [columnPrefsLoaded, setColumnPrefsLoaded] = useState(false);
  const [showColumns, setShowColumns] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [exporting, setExporting] = useState(false);
  const requestIdRef = useRef(0);

  // Column prefs persist across sessions.
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(TRANSACTION_COMPS_COLUMNS_STORAGE_KEY);
      const parsed = saved ? JSON.parse(saved) : null;
      if (Array.isArray(parsed)) {
        setColumnKeys(
          normalizeTransactionCompsColumnKeys(
            parsed.filter((k): k is string => typeof k === "string")
          )
        );
      }
    } catch {
      /* fall back to defaults */
    }
    setColumnPrefsLoaded(true);
  }, []);

  useEffect(() => {
    if (!columnPrefsLoaded) return;
    try {
      window.localStorage.setItem(TRANSACTION_COMPS_COLUMNS_STORAGE_KEY, JSON.stringify(columnKeys));
    } catch {
      /* storage unavailable */
    }
  }, [columnKeys, columnPrefsLoaded]);

  useEffect(() => {
    Promise.allSettled([
      locationsService.getPrimarySectors(),
      locationsService.getOwnershipTypes(),
      locationsService.getCountries(),
      fetchTransactionCompsOptionsServer("acquirer"),
      fetchTransactionCompsOptionsServer("corporate_event"),
    ]).then(([sectors, ownership, countries, acquirers, events]) => {
      setOptions((prev) => ({
        ...prev,
        sectors: sectors.status === "fulfilled" ? sectors.value : [],
        ownershipTypes: ownership.status === "fulfilled" ? ownership.value : [],
        countries:
          countries.status === "fulfilled"
            ? countries.value.map((c) => c.locations_Country).filter(Boolean)
            : [],
        acquirers: acquirers.status === "fulfilled" ? acquirers.value : [],
        corporateEvents: events.status === "fulfilled" ? events.value : [],
      }));
    });
  }, []);

  // Secondary sectors: only those present in trans comps, narrowed by the selected primary sectors.
  const primarySectorIdsKey = useMemo(() => {
    const names = filterState.filters.find((f) => f.id === "sector")?.value;
    if (!Array.isArray(names)) return "";
    return options.sectors
      .filter((s) => names.includes(s.sector_name))
      .map((s) => s.id)
      .join(",");
  }, [filterState.filters, options.sectors]);

  useEffect(() => {
    let cancelled = false;
    const ids = primarySectorIdsKey ? primarySectorIdsKey.split(",").map(Number) : [];
    fetchTransactionCompsOptionsServer("secondary_sector", "", 1000, ids).then((items) => {
      if (cancelled) return;
      const secondary = items.map((o) => ({ id: o.id, sector_name: o.label }));
      setOptions((prev) => ({ ...prev, secondarySectors: secondary }));
    });
    return () => {
      cancelled = true;
    };
  }, [primarySectorIdsKey]);

  const filterDefs = useMemo(() => {
    const defs = buildTransactionCompsFilterDefs(options).map((d) => ({
      ...d,
      label: localizeCompsLabel(d.label, currencySymbol),
      fullLabel: localizeCompsLabel(d.fullLabel, currencySymbol),
    }));
    // The sector scope is fixed by the page, so its own filters would only conflict.
    if (primarySectorId != null) {
      return defs.filter((d) => d.id !== "sector" && d.id !== "secondary_sector");
    }
    if (secondarySectorId != null) return defs.filter((d) => d.id !== "secondary_sector");
    return defs;
  }, [options, primarySectorId, secondarySectorId, currencySymbol]);

  const localizedColumnCategories = useMemo(
    () =>
      TRANSACTION_COMPS_COLUMN_CATEGORIES.map((cat) => ({
        ...cat,
        columns: cat.columns.map((c) => ({ ...c, label: localizeCompsLabel(c.label, currencySymbol) })),
      })),
    [currencySymbol]
  );

  const buildQuery = useCallback(
    (pageNum: number, perPage = PER_PAGE) => {
      const q = filterStateToQuery(filterState, options, { page: pageNum, perPage, sortBy, sortDir });
      if (primarySectorId != null) q.sectorIds = [primarySectorId];
      if (secondarySectorId != null) q.secondarySectorIds = [secondarySectorId];
      return q;
    },
    [filterState, options, sortBy, sortDir, primarySectorId, secondarySectorId]
  );

  // Any filter/sort change returns to page 1.
  const queryKey = useMemo(
    () => JSON.stringify({ f: filterState.filters, s: filterState.searchText, sortBy, sortDir }),
    [filterState.filters, filterState.searchText, sortBy, sortDir]
  );
  const lastQueryKeyRef = useRef(queryKey);
  useEffect(() => {
    if (lastQueryKeyRef.current !== queryKey) {
      lastQueryKeyRef.current = queryKey;
      setPage(1);
    }
  }, [queryKey]);

  useEffect(() => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError(null);
    const timer = setTimeout(async () => {
      try {
        const data = await fetchTransactionCompsServer(buildQuery(page));
        if (requestId !== requestIdRef.current) return;
        if (!data) throw new Error("Failed to load transaction comps - authentication required");
        setRows(data.items);
        setTotal(data.total);
        setSelectedIds(new Set());
        const searched = filterState.searchText.trim();
        if (searchTrackTimerRef.current) clearTimeout(searchTrackTimerRef.current);
        if (searched && searched !== lastTrackedSearchRef.current) {
          const count = data.total;
          searchTrackTimerRef.current = setTimeout(() => {
            lastTrackedSearchRef.current = searched;
            trackKeyAction({
              section: "transaction_comps",
              action: "search",
              actionDetail: "list_view",
              query: searched,
              resultsCount: count,
            });
          }, 1200);
        }
      } catch (e) {
        if (requestId === requestIdRef.current) {
          setError(e instanceof Error ? e.message : "Failed to load transaction comps");
        }
      } finally {
        if (requestId === requestIdRef.current) setLoading(false);
      }
    }, 250);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, queryKey, options]);

  const handleSort = useCallback(
    (apiSortBy: string) => {
      if (apiSortBy === sortBy) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
      else {
        setSortBy(apiSortBy);
        setSortDir("desc");
      }
    },
    [sortBy]
  );

  const toggleRow = useCallback((id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const toggleAll = useCallback(
    (checked: boolean) =>
      setSelectedIds(checked ? new Set(rows.map((r) => r.company_id)) : new Set()),
    [rows]
  );

  const exportList = useCallback(
    async (mode: ListExportMode) => {
      setExporting(true);
      trackKeyAction({
        section: "transaction_comps",
        action: "export",
        actionDetail: "xlsx",
      });
      try {
        let source: typeof rows;
        if (selectedIds.size > 0) {
          source = rows.filter((r) => selectedIds.has(r.company_id));
        } else {
          // The endpoint serves at most 100 rows a page, so page until the export cap.
          const exportCap = await getExportFetchCap();
          const exportPerPage = 100;
          const collected: typeof rows = [];
          for (let page = 1; collected.length < exportCap; page++) {
            const result = await fetchTransactionCompsServer({
              ...buildQuery(page, exportPerPage),
              exportMode: true,
            });
            noteServerExport(result);
            const pageItems = result?.items ?? [];
            collected.push(...pageItems);
            if (pageItems.length < exportPerPage) break;
          }
          source = collected;
        }
        await exportTransactionCompsList(
          { mode, scope: selectedIds.size > 0 ? "selected" : "full_list" },
          source,
          columnKeys
        );
      } catch (e) {
        console.error("Transaction comps export failed:", e);
      } finally {
        setExporting(false);
      }
    },
    [buildQuery, columnKeys, rows, selectedIds]
  );

  const headerActions = (
    <>
      <RequestDataResearchButton
        label="Request a Comp"
        context="transaction-comps"
        sourcePage={embedded ? "Transaction Comps (sector)" : "Transaction Comps"}
        className="inline-flex items-center justify-center"
        style={SEARCH_HEADER_ACTION_BUTTON_STYLE}
      />
      <SearchColumnsButton
        active={showColumns}
        count={columnKeys.length}
        total={ALL_TRANSACTION_COMPS_COLUMN_KEYS.length}
        onClick={() => setShowColumns((v) => !v)}
      />
      <SearchExportMenu onExport={exportList} exporting={exporting} disabled={total === 0} />
    </>
  );

  const pageCount = Math.max(1, Math.ceil(total / PER_PAGE));

  return (
    <div className={embedded ? "bg-white" : ""}>
      {embedded ? (
        <div className="flex flex-wrap items-center justify-end gap-2 px-7 pt-3">{headerActions}</div>
      ) : (
      <div style={SEARCH_DASHBOARD_SHELL}>
        <div style={SEARCH_DASHBOARD_INNER}>
          <div style={SEARCH_DASHBOARD_HEADER_ROW}>
            <div>
              <div className="mb-1 text-[11px] font-bold uppercase tracking-[0.09em] text-gray-400">
                Transaction Comps
              </div>
              <h1 style={SEARCH_DASHBOARD_TITLE}>Transaction Comps</h1>
            </div>
            <div style={SEARCH_DASHBOARD_ACTIONS}>{headerActions}</div>
          </div>

          <div className="flex gap-1">
            {SUB_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                disabled={tab.soon}
                onClick={() =>
                  trackKeyAction({
                    section: "transaction_comps",
                    action: "tab_opened",
                    actionDetail: tab.id,
                  })
                }
                aria-current={tab.id === "list" ? "page" : undefined}
                title={tab.soon ? "Coming soon" : undefined}
                className={`-mb-px flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold ${
                  tab.id === "list"
                    ? "border-blue-600 text-blue-700"
                    : "cursor-not-allowed border-transparent text-gray-400"
                }`}
              >
                {tab.label}
                {tab.soon && (
                  <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-gray-400">
                    Coming soon
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      </div>
      )}

      <div style={SEARCH_DASHBOARD_FILTER_SHELL}>
        <div style={SEARCH_DASHBOARD_FILTER_INNER}>
          <div className="flex flex-wrap items-center gap-3">
            <div className="min-w-0 flex-1">
              <CompaniesFilterBar
                filterDefs={filterDefs}
                filterCategories={TRANSACTION_COMPS_FILTER_CATEGORIES}
                state={filterState}
                onStateChange={setFilterState}
                totalCount={total}
                entityLabel="transactions"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="px-7">
        <ListViewPortfolioBar
          entityType="company"
          entityPlural="Companies"
          scope={`transaction-comps${
            primarySectorId != null
              ? `:sector-${primarySectorId}`
              : secondarySectorId != null
                ? `:sub-sector-${secondarySectorId}`
                : ""
          }`}
          canKeepSynced={false}
          filters={filterState as unknown as Record<string, unknown>}
          hasFilters={
            filterState.filters.length > 0 || filterState.searchText.trim() !== ""
          }
          resultCount={total}
          collectIds={(maxIds) =>
            collectAllEntityIds(
              async (pageNum) => {
                const data = await fetchTransactionCompsServer(buildQuery(pageNum, 100));
                const items = (data?.items ?? []) as unknown as Record<string, unknown>[];
                return {
                  items,
                  pageTotal: Math.max(1, Math.ceil((data?.total ?? 0) / 100)),
                  totalCount: data?.total ?? 0,
                };
              },
              (row) => Number(row.company_id) || 0,
              100,
              maxIds
            )
          }
          onSelectAll={(ids) => setSelectedIds(new Set(ids))}
          onApplySaved={(f) =>
            setFilterState({ ...EMPTY_FILTER_STATE, ...(f as Partial<FilterBarState>) })
          }
        />
      </div>

      {error ? (
        <div className="px-7 py-10 text-red-600">{error}</div>
      ) : (
        <div className="px-7 py-4">
          {selectedIds.size > 0 && (
            <BulkPortfolioActionToolbar
              entityType="company"
              entityIds={Array.from(selectedIds)}
              onClearSelection={() => setSelectedIds(new Set())}
              exporting={exporting}
              onExport={exportList}
            />
          )}
          <TransactionCompsTable
            rows={rows}
            columnKeys={columnKeys}
            loading={loading}
            selectedIds={selectedIds}
            sortBy={sortBy}
            sortDir={sortDir}
            onSort={handleSort}
            onToggleRow={toggleRow}
            onToggleAll={toggleAll}
          />
          <SearchTablePagination
            curPage={page}
            pageTotal={pageCount}
            nextPage={page < pageCount ? page + 1 : null}
            onPageChange={(next) => {
              if (next >= 1 && next <= pageCount && next !== page && !loading) setPage(next);
            }}
            disabled={loading}
          />
        </div>
      )}

      {showColumns && (
        <>
          <div
            style={{ position: "fixed", inset: 0, zIndex: 199 }}
            onClick={() => setShowColumns(false)}
            aria-hidden="true"
          />
          <ColumnsControlRoom
            categories={localizedColumnCategories}
            defaultVisibleColumnKeys={DEFAULT_TRANSACTION_COMPS_COLUMN_KEYS}
            initial={transactionCompsKeysToVisibility(columnKeys)}
            initialOrder={columnKeys}
            title="Columns"
            reorderHint="Drag rows to reorder. Company stays fixed as the first column."
            onCancel={() => setShowColumns(false)}
            onApply={(visible, order) => {
              setColumnKeys(transactionCompsVisibilityToKeys(visible, order ?? columnKeys));
              setShowColumns(false);
            }}
          />
        </>
      )}
    </div>
  );
}
