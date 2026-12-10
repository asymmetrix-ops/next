"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "react-hot-toast";
import {
  bulkAddEntitiesToPortfolio,
  type BulkPortfolioAction,
  type BulkProgress,
} from "@/lib/bulkPortfolioAdd";
import type { PortfolioEntityType } from "@/lib/portfolioEntity";
import { fetchUserListsFromXano } from "@/lib/userLists";
import { createSavedFilter } from "@/lib/savedFilters";
import { usePortfolioStore } from "@/store/portfolioStore";

type ListOption = { id: number; label: string };

type ActionMode = "follow" | "existing_lists" | "new_list";

type BulkAddToPortfolioModalProps = {
  isOpen: boolean;
  onClose: () => void;
  /** Hand-picked ids. Ignored when `resolveEntityIds` is given. */
  companyIds?: number[];
  /** Entity kind being added; defaults to companies. */
  entityType?: PortfolioEntityType;
  /** Resolve ids lazily, e.g. every result of the active filters (all pages). */
  resolveEntityIds?: () => Promise<number[]>;
  /** Number shown in the header when ids are resolved lazily. */
  resultCount?: number;
  /** Saved filters this action came from; the new list is linked to them. */
  savedFilterId?: number | null;
  /** Filters the resolved ids came from; stored on the list as its source. */
  filtersSource?: { name?: string | null; filters: Record<string, unknown> };
  /**
   * When given (company lists only), "Create new list" offers "Keep this list
   * updated". It must save the current filters and return the saved filter id.
   */
  /** Show "Keep this list updated" (the filters are sent once, with the list). */
  canKeepSynced?: boolean;
  /** True when the results come from applied filters: a new list then always saves them. */
  hasFilters?: boolean;
  onComplete?: () => void;
};

/** Ask for confirmation above this many entities. Limit to be confirmed by Piero. */
const LARGE_RESULT_THRESHOLD = 1000;

const ENTITY_LABELS: Record<PortfolioEntityType, [string, string]> = {
  company: ["company", "companies"],
  investor: ["investor", "investors"],
  advisor: ["advisor", "advisors"],
  individual: ["individual", "individuals"],
  sector: ["sector", "sectors"],
};

