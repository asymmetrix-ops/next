"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "react-hot-toast";
import { fetchListChanges, type ListChanges } from "@/lib/listChanges";
import { fetchListComposition, type ListComposition } from "@/lib/listComposition";
import {
  fetchListAlerts,
  fetchListComps,
  fetchListDealRadar,
  fetchListEvents,
  fetchListInsights,
  fetchListMostActive,
  fetchListNews,
  saveListAlerts,
} from "@/lib/listFeeds";
import { fetchListSources } from "@/lib/listSources";
import { describeFilterChips } from "@/lib/savedFilterUtils";
import type { ListAlertSettings, ListFilterChip, ListSummaryData } from "./types";

export type UseListSummaryResult = {
  data: ListSummaryData;
  /** Composition + "What changed" still loading. */
  loading: boolean;
  /** Persist one or more alert toggles (optimistic, reverts on failure). */
  updateAlerts: (patch: Partial<ListAlertSettings>) => void;
  alertsLoaded: boolean;
};

const DEFAULT_ALERTS: ListAlertSettings = {
  notify: true,
  newEntity: true,
  news: true,
  insights: true,
  events: true,
  inApp: true,
  dailyDigest: false,
};

type Section<T> = { data: T; loading: boolean };

/** Runs `fetcher` for the list; failures leave `empty` (never placeholder data). */
function useSection<T>(
  listId: number,
  fetcher: (signal: AbortSignal) => Promise<T>,
  empty: T
): Section<T> {
  const [state, setState] = useState<Section<T>>({ data: empty, loading: true });
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  useEffect(() => {
    const ac = new AbortController();
    setState({ data: empty, loading: true });
    fetcherRef
      .current(ac.signal)
      .then((data) => {
        if (!ac.signal.aborted) setState({ data, loading: false });
      })
      .catch(() => {
        if (!ac.signal.aborted) setState({ data: empty, loading: false });
      });
    return () => ac.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listId]);

  return state;
}

const EMPTY_NEWS = { items: [], total: 0, newCount: 0 };
const EMPTY_INSIGHTS = { items: [], total: 0 };
const EMPTY_EVENTS = { items: [], total: 0 };
const EMPTY_COMPS = { items: [], total: 0, currencySymbol: "£" };
const EMPTY_RADAR = { items: [], total: 0 };
const EMPTY_PARTIES: never[] = [];
const EMPTY_COMPOSITION: ListComposition = { total: 0, entityType: [], ownership: [], secondarySectors: [] };

type Header = {
  linkedToFilters: boolean;
  filters: ListFilterChip[];
  manualCount: number;
  updatedLabel: string;
};
const EMPTY_HEADER: Header = { linkedToFilters: false, filters: [], manualCount: 0, updatedLabel: "" };

async function loadHeader(listId: number): Promise<Header> {
  const info = await fetchListSources(listId);
  const chips: string[] = [];
  let manual = 0;
  for (const s of info.sources) {
    if (s.kind === "filters") chips.push(...describeFilterChips(s.filters, 6));
    else manual += s.added || 0;
  }
  const last = info.lastSyncedAt ? new Date(info.lastSyncedAt) : null;
  return {
    linkedToFilters: info.keepSynced,
    filters: Array.from(new Set(chips))
      .slice(0, 6)
      .map((value) => ({ label: "", value })),
    manualCount: manual,
    updatedLabel:
      last && !Number.isNaN(last.getTime())
        ? `Updated ${last.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`
        : "",
  };
}

/**
 * Every section of the list overview is loaded from its own endpoint; a failed
 * section shows its empty state. Composition and "What changed" gate `loading`.
 */
