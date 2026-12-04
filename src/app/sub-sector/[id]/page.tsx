"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import AppShell from "@/components/layout/AppShell";
import Footer from "@/components/Footer";
import { InlineFollowButton } from "@/components/InlineFollowButton";
import { locationsService } from "@/lib/locationsService";
import CompactPagination from "@/components/ui/CompactPagination";
import ProfileSubnav from "@/components/ProfileSubnav";
import { T } from "@/components/redesign/primitives";
import { ContentArticle, InsightsAnalysisResponse } from "@/types/insightsAnalysis";
import { ScopedCompaniesPanel } from "@/components/companies/ScopedCompaniesPanel";
import { ScopedCorporateEventsPanel } from "@/components/corporate-events/ScopedCorporateEventsPanel";
import InsightsAnalysisCard, { INSIGHTS_CARD_GRID_STYLE } from "@/components/InsightsAnalysisCard";
import { useHasTransactionComps } from "@/components/transaction-comps/useHasTransactionComps";
import { TransactionCompsView } from "@/components/transaction-comps/TransactionCompsView";
import { EntityChip } from "@/components/ui/EntityChip";

type PrimarySectorLink = { id: number; sector_name: string };
type RelatedPrimary = { id?: number | null; sector_name?: string | null };

// Primary sectors of a secondary sector, list first with the legacy single field as fallback
function relatedPrimarySectors(found?: {
  related_primary_sector?: RelatedPrimary | null;
  related_primary_sectors?: RelatedPrimary[] | null;
}): PrimarySectorLink[] {
  const many = found?.related_primary_sectors;
  const list =
    Array.isArray(many) && many.length > 0
      ? many
      : found?.related_primary_sector
        ? [found.related_primary_sector]
        : [];
  const out: PrimarySectorLink[] = [];
  for (const sector of list) {
    if (sector?.id == null || !sector.sector_name) continue;
    if (out.some((p) => p.id === sector.id)) continue;
    out.push({ id: sector.id, sector_name: sector.sector_name });
  }
  return out;
}

const TABS = [
  { id: "all", name: "All Companies" },
  { id: "transactions", name: "Transactions" },
  { id: "transaction_comps", name: "Transaction Comps" },
  { id: "insights", name: "Insights & Analysis" },
] as const;

type TabId = (typeof TABS)[number]["id"];

const INSIGHTS_GRID_STYLE = INSIGHTS_CARD_GRID_STYLE;

