"use client";

import React from "react";
import { ListAlertsPopover } from "./ListAlertsPopover";
import {
  ListCompsTab,
  ListDealRadarTab,
  ListEventsTab,
  ListInsightsTab,
  ListNewsTab,
} from "./ListFeedTabs";
import { ListSummaryTab } from "./ListSummaryTab";
import { useListSummary } from "./useListSummary";
import type { ListSubTab } from "./types";

type Props = {
  listId: number;
  listName: string;
  entityCount: number;
  subTab: ListSubTab;
  onSubTabChange: (tab: ListSubTab) => void;
  /** Real entities experience (follow search + per-type tables). */
  entitiesSlot: React.ReactNode;
};

export function ListDetail({ listId, listName, entityCount, subTab, onSubTabChange, entitiesSlot }: Props) {
  const { data, isSample, loading } = useListSummary(listId);

  const tabs: { id: ListSubTab; label: string; count?: number | string; accent?: boolean }[] = [
    { id: "summary", label: "Summary" },
    { id: "entities", label: "Entities", count: entityCount },
    { id: "news", label: "News", count: data.news.newCount > 0 ? `${data.news.newCount} new` : data.news.total, accent: data.news.newCount > 0 },
    { id: "insights", label: "Insights & Analysis", count: data.insights.total },
    { id: "dealRadar", label: "Deal Radar", count: data.dealRadar.total },
    { id: "events", label: "Corporate Events", count: data.events.total },
    { id: "comps", label: "Transaction Comps", count: data.comps.total },
  ];

  const go = (tab: ListSubTab) => {
    onSubTabChange(tab);
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <>
      <div className="lhead">
        <div className="lt">
          <div>
            <h2>{listName}</h2>
            <div className="meta">
              {data.linkedToFilters && <span className="tag lk">Linked to filters</span>}
              {data.filters.map((f) => (
                <span className="fchip" key={f.label}>
                  <i>{f.label}</i>
                  {f.value}
                </span>
              ))}
              <span>
                · {entityCount} {entityCount === 1 ? "entity" : "entities"}
                {data.manualCount > 0 ? ` · ${data.manualCount} added manually` : ""} · {data.updatedLabel}
              </span>
              {isSample && (
                <span className="sample-note" title="Summary endpoints are not connected yet; figures below are placeholders.">
                  Sample data
                </span>
              )}
            </div>
          </div>
          <div className="acts">
            <ListAlertsPopover listName={listName} initial={data.alerts} />
            <button type="button" className="lp-btn lp-btn-ghost lp-btn-sm" disabled title="Coming soon">
              Edit filters
            </button>
            <button type="button" className="lp-btn lp-btn-ghost lp-btn-sm" disabled title="Coming soon">
              Export
            </button>
          </div>
        </div>
        <div className="stabs" role="tablist">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={subTab === t.id}
              className={subTab === t.id ? "on" : ""}
              onClick={() => go(t.id)}
            >
              {t.label}
              {t.count !== undefined && <i className={t.accent ? "nw" : ""}>{t.count}</i>}
            </button>
          ))}
        </div>
      </div>

      <div className="body">
        {subTab === "summary" && <ListSummaryTab data={data} entityCount={entityCount} compositionLoading={loading} onGo={go} />}
        {subTab === "entities" && entitiesSlot}
        {subTab === "news" && <ListNewsTab data={data} />}
        {subTab === "insights" && <ListInsightsTab data={data} />}
        {subTab === "dealRadar" && <ListDealRadarTab data={data} />}
        {subTab === "events" && <ListEventsTab data={data} />}
        {subTab === "comps" && <ListCompsTab data={data} />}
      </div>
    </>
  );
}
