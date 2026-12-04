"use client";

import React from "react";
import { ListViewPortfolioBar } from "@/components/portfolio/ListViewPortfolioBar";
import { hasActiveFilters } from "@/lib/savedFilterUtils";

/**
 * Save filters for corporate event lists. Events cannot be followed, so there is no add-to-list;
 * sets are stored under the company entity type and tagged with the page they were made on.
 */
export function CorporateEventsSavedFilters({
  scope,
  filters,
  baseline,
  total,
  onApply,
}: {
  scope: string;
  filters: object | undefined;
  baseline: object;
  total: number;
  onApply: (filters: Record<string, unknown>) => void;
}) {
  return (
    <ListViewPortfolioBar
      entityType="company"
      entityPlural="Corporate events"
      scope={scope}
      canKeepSynced={false}
      allowAddToList={false}
      filters={filters as Record<string, unknown> | undefined}
      hasFilters={hasActiveFilters(
        filters as Record<string, unknown> | undefined,
        baseline as Record<string, unknown>
      )}
      resultCount={total}
      collectIds={async () => []}
      onApplySaved={onApply}
    />
  );
}
