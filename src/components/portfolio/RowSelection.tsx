"use client";

import React, { useCallback, useEffect, useState } from "react";
import { BulkPortfolioActionToolbar } from "@/components/search/BulkPortfolioActionToolbar";
import type { PortfolioEntityType } from "@/lib/portfolioEntity";

/** Row selection for small fixed lists (profile cards); cleared whenever `resetKey` changes. */
export function useRowSelection(resetKey: unknown) {
  const [selected, setSelected] = useState<Set<number>>(new Set());
  useEffect(() => {
    setSelected(new Set());
  }, [resetKey]);
  const toggle = useCallback((id: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);
  const clear = useCallback(() => setSelected(new Set()), []);
  return { selected, toggle, clear };
}

export function RowCheckbox({
  id,
  label,
  selected,
  onToggle,
}: {
  id: number | null | undefined;
  label: string;
  selected: boolean;
  onToggle: (id: number) => void;
}) {
  const n = Number(id);
  if (!Number.isFinite(n) || n <= 0) return null;
  return (
    <input
      type="checkbox"
      aria-label={`Select ${label}`}
      checked={selected}
      onChange={() => onToggle(n)}
      style={{ flexShrink: 0 }}
    />
  );
}

/** Follow / add-to-list bar for the selected rows; renders nothing until something is selected. */
export function RowSelectionBar({
  entityType,
  selected,
  onClear,
}: {
  entityType: PortfolioEntityType;
  selected: Set<number>;
  onClear: () => void;
}) {
  if (selected.size === 0) return null;
  return (
    <div style={{ padding: "8px 16px" }}>
      <BulkPortfolioActionToolbar
        entityType={entityType}
        entityIds={Array.from(selected)}
        onClearSelection={onClear}
      />
    </div>
  );
}
