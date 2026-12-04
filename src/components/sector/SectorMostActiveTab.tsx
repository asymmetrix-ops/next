"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { BuildingOfficeIcon } from "@heroicons/react/24/outline";
import { resolveCompanyLogoSrc } from "@/lib/companyLogo";
import { SEARCH_TABLE_STYLES } from "@/components/search/searchTableStyles";
import { SEARCH_MULTI_VALUE_STYLES } from "@/components/search/SearchEntityMultiValueCell";
import {
  parseAdvisedEntities,
  parseAdvisorSectors,
  type AdvisedEntityRef,
} from "@/components/search/searchEntityLinkUtils";
import { AdvisedEntitiesList } from "@/components/advisors/AdvisedEntitiesList";
import { SearchEntityIdentityCell } from "@/components/search/SearchEntityIdentityCell";
import CompactPagination from "@/components/ui/CompactPagination";
import { BulkPortfolioActionToolbar } from "@/components/search/BulkPortfolioActionToolbar";
import { ADVISORS_API_BASE } from "@/lib/advisorsApiBase";
import {
  advisorSearchPayloadToSearchParams,
  buildAdvisorSearchPayloadFromClauses,
} from "@/lib/advisorFilterBuilder";
import {
  type RankedEntity,
  mapRankedEntities,
  renderMostRecentTargetValue,
  extractArray,
  toStringSafe,
  getFirstMatchingValue,
  getFirstMatchingNumber,
} from "@/lib/sectorMostActiveRanked";

const SECTOR_API_BASE = "https://xdil-abvj-o7rq.e2.xano.io/api:xCPLTQnV:develop";

export const MOST_ACTIVE_SUB_TABS = [
  { id: "strategics", label: "Strategic Acquirers" },
  { id: "pe", label: "PE Investors" },
  { id: "venture", label: "Venture Investors" },
  { id: "advisors", label: "Advisors" },
] as const;

export type MostActiveSubTabId = (typeof MOST_ACTIVE_SUB_TABS)[number]["id"];

const formatNumber = (num: number | undefined): string => {
  if (num === undefined || num === null) return "0";
  return num.toLocaleString();
};

interface AdvisorEntity {
  name: string;
  totalDealsAdvised: number;
  id?: number;
  country?: string;
  sectors: Array<{ id: number; name: string }>;
  sectorsCount?: number;
  advisedEntities: AdvisedEntityRef[];
  advisedEntitiesCount?: number;
  logoUrl?: string;
}

const LINE = "var(--t-divider)";
const INK = "var(--t-ink)";
const AZURE = "oklch(54% 0.22 258)";
const MUTED = "var(--t-muted)";
const R_LG = 16;
function MostActiveSubTabNav({
  active,
  onChange,
}: {
  active: MostActiveSubTabId;
  onChange: (id: MostActiveSubTabId) => void;
}) {
  return (
    <div
      style={{
        display: "flex",
        gap: 2,
        borderBottom: `1px solid ${LINE}`,
        marginBottom: 14,
        overflowX: "auto",
      }}
    >
      {MOST_ACTIVE_SUB_TABS.map((st) => {
        const on = active === st.id;
        return (
          <button
            key={st.id}
            onClick={() => onChange(st.id)}
            style={{
              padding: "10px 14px",
              fontSize: 13,
              fontWeight: on ? 600 : 500,
              color: on ? INK : MUTED,
              marginBottom: "-1px",
              border: "none",
              borderBottom: `2px solid ${on ? AZURE : "transparent"}`,
              background: "transparent",
              cursor: "pointer",
              whiteSpace: "nowrap",
              transition: "color 120ms",
            }}
          >
            {st.label}
          </button>
        );
      })}
    </div>
  );
}