export function useListSummary(listId: number): UseListSummaryResult {
  const changes = useSection<ListChanges | null>(listId, (s) => fetchListChanges(listId, { days: 30, signal: s }), null);
  const composition = useSection(listId, (s) => fetchListComposition(listId, { topSectors: 5, signal: s }), EMPTY_COMPOSITION);
  const header = useSection(listId, () => loadHeader(listId), EMPTY_HEADER);
  const news = useSection(listId, (s) => fetchListNews(listId, { perPage: 20, signal: s }), EMPTY_NEWS);
  const insights = useSection(listId, (s) => fetchListInsights(listId, { perPage: 20, signal: s }), EMPTY_INSIGHTS);
  const events = useSection(listId, (s) => fetchListEvents(listId, { perPage: 20, signal: s }), EMPTY_EVENTS);
  const comps = useSection(listId, (s) => fetchListComps(listId, { perPage: 20, signal: s }), EMPTY_COMPS);
  const radar = useSection(listId, (s) => fetchListDealRadar(listId, { limit: 25, signal: s }), EMPTY_RADAR);
  const investors = useSection(listId, (s) => fetchListMostActive(listId, "investors", { signal: s }), EMPTY_PARTIES);
  const advisors = useSection(listId, (s) => fetchListMostActive(listId, "advisors", { signal: s }), EMPTY_PARTIES);

  // ── alerts ──
  const [alerts, setAlerts] = useState<ListAlertSettings>(DEFAULT_ALERTS);
  const [alertsLoaded, setAlertsLoaded] = useState(false);
  useEffect(() => {
    const ac = new AbortController();
    setAlertsLoaded(false);
    setAlerts(DEFAULT_ALERTS);
    fetchListAlerts(listId, ac.signal)
      .then((a) => {
        if (ac.signal.aborted) return;
        setAlerts(a);
        setAlertsLoaded(true);
      })
      .catch(() => {
        if (!ac.signal.aborted) setAlertsLoaded(true);
      });
    return () => ac.abort();
  }, [listId]);

  const alertsRef = useRef(alerts);
  alertsRef.current = alerts;
  const updateAlerts = useCallback(
    (patch: Partial<ListAlertSettings>) => {
      const previous = alertsRef.current;
      const next = { ...previous, ...patch };
      setAlerts(next);
      saveListAlerts(listId, patch, next)
        .then((saved) => setAlerts(saved))
        .catch(() => {
          setAlerts(previous);
          toast.error("Could not save alert settings");
        });
    },
    [listId]
  );

  const c = changes.data;
  const data = useMemo<ListSummaryData>(
    () => ({
      linkedToFilters: header.data.linkedToFilters,
      filters: header.data.filters,
      manualCount: header.data.manualCount,
      updatedLabel: header.data.updatedLabel,
      changes: {
        windowLabel: `Last ${c?.days ?? 30} days`,
        added: c?.added ?? 0,
        removed: c?.removed ?? 0,
        events: c?.events ?? 0,
        news: c?.news ?? 0,
        items: c?.items ?? [],
      },
      news: {
        items: news.data.items,
        // The feed's own numbers win once loaded; the summary totals fill the badge until then.
        total: news.loading ? c?.newsTotal ?? 0 : news.data.total,
        newCount: news.loading ? c?.newsNew ?? 0 : news.data.newCount,
        loading: news.loading,
      },
      insights: {
        items: insights.data.items,
        total: insights.loading ? c?.insightsTotal ?? 0 : insights.data.total,
        loading: insights.loading,
      },
      events: {
        items: events.data.items,
        total: events.loading ? c?.eventsTotal ?? 0 : events.data.total,
        windowLabel: "Last 12 months",
        loading: events.loading,
      },
      dealRadar: {
        items: radar.data.items,
        total: radar.loading ? c?.dealRadarTotal ?? 0 : radar.data.total,
        loading: radar.loading,
      },
      comps: {
        items: comps.data.items,
        total: comps.loading ? c?.compsTotal ?? 0 : comps.data.total,
        currencySymbol: comps.data.currencySymbol,
        loading: comps.loading,
      },
      composition: {
        entityType: composition.data.entityType,
        ownership: composition.data.ownership,
        secondarySectors: composition.data.secondarySectors,
      },
      mostActive: {
        investors: investors.data,
        advisors: advisors.data,
        loading: investors.loading || advisors.loading,
      },
      alerts,
    }),
    [c, header, news, insights, events, radar, comps, composition, investors, advisors, alerts]
  );

  return {
    data,
    loading: changes.loading || composition.loading,
    updateAlerts,
    alertsLoaded,
  };
}
