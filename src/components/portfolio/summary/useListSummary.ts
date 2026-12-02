"use client";

import { useEffect, useMemo, useState } from "react";
import { fetchListChanges, type ListChanges } from "@/lib/listChanges";
import { fetchListComposition, type ListComposition } from "@/lib/listComposition";
import { SAMPLE_LIST_SUMMARY } from "./sampleData";
import type { ListSummaryData } from "./types";

export type UseListSummaryResult = {
  data: ListSummaryData;
  loading: boolean;
  /** True while parts of `data` (everything but composition/changes) are placeholders. */
  isSample: boolean;
};

const EMPTY_COMPOSITION: ListSummaryData["composition"] = {
  entityType: [],
  ownership: [],
  secondarySectors: [],
};

const EMPTY_CHANGES: ListSummaryData["changes"] = {
  windowLabel: "Last 30 days",
  added: 0,
  removed: 0,
  events: 0,
  news: 0,
  items: [],
};

/**
 * Single seam for list-summary data. Live: composition
 * (`lists/{id}/composition`) and "What changed" (`lists/{id}/summary`).
 * The other sections (news, insights, events, deal radar, comps, most-active,
 * alert settings) still return sample data until their endpoints exist.
 */
export function useListSummary(listId: number): UseListSummaryResult {
  const [composition, setComposition] = useState<ListComposition | null>(null);
  const [changes, setChanges] = useState<ListChanges | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const ac = new AbortController();
    setComposition(null);
    setChanges(null);
    setLoading(true);
    // Failures leave the section empty rather than showing placeholder numbers.
    Promise.allSettled([
      fetchListComposition(listId, { topSectors: 5, signal: ac.signal }).then((c) => {
        if (!ac.signal.aborted) setComposition(c);
      }),
      fetchListChanges(listId, { days: 30, signal: ac.signal }).then((c) => {
        if (!ac.signal.aborted) setChanges(c);
      }),
    ]).then(() => {
      if (!ac.signal.aborted) setLoading(false);
    });
    return () => ac.abort();
  }, [listId]);

  return useMemo(
    () => ({
      data: {
        ...SAMPLE_LIST_SUMMARY,
        composition: composition
          ? {
              entityType: composition.entityType,
              ownership: composition.ownership,
              secondarySectors: composition.secondarySectors,
            }
          : EMPTY_COMPOSITION,
        changes: changes
          ? {
              windowLabel: `Last ${changes.days} days`,
              added: changes.added,
              removed: changes.removed,
              events: changes.events,
              news: changes.news,
              items: changes.items,
            }
          : EMPTY_CHANGES,
      },
      loading,
      isSample: true,
    }),
    [composition, changes, loading]
  );
}
