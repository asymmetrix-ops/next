"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "react-hot-toast";
import { listSavedFilters, type SavedFilter } from "@/lib/savedFilters";
import { stashFiltersForListView } from "@/lib/openListFilters";
import { scopeOf, withoutScope } from "@/components/portfolio/ListViewPortfolioBar";
import { scopeTarget } from "@/lib/savedFilterScope";

/** My Portfolio: every saved filter set, reopened on the page it was made on. */
export function SavedFiltersSection() {
  const router = useRouter();
  const [items, setItems] = useState<SavedFilter[] | null>(null);

  useEffect(() => {
    let alive = true;
    listSavedFilters()
      .then((all) => alive && setItems(all))
      .catch(() => alive && setItems([]));
    return () => {
      alive = false;
    };
  }, []);

  if (!items || items.length === 0) return null;

  const open = (f: SavedFilter) => {
    const scope = scopeOf(f.filters);
    const target = scopeTarget(f.entity_type, scope);
    if (!target) {
      toast.error("This filter set cannot be reopened.");
      return;
    }
    stashFiltersForListView(
      f.entity_type,
      withoutScope((f.filters ?? {}) as Record<string, unknown>),
      scope
    );
    router.push(target.href);
  };

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
      <h2 className="text-lg font-semibold text-gray-900 mb-3">Saved filters</h2>
      <ul className="divide-y divide-gray-100">
        {items.map((f) => {
          const target = scopeTarget(f.entity_type, scopeOf(f.filters));
          return (
            <li key={f.id} className="flex items-center justify-between gap-3 py-2">
              <div className="min-w-0">
                <div className="truncate text-sm font-medium text-gray-900">
                  {f.name}
                </div>
                <div className="text-xs text-gray-500">
                  {f.entity_type} · {target?.label ?? "Unavailable"}
                </div>
              </div>
              <button
                type="button"
                disabled={!target}
                onClick={() => open(f)}
                className="shrink-0 rounded-full border border-gray-300 px-3 py-1 text-xs text-gray-700 hover:bg-gray-50 disabled:opacity-50"
              >
                Open
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
