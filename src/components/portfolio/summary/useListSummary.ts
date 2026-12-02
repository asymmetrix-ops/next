"use client";

import { useEffect, useMemo, useState } from "react";
import { fetchListComposition, type ListComposition } from "@/lib/listComposition";
import { SAMPLE_LIST_SUMMARY } from "./sampleData";
import type { ListSummaryData } from "./types";

export type UseListSummaryResult = {
  data: ListSummaryData;
  loading: boolean;
  /** True while parts of `data` (everything but composition) are placeholders. */
  isSample: boolean;
};

const EMPTY_COMPOSITION: ListSummaryData["composition"] = {
  entityType: [],
  ownership: [],
  secondarySectors: [],
};

/**
 * Single seam for list-summary data. Composition is live
 * (`lists/{id}/composition`). The other sections (changes, news, insights,
 * events, deal radar, comps, most-active, alert settings) still return sample
 * data until their endpoints exist — connect each here.
 */
export function useListSummary(listId: number): UseListSummaryResult {
  const [composition, setComposition] = useState<ListComposition | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const ac = new AbortController();
    setComposition(null);
    setLoading(true);
    fetchListComposition(listId, { topSectors: 5, signal: ac.signal })
      .then((c) => {
        if (!ac.signal.aborted) setComposition(c);
      })
      .catch(() => {
        // Leave composition empty rather than showing placeholder numbers.
      })
      .finally(() => {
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
      },
      loading,
      isSample: true,
    }),
    [composition, loading]
  );
}