/** Row selection for a ranked table: follow / add the selected rows to a list. */
function useRankedSelection(items: { id?: number | null }[]) {
  const [selected, setSelected] = useState<Set<number>>(new Set());
  useEffect(() => {
    setSelected(new Set());
  }, [items]);
  const pageIds = useMemo(
    () => items.map((it) => Number(it.id)).filter((id) => id > 0),
    [items]
  );
  const allSelected = pageIds.length > 0 && pageIds.every((id) => selected.has(id));
  const toggle = useCallback((id: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);
  const toggleAll = useCallback(() => {
    setSelected(allSelected ? new Set() : new Set(pageIds));
  }, [allSelected, pageIds]);
  const clear = useCallback(() => setSelected(new Set()), []);
  return { selected, allSelected, toggle, toggleAll, clear };
}

function MostActiveFullTable({
  items,
  accent,
  columnOneLabel,
  mostRecentHeader,
}: {
  items: RankedEntity[];
  accent: "blue" | "purple" | "green";
  columnOneLabel: string;
  mostRecentHeader: string;
}) {
  const accentMap = {
    blue: {
      gradient: "from-blue-500 to-indigo-500",
      countBg: "bg-blue-50 text-blue-700",
    },
    purple: {
      gradient: "from-purple-500 to-pink-500",
      countBg: "bg-purple-50 text-purple-700",
    },
    green: {
      gradient: "from-emerald-500 to-teal-500",
      countBg: "bg-emerald-50 text-emerald-700",
    },
  };
  const cls = accentMap[accent];
  const isInvestorTable = accent !== "blue";
  const sel = useRankedSelection(items);

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <div className="w-14 h-14 rounded-full bg-slate-100 flex items-center justify-center mb-4">
          <BuildingOfficeIcon className="w-6 h-6 text-slate-400" />
        </div>
        <p className="text-slate-500 text-sm">No data available yet</p>
      </div>
    );
  }

  return (
    <>
      <style>{SEARCH_TABLE_STYLES}</style>
      <div className="company-section company-section-embedded sector-most-active-section">
        {sel.selected.size > 0 && (
          <BulkPortfolioActionToolbar
            entityType={isInvestorTable ? "investor" : "company"}
            entityIds={Array.from(sel.selected)}
            onClearSelection={sel.clear}
          />
        )}
        <div className="company-table-scroll">
          <table className="company-table">
            <thead>
              <tr>
                <th className="w-10">
                  <input
                    type="checkbox"
                    aria-label="Select all on this page"
                    checked={sel.allSelected}
                    onChange={sel.toggleAll}
                  />
                </th>
                <th className="w-10">#</th>
                <th>{columnOneLabel}</th>
                <th style={{ minWidth: 80, textAlign: "center" }}>Deals</th>
                <th>{mostRecentHeader}</th>
                <th style={{ minWidth: 120 }}>Date</th>
              </tr>
            </thead>
            <tbody>
              {items.map((it, i) => {
                const linkUrl = isInvestorTable
                  ? `/investors/${it.id}`
                  : `/company/${it.id}`;
                return (
                  <tr
                    key={`${it.name}-${i}`}
                    className={it.id ? "cursor-pointer" : undefined}
                    onClick={() => {
                      if (it.id) window.location.href = linkUrl;
                    }}
                  >
                    <td onClick={(e) => e.stopPropagation()}>
                      {it.id ? (
                        <input
                          type="checkbox"
                          aria-label={`Select ${it.name}`}
                          checked={sel.selected.has(Number(it.id))}
                          onChange={() => sel.toggle(Number(it.id))}
                        />
                      ) : null}
                    </td>
                    <td className="text-slate-400">{i + 1}</td>
                    <td>
                      <SearchEntityIdentityCell
                        name={it.name}
                        logo={it.logoUrl}
                        href={it.id ? linkUrl : undefined}
                        onClick={(e) => e.stopPropagation()}
                      />
                    </td>
                    <td style={{ textAlign: "center" }}>
                      <span
                        className={`inline-flex items-center justify-center w-9 h-9 rounded-full text-sm font-bold ${cls.countBg}`}
                        style={{ margin: "0 auto" }}
                      >
                        {formatNumber(it.count)}
                      </span>
                    </td>
                    <td className="company-table-cell-wrap">
                      {renderMostRecentTargetValue(it)}
                    </td>
                    <td>{it.closedDate || "-"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

function AdvisorsFullTable({ items }: { items: AdvisorEntity[] }) {
  const sel = useRankedSelection(items);
  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <div className="w-14 h-14 rounded-full bg-slate-100 flex items-center justify-center mb-4">
          <BuildingOfficeIcon className="w-6 h-6 text-slate-400" />
        </div>
        <p className="text-slate-500 text-sm font-medium">No advisor data available yet</p>
        <p className="text-slate-400 text-xs mt-1 max-w-sm">
          Data will appear here when Corporate Events with advisors are available for this sector.
        </p>
      </div>
    );
  }

  return (
    <>
      <style>{SEARCH_TABLE_STYLES}</style>
      <style>{SEARCH_MULTI_VALUE_STYLES}</style>
      <div className="company-section company-section-embedded sector-most-active-section">
        {sel.selected.size > 0 && (
          <BulkPortfolioActionToolbar
            entityType="advisor"
            entityIds={Array.from(sel.selected)}
            onClearSelection={sel.clear}
          />
        )}
        <div className="company-table-scroll">
          <table className="company-table">
            <thead>
              <tr>
                <th className="w-10">
                  <input
                    type="checkbox"
                    aria-label="Select all on this page"
                    checked={sel.allSelected}
                    onChange={sel.toggleAll}
                  />
                </th>
                <th className="w-10">#</th>
                <th>Advisor Name</th>
                <th>Country</th>
                <th style={{ minWidth: 160, textAlign: "center" }}>
                  Total No. Deals Advised
                </th>
                <th className="company-table-cell-wrap">Companies Advised</th>
              </tr>
            </thead>
            <tbody>
              {items.map((it, i) => {
                const linkUrl = it.id ? `/advisor/${it.id}` : undefined;
                return (
                  <tr key={`${it.name}-${i}`}>
                    <td>
                      {it.id ? (
                        <input
                          type="checkbox"
                          aria-label={`Select ${it.name}`}
                          checked={sel.selected.has(Number(it.id))}
                          onChange={() => sel.toggle(Number(it.id))}
                        />
                      ) : null}
                    </td>
                    <td className="text-slate-400">{i + 1}</td>
                    <td>
                      <SearchEntityIdentityCell
                        name={it.name}
                        logo={it.logoUrl}
                        href={linkUrl}
                      />
                    </td>
                    <td>{it.country || "-"}</td>
                    <td style={{ textAlign: "center" }}>
                      <span
                        className="inline-flex items-center justify-center w-9 h-9 rounded-full text-sm font-bold bg-amber-50 text-amber-700"
                        style={{ margin: "0 auto" }}
                      >
                        {formatNumber(it.totalDealsAdvised)}
                      </span>
                    </td>
                    <td className="company-table-cell-wrap">
                      <AdvisedEntitiesList items={it.advisedEntities} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

const MOST_ACTIVE_SUB_TAB_CONFIG: Record<
  MostActiveSubTabId,
  { title: string; description: string }
> = {
  strategics: {
    title: "Most Active Strategic Acquirers",
    description:
      "Companies that have made the most acquisitions within this sector, ranked by deal count.",
  },
  pe: {
    title: "Most Active Private Equity Investors",
    description:
      "Private equity firms that have been most active in investing within this sector.",
  },
  venture: {
    title: "Most Active Venture Investors",
    description:
      "Venture capital firms (Financial Services / Venture Capital) most active in this sector.",
  },
  advisors: {
    title: "Most Active Advisors",
    description:
      "Advisory firms that have advised on the most transactions where this sector is the primary sector. All-time.",
  },
};

interface MostActivePagedState {
  items: RankedEntity[];
  currentPage: number;
  totalPages: number;
  total: number;
  loading: boolean;
}

interface MostActiveAdvisorsPagedState {
  items: AdvisorEntity[];
  currentPage: number;
  totalPages: number;
  total: number;
  loading: boolean;
}

const MOST_ACTIVE_INITIAL_STATE: MostActivePagedState = {
  items: [],
  currentPage: 1,
  totalPages: 1,
  total: 0,
  loading: false,
};

const MOST_ACTIVE_ADVISORS_INITIAL_STATE: MostActiveAdvisorsPagedState = {
  items: [],
  currentPage: 1,
  totalPages: 1,
  total: 0,
  loading: false,
};

function MostActivePagination({
  currentPage,
  totalPages,
  onPageChange,
}: {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}) {
  if (totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-center pt-4 mt-2 border-t border-slate-100">
      <CompactPagination
        curPage={currentPage}
        pageTotal={totalPages}
        onPageChange={onPageChange}
      />
    </div>
  );
}

function getNestedRecord(
  raw: Record<string, unknown>,
  key: string
): Record<string, unknown> | undefined {
  const value = raw[key];
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function getAdvisorListRoot(raw: unknown): unknown[] {
  if (!raw || typeof raw !== "object") return [];
  const root = raw as Record<string, unknown>;
  const result1 = getNestedRecord(root, "result1");
  const advisorsCompanies = getNestedRecord(root, "Advisors_companies");
  return extractArray(
    root.items
      ? { items: root.items }
      : result1?.items
      ? { items: result1.items }
      : advisorsCompanies?.items
      ? { items: advisorsCompanies.items }
      : raw
  );
}

function getAdvisorPaginationNumber(
  raw: unknown,
  key: string
): number | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const root = raw as Record<string, unknown>;
  const result1 = getNestedRecord(root, "result1");
  const advisorsCompanies = getNestedRecord(root, "Advisors_companies");
  const value = root[key] ?? result1?.[key] ?? advisorsCompanies?.[key];
  if (typeof value === "number") return value;
  if (typeof value === "string" && value.trim() !== "") return Number(value);
  return undefined;
}

function mapAdvisorEntities(raw: unknown): AdvisorEntity[] {
  const arr = getAdvisorListRoot(raw);
  return arr
    .map((item) => {
      const obj = (item || {}) as Record<string, unknown>;
      const name = toStringSafe(getFirstMatchingValue(obj, ["name", "advisor", "Advisor"]));
      if (!name) return null;

      const rawLogo = toStringSafe(
        getFirstMatchingValue(obj, ["linkedin_logo", "Linkedin_Logo", "logo_url"]) || ""
      );
      const logoUrl = resolveCompanyLogoSrc(rawLogo) ?? "";

      const sectorsValue = getFirstMatchingValue(obj, [
        "sectors",
        "target_sectors",
        "Target_Sectors",
      ]);
      const sectors = parseAdvisorSectors(sectorsValue);
      const sectorsCount =
        getFirstMatchingNumber(obj, ["sectors_count", "sectorsCount"]) ??
        sectors.length;

      const advisedEntitiesValue = getFirstMatchingValue(obj, [
        "advised_entities",
        "advisedEntities",
      ]);
      const advisedEntities = parseAdvisedEntities(advisedEntitiesValue);
      const advisedEntitiesCount =
        getFirstMatchingNumber(obj, [
          "advised_entities_count",
          "advisedEntitiesCount",
        ]) ?? advisedEntities.length;

      return {
        id: getFirstMatchingNumber(obj, ["id", "advisor_id", "company_id"]),
        name,
        country: toStringSafe(getFirstMatchingValue(obj, ["country", "Country"]) || "") || undefined,
        totalDealsAdvised:
          getFirstMatchingNumber(obj, ["events_advised", "events_cnt_sector"]) ?? 0,
        sectors,
        sectorsCount,
        advisedEntities,
        advisedEntitiesCount,
        logoUrl: logoUrl || undefined,
      } as AdvisorEntity;
    })
    .filter(Boolean) as AdvisorEntity[];
}

export function SectorMostActiveTab({
  sectorId,
  sectorImportance,
  activeSubTab,
  setActiveSubTab,
}: {
  sectorId: string;
  sectorImportance?: string;
  activeSubTab: MostActiveSubTabId;
  setActiveSubTab: (id: MostActiveSubTabId) => void;
}) {
  const [strategicsState, setStrategicsState] = useState<MostActivePagedState>(
    MOST_ACTIVE_INITIAL_STATE
  );
  const [peState, setPeState] = useState<MostActivePagedState>(
    MOST_ACTIVE_INITIAL_STATE
  );
  const [vcState, setVcState] = useState<MostActivePagedState>(
    MOST_ACTIVE_INITIAL_STATE
  );
  const [advisorsState, setAdvisorsState] =
    useState<MostActiveAdvisorsPagedState>(MOST_ACTIVE_ADVISORS_INITIAL_STATE);

  const fetchStrategics = useCallback(
    async (page: number) => {
      setStrategicsState((prev) => ({ ...prev, loading: true }));
      try {
        const token =
          typeof window !== "undefined"
            ? localStorage.getItem("asymmetrix_auth_token")
            : null;
        if (!token) {
          setStrategicsState((prev) => ({ ...prev, loading: false }));
          return;
        }

        const sectorIdNum = Number(sectorId);
        if (Number.isNaN(sectorIdNum)) {
          setStrategicsState((prev) => ({ ...prev, loading: false }));
          return;
        }

        const qs = new URLSearchParams();
        qs.set("Sector_id", String(sectorIdNum));
        qs.set("limit", "25");
        qs.set("offset", String((page - 1) * 25));

        const resp = await fetch(
          `${SECTOR_API_BASE}/sectors_strategic_acquirers?${qs.toString()}`,
          {
            method: "GET",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
          }
        );

        if (!resp.ok) {
          setStrategicsState((prev) => ({ ...prev, loading: false }));
          return;
        }

        const data = await resp.json() as {
          items?: unknown[];
          total?: number;
          total_pages?: number;
        };
        const items = extractArray(data);
        setStrategicsState({
          items: mapRankedEntities(items),
          currentPage: page,
          totalPages: data.total_pages ?? 1,
          total: data.total ?? items.length,
          loading: false,
        });
      } catch {
        setStrategicsState((prev) => ({ ...prev, loading: false }));
      }
    },
    [sectorId]
  );

  const fetchPEInvestors = useCallback(
    async (page: number) => {
      setPeState((prev) => ({ ...prev, loading: true }));
      try {
        const token =
          typeof window !== "undefined"
            ? localStorage.getItem("asymmetrix_auth_token")
            : null;
        if (!token) {
          setPeState((prev) => ({ ...prev, loading: false }));
          return;
        }

        const sectorIdNum = Number(sectorId);
        if (Number.isNaN(sectorIdNum)) {
          setPeState((prev) => ({ ...prev, loading: false }));
          return;
        }

        const qs = new URLSearchParams();
        qs.set("Sector_id", String(sectorIdNum));
        qs.set("limit", "25");
        qs.set("offset", String((page - 1) * 25));

        const resp = await fetch(
          `${SECTOR_API_BASE}/sectors_pe_investors?${qs.toString()}`,
          {
            method: "GET",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
          }
        );

        if (!resp.ok) {
          setPeState((prev) => ({ ...prev, loading: false }));
          return;
        }

        const data = await resp.json() as {
          items?: unknown[];
          total?: number;
          total_pages?: number;
        };
        const items = extractArray(data);
        setPeState({
          items: mapRankedEntities(items),
          currentPage: page,
          totalPages: data.total_pages ?? 1,
          total: data.total ?? items.length,
          loading: false,
        });
      } catch {
        setPeState((prev) => ({ ...prev, loading: false }));
      }
    },
    [sectorId]
  );

  const fetchVCInvestors = useCallback(
    async (page: number) => {
      setVcState((prev) => ({ ...prev, loading: true }));
      try {
        const token =
          typeof window !== "undefined"
            ? localStorage.getItem("asymmetrix_auth_token")
            : null;
        if (!token) {
          setVcState((prev) => ({ ...prev, loading: false }));
          return;
        }

        const sectorIdNum = Number(sectorId);
        if (Number.isNaN(sectorIdNum)) {
          setVcState((prev) => ({ ...prev, loading: false }));
          return;
        }

        const qs = new URLSearchParams();
        qs.set("Sector_id", String(sectorIdNum));
        qs.set("limit", "25");
        qs.set("offset", String((page - 1) * 25));

        const resp = await fetch(
          `${SECTOR_API_BASE}/sectors_vc_investors?${qs.toString()}`,
          {
            method: "GET",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
          }
        );

        if (!resp.ok) {
          setVcState((prev) => ({ ...prev, loading: false }));
          return;
        }

        const data = await resp.json() as {
          items?: unknown[];
          total?: number;
          total_pages?: number;
        };
        const items = extractArray(data);
        setVcState({
          items: mapRankedEntities(items),
          currentPage: page,
          totalPages: data.total_pages ?? 1,
          total: data.total ?? items.length,
          loading: false,
        });
      } catch {
        setVcState((prev) => ({ ...prev, loading: false }));
      }
    },
    [sectorId]
  );

  const fetchAdvisors = useCallback(
    async (page: number) => {
      setAdvisorsState((prev) => ({ ...prev, loading: true }));
      try {
        const token =
          typeof window !== "undefined"
            ? localStorage.getItem("asymmetrix_auth_token")
            : null;
        if (!token) {
          setAdvisorsState((prev) => ({ ...prev, loading: false }));
          return;
        }

        const sectorIdNum = Number(sectorId);
        if (Number.isNaN(sectorIdNum)) {
          setAdvisorsState((prev) => ({ ...prev, loading: false }));
          return;
        }

        const isSecondarySector = (sectorImportance || "")
          .toLowerCase()
          .includes("secondary");
        const qs = advisorSearchPayloadToSearchParams({
          ...buildAdvisorSearchPayloadFromClauses([], {
            page,
            perPage: 25,
            portfolioOnly: false,
            primarySectorIds: isSecondarySector ? [] : [sectorIdNum],
            secondarySectorIds: isSecondarySector ? [sectorIdNum] : [],
            endpoint: "sql_advisors_list",
          }),
          include_sectors: true,
        });

        const resp = await fetch(
          `${ADVISORS_API_BASE}/get_all_advisors_list?${qs.toString()}`,
          {
            method: "GET",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
          }
        );

        if (!resp.ok) {
          setAdvisorsState((prev) => ({ ...prev, loading: false }));
          return;
        }

        const data = await resp.json();
        const items = mapAdvisorEntities(data);
        const total = getAdvisorPaginationNumber(data, "itemsTotal") ?? items.length;
        const totalPages =
          getAdvisorPaginationNumber(data, "pageTotal") ??
          (total > 0 ? Math.ceil(total / 25) : 1);

        setAdvisorsState({
          items,
          currentPage: getAdvisorPaginationNumber(data, "curPage") ?? page,
          totalPages: Math.max(1, totalPages),
          total,
          loading: false,
        });
      } catch {
        setAdvisorsState((prev) => ({ ...prev, loading: false }));
      }
    },
    [sectorId, sectorImportance]
  );

  // Fetch on first activation and whenever sectorId changes
  useEffect(() => {
    if (activeSubTab === "strategics") {
      fetchStrategics(1);
    } else if (activeSubTab === "pe") {
      fetchPEInvestors(1);
    } else if (activeSubTab === "venture") {
      fetchVCInvestors(1);
    } else if (activeSubTab === "advisors") {
      fetchAdvisors(1);
    }
  }, [
    activeSubTab,
    sectorId,
    fetchAdvisors,
    fetchPEInvestors,
    fetchStrategics,
    fetchVCInvestors,
  ]);

  const config = MOST_ACTIVE_SUB_TAB_CONFIG[activeSubTab];

  const renderSkeleton = () => (
    <div className="space-y-3 py-2">
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 animate-pulse">
          <div className="w-6 h-4 bg-slate-200 rounded" />
          <div className="w-8 h-8 bg-slate-200 rounded-lg flex-shrink-0" />
          <div className="flex-1 h-4 bg-slate-200 rounded" />
          <div className="w-10 h-8 bg-slate-200 rounded-full" />
          <div className="w-32 h-4 bg-slate-200 rounded" />
          <div className="w-20 h-4 bg-slate-200 rounded" />
        </div>
      ))}
    </div>
  );

  return (
    <div>
      <MostActiveSubTabNav active={activeSubTab} onChange={setActiveSubTab} />

      <div
        style={{
          background: "var(--t-panel)",
          border: `1px solid ${LINE}`,
          borderRadius: R_LG,
          boxShadow: "0 1px 3px rgba(16, 28, 70, 0.06), 0 1px 2px rgba(16, 28, 70, 0.04)",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "13px 16px",
            borderBottom: "1px solid var(--t-hair)",
          }}
        >
          <div>
            <h2 style={{ margin: 0, fontSize: 14.5, fontWeight: 800, color: INK }}>
              {config.title}
            </h2>
            <p style={{ margin: "2px 0 0", fontSize: 12, color: MUTED }}>{config.description}</p>
          </div>
          {((activeSubTab === "strategics" && strategicsState.total > 0) ||
            (activeSubTab === "pe" && peState.total > 0) ||
            (activeSubTab === "venture" && vcState.total > 0) ||
            (activeSubTab === "advisors" && advisorsState.total > 0)) && (
            <span
              style={{
                marginLeft: "auto",
                fontSize: 12.5,
                fontWeight: 700,
                color: MUTED,
                background: "var(--t-paper)",
                borderRadius: 999,
                padding: "2px 8px",
                flexShrink: 0,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {activeSubTab === "strategics"
                ? strategicsState.total
                : activeSubTab === "pe"
                ? peState.total
                : activeSubTab === "venture"
                ? vcState.total
                : advisorsState.total}{" "}
              total
            </span>
          )}
        </div>

        <div className="px-6 py-4">
          {activeSubTab === "strategics" && (
            <>
              {strategicsState.loading ? (
                renderSkeleton()
              ) : (
                <>
                  <MostActiveFullTable
                    items={strategicsState.items}
                    accent="blue"
                    columnOneLabel="Acquirer"
                    mostRecentHeader="Most Recent Acquisition"
                  />
                  <MostActivePagination
                    currentPage={strategicsState.currentPage}
                    totalPages={strategicsState.totalPages}
                    onPageChange={fetchStrategics}
                  />
                </>
              )}
            </>
          )}
          {activeSubTab === "pe" && (
            <>
              {peState.loading ? (
                renderSkeleton()
              ) : (
                <>
                  <MostActiveFullTable
                    items={peState.items}
                    accent="purple"
                    columnOneLabel="Investor"
                    mostRecentHeader="Most Recent Investment"
                  />
                  <MostActivePagination
                    currentPage={peState.currentPage}
                    totalPages={peState.totalPages}
                    onPageChange={fetchPEInvestors}
                  />
                </>
              )}
            </>
          )}
          {activeSubTab === "venture" && (
            <>
              {vcState.loading ? (
                renderSkeleton()
              ) : (
                <>
                  <MostActiveFullTable
                    items={vcState.items}
                    accent="green"
                    columnOneLabel="Investor"
                    mostRecentHeader="Most Recent Investment"
                  />
                  <MostActivePagination
                    currentPage={vcState.currentPage}
                    totalPages={vcState.totalPages}
                    onPageChange={fetchVCInvestors}
                  />
                </>
              )}
            </>
          )}
          {activeSubTab === "advisors" && (
            <>
              {advisorsState.loading ? (
                renderSkeleton()
              ) : (
                <>
                  <AdvisorsFullTable items={advisorsState.items} />
                  <MostActivePagination
                    currentPage={advisorsState.currentPage}
                    totalPages={advisorsState.totalPages}
                    onPageChange={fetchAdvisors}
                  />
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