export function BulkAddToPortfolioModal({
  isOpen,
  onClose,
  companyIds = [],
  entityType = "company",
  resolveEntityIds,
  resultCount,
  savedFilterId,
  filtersSource,
  canKeepSynced,
  hasFilters,
  onComplete,
}: BulkAddToPortfolioModalProps) {
  const fetchPortfolio = usePortfolioStore((s) => s.fetchPortfolio);

  const [mode, setMode] = useState<ActionMode>("follow");
  const [lists, setLists] = useState<ListOption[]>([]);
  const [listsLoading, setListsLoading] = useState(false);
  const [selectedListIds, setSelectedListIds] = useState<number[]>([]);
  const [newListName, setNewListName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [progress, setProgress] = useState<BulkProgress | null>(null);

  const [keepSynced, setKeepSynced] = useState(false);
  const [confirmLarge, setConfirmLarge] = useState(false);
  const [pendingIds, setPendingIds] = useState<number[]>([]);
  const count = resolveEntityIds ? resultCount ?? 0 : companyIds.length;
  const [singular, plural] = ENTITY_LABELS[entityType];

  useEffect(() => {
    if (!isOpen) return;
    setMode("follow");
    setSelectedListIds([]);
    setNewListName("");
    setProgress(null);
    setSubmitting(false);
    setConfirmLarge(false);
    // A list built from the current filters is a smart list unless the user opts out.
    setKeepSynced(Boolean(canKeepSynced && resolveEntityIds && filtersSource));

    setListsLoading(true);
    fetchUserListsFromXano()
      .then((raw) => {
        const arr = Array.isArray(raw) ? raw : [];
        setLists(
          (arr as Record<string, unknown>[])
            .map((item) => {
              const id = Number(item.id);
              const label =
                (typeof item.portfolio_label === "string" &&
                  item.portfolio_label.trim()) ||
                (typeof item.list_name === "string" && item.list_name.trim()) ||
                `List ${id}`;
              return { id, label };
            })
            .filter((item) => Number.isFinite(item.id) && item.id > 0)
        );
      })
      .catch(() => setLists([]))
      .finally(() => setListsLoading(false));
  }, [isOpen]);

  const selectedListLabels = useMemo(
    () =>
      lists
        .filter((list) => selectedListIds.includes(list.id))
        .map((list) => list.label),
    [lists, selectedListIds]
  );

  const toggleList = useCallback((listId: number) => {
    setSelectedListIds((prev) =>
      prev.includes(listId) ? prev.filter((id) => id !== listId) : [...prev, listId]
    );
  }, []);

  const canSubmit =
    !submitting &&
    (count > 0 || Boolean(resolveEntityIds)) &&
    (mode === "follow" ||
      (mode === "existing_lists" && selectedListIds.length > 0) ||
      (mode === "new_list" && newListName.trim().length > 0));

  const handleSubmit = async () => {
    if (!canSubmit) return;

    const token =
      typeof window !== "undefined"
        ? localStorage.getItem("asymmetrix_auth_token")
        : null;
    if (!token) {
      toast.error("Please sign in to add companies to your portfolio.");
      return;
    }

    let action: BulkPortfolioAction;
    if (mode === "follow") {
      action = { mode: "follow" };
    } else if (mode === "existing_lists") {
      action = { mode: "lists", listIds: selectedListIds };
    } else {
      action = { mode: "new_list", name: newListName.trim() };
    }

    setSubmitting(true);
    setProgress({ total: 0, done: 0, success: 0, failed: 0 });

    try {
      const ids = resolveEntityIds ? await resolveEntityIds() : companyIds;
      const total = ids.length;

      if (!confirmLarge && total > LARGE_RESULT_THRESHOLD) {
        setPendingIds(ids);
        setConfirmLarge(true);
        setSubmitting(false);
        return;
      }

      await runAdd(ids, action);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : `Failed to add ${plural}.`);
    } finally {
      setSubmitting(false);
    }
  };

  const runAdd = async (ids: number[], action: BulkPortfolioAction) => {
    setSubmitting(true);
    try {
      const wantsSync =
        keepSynced &&
        action.mode === "new_list" &&
        Boolean(canKeepSynced) &&
        Boolean(filtersSource);
      // A new list built from filtered results always saves those filters first and links to them
      // (keep_synced only when the user keeps the checkbox on).
      const capturesFilters =
        action.mode === "new_list" &&
        Boolean(resolveEntityIds) &&
        Boolean(filtersSource) &&
        (hasFilters ?? true);
      let linkedFilterId = savedFilterId ?? null;
      // Snapshot now so the same payload goes to both the filter row and the create-list call.
      const filtersSnapshot =
        capturesFilters && filtersSource
          ? (JSON.parse(JSON.stringify(filtersSource.filters ?? {})) as Record<string, unknown>)
          : undefined;
      if (capturesFilters && filtersSource) {
        const savedFilter = await createSavedFilter({
          entityType,
          name:
            filtersSource.name?.trim() ||
            (action.mode === "new_list" ? action.name : plural),
          filters: filtersSnapshot,
          source: "list",
        });
        if (!savedFilter?.id) throw new Error("Could not save the filters for this list.");
        linkedFilterId = savedFilter.id;
      }
      const result = await bulkAddEntitiesToPortfolio(
        entityType,
        ids,
        action,
        setProgress,
        {
          savedFilterId: linkedFilterId,
          keepSynced: wantsSync,
          filters: filtersSnapshot,
          source:
            resolveEntityIds && filtersSource
              ? {
                  ...filtersSource,
                  filters: filtersSnapshot ?? filtersSource.filters,
                  savedFilterId: linkedFilterId,
                }
              : undefined,
        }
      );

      await fetchPortfolio();

      if (result.failed > 0 && result.success === 0) {
        toast.error(`Failed to add ${plural}. Please try again.`);
        return;
      }

      const word = result.added === 1 ? singular : plural;
      const destination =
        mode === "follow"
          ? "My Portfolio"
          : result.listName ||
            (mode === "new_list"
              ? `"${newListName.trim()}"`
              : selectedListLabels.join(", "));
      const verb = mode === "follow" ? "followed" : "added to";
      const dupes =
        result.skipped > 0
          ? `, ${result.skipped.toLocaleString()} ${
              result.skipped === 1 ? "was" : "were"
            } already there`
          : "";
      const message =
        mode === "follow"
          ? `${result.added.toLocaleString()} ${word} followed${dupes}`
          : `${result.added.toLocaleString()} ${word} ${verb} ${destination}${dupes}`;

      toast.success(
        <span>
          {message}.{" "}
          <a
            href="/my-portfolio"
            className="underline font-medium"
            onClick={() => toast.dismiss()}
          >
            View in My Portfolio
          </a>
        </span>,
        { duration: 8000 }
      );

      onComplete?.();
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : `Failed to add ${plural}.`);
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm"
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <div
        className="bg-white rounded-xl shadow-2xl max-w-lg w-full p-6 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-lg font-semibold text-gray-900 mb-1">
          Add to portfolio
        </h2>
        <p className="text-sm text-gray-600 mb-5">
          {resolveEntityIds
            ? `${count.toLocaleString()} ${count === 1 ? singular : plural} in the current results`
            : `${count.toLocaleString()} ${count === 1 ? singular : plural} selected`}
        </p>

        <div className="space-y-3 mb-6">
          <label className="flex items-start gap-3 p-3 border border-gray-200 rounded-lg cursor-pointer hover:bg-gray-50">
            <input
              type="radio"
              name="bulk_action"
              checked={mode === "follow"}
              onChange={() => setMode("follow")}
              disabled={submitting}
              className="mt-0.5"
            />
            <div>
              <p className="text-sm font-medium text-gray-900">Follow all</p>
              <p className="text-xs text-gray-500 mt-0.5">
                Follow every {singular} here. Already followed ones are skipped.
              </p>
            </div>
          </label>

          <label className="flex items-start gap-3 p-3 border border-gray-200 rounded-lg cursor-pointer hover:bg-gray-50">
            <input
              type="radio"
              name="bulk_action"
              checked={mode === "existing_lists"}
              onChange={() => setMode("existing_lists")}
              disabled={submitting}
              className="mt-0.5"
            />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-900">
                Add to existing list
              </p>
              <p className="text-xs text-gray-500 mt-0.5">
                Choose one or more lists.
              </p>
              {mode === "existing_lists" && (
                <div className="mt-3 border border-gray-100 rounded-lg p-2 bg-gray-50 max-h-40 overflow-y-auto">
                  {listsLoading ? (
                    <p className="text-xs text-gray-500 px-1 py-2">Loading lists…</p>
                  ) : lists.length === 0 ? (
                    <p className="text-xs text-gray-500 px-1 py-2">
                      No lists yet. Create one below or from My Portfolio.
                    </p>
                  ) : (
                    <ul className="space-y-1">
                      {lists.map((list) => (
                        <li key={list.id}>
                          <label className="flex items-center gap-2 cursor-pointer text-sm px-1 py-1">
                            <input
                              type="checkbox"
                              checked={selectedListIds.includes(list.id)}
                              onChange={() => toggleList(list.id)}
                              disabled={submitting}
                              className="rounded"
                            />
                            <span className="truncate text-gray-800">{list.label}</span>
                          </label>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </label>

          <label className="flex items-start gap-3 p-3 border border-gray-200 rounded-lg cursor-pointer hover:bg-gray-50">
            <input
              type="radio"
              name="bulk_action"
              checked={mode === "new_list"}
              onChange={() => setMode("new_list")}
              disabled={submitting}
              className="mt-0.5"
            />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-900">Create new list</p>
              <p className="text-xs text-gray-500 mt-0.5">
                Create a list and add all of them to it.
              </p>
              {mode === "new_list" && canKeepSynced && (
                <label className="mt-3 flex items-center gap-2 text-sm text-gray-800">
                  <input
                    type="checkbox"
                    checked={keepSynced}
                    onChange={(e) => setKeepSynced(e.target.checked)}
                    disabled={submitting}
                    className="rounded"
                  />
                  Keep this list updated
                  <span className="text-xs text-gray-500">
                    (new matching {plural} are added automatically)
                  </span>
                </label>
              )}
              {mode === "new_list" && (
                <input
                  type="text"
                  value={newListName}
                  onChange={(e) => setNewListName(e.target.value)}
                  placeholder="List name…"
                  disabled={submitting}
                  className="mt-3 w-full px-3 py-2 text-sm border border-gray-300 rounded-lg outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-400"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && canSubmit) void handleSubmit();
                  }}
                />
              )}
            </div>
          </label>
        </div>

        {confirmLarge && (
          <div className="mb-4 p-3 rounded-lg border border-amber-200 bg-amber-50 text-sm text-amber-900">
            This will add {pendingIds.length.toLocaleString()} {plural}. Continue?
          </div>
        )}

        {submitting && progress && progress.total > 0 && (
          <div className="mb-4">
            <div className="flex justify-between text-xs text-gray-500 mb-1">
              <span>Processing…</span>
              <span>
                {progress.done}/{progress.total}
              </span>
            </div>
            <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-600 transition-all duration-200"
                style={{
                  width: `${Math.round((progress.done / progress.total) * 100)}%`,
                }}
              />
            </div>
          </div>
        )}

        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="px-4 py-2 text-sm text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              if (confirmLarge) {
                void runAdd(
                  pendingIds,
                  mode === "follow"
                    ? { mode: "follow" }
                    : mode === "existing_lists"
                    ? { mode: "lists", listIds: selectedListIds }
                    : { mode: "new_list", name: newListName.trim() }
                );
              } else {
                void handleSubmit();
              }
            }}
            disabled={submitting || (!canSubmit && !confirmLarge)}
            className="px-4 py-2 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {submitting ? "Adding…" : "Confirm"}
          </button>
        </div>
      </div>
    </div>
  );
}