const SubSectorPage = () => {
  const params = useParams();
  const subSectorId = Number(params.id);
  const searchParams = useSearchParams();
  // Transaction comps tab only appears when comps are tagged to this sub-sector.
  const hasTransactionComps = useHasTransactionComps({ secondarySectorId: subSectorId }) === true;
  const [activeTab, setActiveTab] = useState<TabId>(
    (searchParams?.get("tab") as TabId) || "all"
  );

  // Header lookup: sub-sector name + the primary sectors it is part of
  const [subSectorName, setSubSectorName] = useState<string>("");
  const [primarySectors, setPrimarySectors] = useState<PrimarySectorLink[]>([]);
  const [headerLoaded, setHeaderLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      try {
        const [all, primaries] = await Promise.all([
          locationsService.getAllSecondarySectorsWithPrimary(),
          locationsService
            .getPrimarySectorsOfSecondarySector(subSectorId)
            .catch(() => []),
        ]);
        if (cancelled) return;
        const found = (Array.isArray(all) ? all : []).find(
          (s) => s.id === subSectorId
        );
        setSubSectorName(found?.sector_name || "");
        // Primary sectors from the list when it carries them, otherwise from the lookup
        const fromList = relatedPrimarySectors(found);
        setPrimarySectors(
          fromList.length > 0
            ? fromList
            : relatedPrimarySectors({
                related_primary_sectors: Array.isArray(primaries) ? primaries : [],
              })
        );
      } catch {
        // ignore name fetch failure
      } finally {
        if (!cancelled) setHeaderLoaded(true);
      }
    };
    if (!Number.isNaN(subSectorId)) run();
    return () => {
      cancelled = true;
    };
  }, [subSectorId]);

  // Sync tab in URL
  const setTab = (id: TabId) => {
    setActiveTab(id);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", id);
      window.history.replaceState({}, "", url.toString());
    }
  };

  // -------------------------
  // Insights & Analysis (by sub-sector)
  // -------------------------
  const [articles, setArticles] = useState<ContentArticle[]>([]);
  const [insightsLoading, setInsightsLoading] = useState(false);
  const [insightsError, setInsightsError] = useState<string | null>(null);
  const [insightsPagination, setInsightsPagination] = useState({
    itemsReceived: 0,
    itemsTotal: 0,
    curPage: 1,
    nextPage: null as number | null,
    prevPage: null as number | null,
    offset: 0,
    perPage: 10,
    pageTotal: 0,
  });

  const fetchInsights = useCallback(
    async (page: number = 1) => {
      setInsightsLoading(true);
      setInsightsError(null);
      try {
        const token = localStorage.getItem("asymmetrix_auth_token");
        if (!token) {
          setInsightsError("Authentication required");
          return;
        }
        if (Number.isNaN(subSectorId) || subSectorId <= 0) {
          setInsightsError("Invalid secondary sector id");
          return;
        }
        const params = new URLSearchParams();
        params.append("Offset", String(page));
        params.append("Per_page", String(10));
        params.append("Secondary_sectors_ids", String(subSectorId));
        const url = `https://xdil-abvj-o7rq.e2.xano.io/api:Z3F6JUiu:develop/Get_All_Content_Articles?${params.toString()}`;
        const resp = await fetch(url, {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        });
        if (!resp.ok) throw new Error(`HTTP error ${resp.status}`);
        const data: InsightsAnalysisResponse = await resp.json();
        setArticles(data.items || []);
        setInsightsPagination({
          itemsReceived: data.itemsReceived,
          itemsTotal: data.itemsTotal,
          curPage: data.curPage,
          nextPage: data.nextPage,
          prevPage: data.prevPage,
          offset: data.offset,
          perPage: 10,
          pageTotal: data.pageTotal,
        });
      } catch (e) {
        setInsightsError(
          e instanceof Error ? e.message : "Failed to fetch insights"
        );
      } finally {
        setInsightsLoading(false);
      }
    },
    [subSectorId]
  );

  useEffect(() => {
    if (activeTab === "insights") fetchInsights(1);
  }, [activeTab, fetchInsights]);

  const hasValidId = !Number.isNaN(subSectorId) && subSectorId > 0;

  return (
    <AppShell>
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          minHeight: "100%",
          background: T.paper,
        }}
      >
        {/* Header */}
        <div
          style={{
            background: T.panel,
            padding: "18px 20px 16px",
          }}
        >
          <div style={{ fontSize: 12.5, color: T.muted, marginBottom: 8 }}>
            <a
              href="/sub-sectors"
              style={{
                fontWeight: 600,
                color: T.azure,
                textDecoration: "none",
              }}
            >
              Secondary Sector
            </a>
            {" / "}
            {headerLoaded ? subSectorName || "Secondary Sector" : "…"}
          </div>

          <div style={{ display: "flex", alignItems: "flex-start", gap: 18 }}>
            <div>
              <h1
                style={{
                  margin: 0,
                  fontSize: 30,
                  fontWeight: 800,
                  letterSpacing: "-0.028em",
                  color: T.ink,
                  lineHeight: 1.1,
                }}
              >
                {headerLoaded ? (
                  subSectorName || "Secondary Sector"
                ) : (
                  <span
                    style={{
                      display: "inline-block",
                      height: 28,
                      width: 260,
                      background: T.hair,
                      borderRadius: 6,
                    }}
                  />
                )}
              </h1>
              {/* Part of */}
              {primarySectors.length > 0 && (
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    gap: 6,
                    marginTop: 10,
                    fontSize: 12.5,
                    color: T.muted,
                  }}
                >
                  <span style={{ fontWeight: 600 }}>Part of:</span>
                  {primarySectors.map((sector, i) => (
                    <span
                      key={sector.id}
                      style={{ display: "inline-flex", alignItems: "center" }}
                    >
                      <EntityChip
                        kind="sector"
                        href={`/sector/${sector.id}`}
                        title="Open sector page"
                        label={sector.sector_name}
                      />
                      {i < primarySectors.length - 1 && <span aria-hidden>,</span>}
                    </span>
                  ))}
                </div>
              )}
            </div>
            <div
              style={{
                marginLeft: "auto",
                display: "flex",
                alignItems: "center",
                gap: 8,
                flexShrink: 0,
              }}
            >
              {hasValidId && (
                <div
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    height: 36,
                    padding: "0 10px 0 14px",
                    borderRadius: 999,
                    border: `1px solid ${T.divider}`,
                    background: T.panel,
                  }}
                >
                  <InlineFollowButton
                    followKey="followed_sectors"
                    entityId={subSectorId}
                    label={subSectorName || "Secondary Sector"}
                    showLabel
                    icon="star"
                  />
                </div>
              )}
            </div>
          </div>
        </div>

        <div style={{ padding: "0 20px", background: T.panel }}>
          <ProfileSubnav
            sticky
            tabs={TABS.filter((tab) => tab.id !== "transaction_comps" || hasTransactionComps).map((tab) => ({ id: tab.id, label: tab.name }))}
            activeTab={activeTab}
            onChange={(id) => setTab(id as TabId)}
          />
        </div>

        <main style={{ flex: 1, padding: "18px 20px 40px" }}>
          {activeTab === "all" && hasValidId && (
            <ScopedCompaniesPanel secondarySectorId={subSectorId} embedded showListBar />
          )}

          {activeTab === "transactions" && hasValidId && (
            <ScopedCorporateEventsPanel
              secondarySectorId={subSectorId}
              embedded
            />
          )}

          {activeTab === "transaction_comps" && hasTransactionComps && hasValidId && (
            <TransactionCompsView embedded secondarySectorId={subSectorId} />
          )}

          {activeTab === "insights" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div
                style={{
                  background: T.panel,
                  border: `1px solid ${T.divider}`,
                  borderRadius: T.rLg,
                  boxShadow:
                    "0 1px 3px rgba(16, 28, 70, 0.06), 0 1px 2px rgba(16, 28, 70, 0.04)",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    padding: "13px 16px",
                    borderBottom: `1px solid ${T.hair}`,
                  }}
                >
                  <h2
                    style={{
                      margin: 0,
                      fontSize: 14.5,
                      fontWeight: 800,
                      color: T.ink,
                    }}
                  >
                    Insights &amp; Analysis
                  </h2>
                </div>
                <div style={{ padding: 16 }}>
                  {insightsLoading ? (
                    <div
                      style={{
                        padding: "40px 0",
                        textAlign: "center",
                        color: T.muted,
                        fontSize: 13.5,
                      }}
                    >
                      Loading articles...
                    </div>
                  ) : insightsError ? (
                    <div
                      style={{
                        padding: "16px 0",
                        textAlign: "center",
                        color: T.coral,
                        fontSize: 13.5,
                      }}
                    >
                      {insightsError}
                    </div>
                  ) : articles.length === 0 ? (
                    <div
                      style={{
                        padding: "40px 0",
                        textAlign: "center",
                        color: T.muted,
                        fontSize: 13.5,
                      }}
                    >
                      No articles found.
                    </div>
                  ) : (
                    <div style={INSIGHTS_GRID_STYLE}>
                      {articles.map((article) => (
                        <InsightsAnalysisCard key={article.id} article={article} />
                      ))}
                    </div>
                  )}
                </div>
              </div>
              {insightsPagination.pageTotal > 1 && (
                <div
                  style={{
                    display: "flex",
                    justifyContent: "center",
                    alignItems: "center",
                  }}
                >
                  <CompactPagination
                    curPage={insightsPagination.curPage}
                    pageTotal={insightsPagination.pageTotal}
                    onPageChange={(page) => fetchInsights(page)}
                  />
                </div>
              )}
            </div>
          )}
        </main>
        <Footer />
      </div>
    </AppShell>
  );
};

export default SubSectorPage;
