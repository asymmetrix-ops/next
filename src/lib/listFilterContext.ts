import { useSyncExternalStore } from "react";
import type { PortfolioEntityType } from "@/lib/portfolioEntity";

/** What the list view on the current page is filtered by; read by the row-selection toolbar. */
export type ListFilterContext = {
  entityType: PortfolioEntityType;
  entityPlural: string;
  filters: Record<string, unknown>;
  hasFilters: boolean;
  /** Results the filters return, all pages. */
  resultCount: number;
  canKeepSynced: boolean;
};

let current: ListFilterContext | null = null;
const listeners = new Set<() => void>();

export function setListFilterContext(next: ListFilterContext | null) {
  current = next;
  listeners.forEach((l) => l());
}

export function clearListFilterContext(entityType: PortfolioEntityType) {
  if (current?.entityType === entityType) setListFilterContext(null);
}

export function useListFilterContext(
  entityType: PortfolioEntityType
): ListFilterContext | null {
  const ctx = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => current,
    () => null
  );
  return ctx && ctx.entityType === entityType ? ctx : null;
}
