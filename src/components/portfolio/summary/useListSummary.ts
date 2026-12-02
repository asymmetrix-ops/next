"use client";

import { useMemo } from "react";
import { SAMPLE_LIST_SUMMARY } from "./sampleData";
import type { ListSummaryData } from "./types";

export type UseListSummaryResult = {
  data: ListSummaryData;
  loading: boolean;
  /** True while `data` is placeholder content rather than API data. */
  isSample: boolean;
};

/**
 * Single seam for list-summary data. The summary endpoints (changes, news,
 * insights, events, deal radar, comps, composition, alert settings) are not
 * available yet, so this returns sample data. When they land, fetch by
 * `listId` here and return `isSample: false`; components need no changes.
 */
export function useListSummary(listId: number): UseListSummaryResult {
  return useMemo(
    () => ({ data: SAMPLE_LIST_SUMMARY, loading: false, isSample: true }),
    // listId is intentionally a dependency so a real fetch can key off it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [listId]
  );
}
