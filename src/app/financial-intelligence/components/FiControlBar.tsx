"use client";

import React, { useEffect, useRef, useState } from "react";
import type { FilterDef, FilterState } from "@/app/financials-tsx/types";
import { FIN_FILTER_DEFS } from "@/app/financials-tsx/financials-data";
import {
  searchFiCompanies,
  type FiCompanySearchHit,
} from "@/lib/financialIntelligence/apiClient";
import {
  FI_SOURCE_TYPES_UI_ORDER,
  SOURCE_TYPE_DESCRIPTIONS,
  sourceTypeColor,
} from "@/lib/financialIntelligence/sourceTypes";
import type { FiMetricSourceType } from "@/lib/financialIntelligence/types";
import {
  ListViewEnumEditor,
  ListViewRangeEditor,
} from "@/components/filters/ListViewFilterEditors";
import { AnchoredPopover } from "@/components/filters/AnchoredPopover";
import { SourceTypeDot } from "./SourceTypeValue";
import { FiFilterPicker } from "./FiFilterPicker";
import { CompanyAvatar } from "@/components/CompanyAvatar";
import { resolveSectorFilterChipLabel } from "@/lib/financialIntelligence/sectorFilters";
import { getFilterChipColor } from "@/lib/filterChipColors";
import type { FiPeerAggregateMode, FiSecondarySectorLookup, FiSectorLookup } from "@/lib/financialIntelligence/types";
import { usePlatformCurrency } from "@/components/providers/PlatformCurrencyProvider";
import {
  formatFilterCurrencyValue,
  getCurrencySymbol,
} from "@/lib/filterCurrencyFormat";

export interface FiIdOption {
  id: number;
  name: string;
}

/** @deprecated Use FiIdOption */
export type FiCountryOption = FiIdOption;

const ID_FILTER_IDS = new Set(["country"]);

const FILTER_BAR_CSS = `
  .fi-control-root { font-family: var(--font-sans); }
  .fi-control-root .ax-eyebrow {
    font-size: 11px; font-weight: 600;
    letter-spacing: 0.04em; text-transform: uppercase;
    color: var(--fg-3);
  }
`;

const API_FILTER_IDS = new Set([
  "region",
  "country",
  "primary_sector",
  "secondary_sector",
  "revenue",
  "ev",
  "ebitda_margin",
]);

function isUnboundedMax(max: number | undefined): boolean {
  if (max === undefined) return false;
  return max >= 999999 || max >= 1e15 || max === Number.MAX_SAFE_INTEGER;
}

function formatRangeValue(
  v: { min?: number; max?: number } | null | undefined,
  unit?: string,
  currencySymbol = "$"
): string {
  if (!v) return "";
  const fmt = (n: number) => formatFilterCurrencyValue(n, unit, currencySymbol);
  if (v.min !== undefined && v.max !== undefined) {
    if (isUnboundedMax(v.max)) return `${fmt(v.min)} – no limit`;
    return `${fmt(v.min)}–${fmt(v.max)}`;
  }
  if (v.min !== undefined) return `≥ ${fmt(v.min)}`;
  if (v.max !== undefined) return `≤ ${fmt(v.max)}`;
  return "";
}

function summarize(
  def: FilterDef,
  value: unknown,
  countryOptions: FiIdOption[] = [],
  regionOptions: FiIdOption[] = [],
  currencySymbol = "$"
): string {
  if (value == null) return "";
  if (ID_FILTER_IDS.has(def.id) && Array.isArray(value)) {
    const options = def.id === "country" ? countryOptions : regionOptions;
    const labels = value
      .map((item) => options.find((c) => c.id === Number(item))?.name)
      .filter(Boolean) as string[];
    if (labels.length === 0) return "";
    if (labels.length === 1) return labels[0];
    return `${labels[0]} +${labels.length - 1}`;
  }
  if (def.editor === "enum") {
    if (!Array.isArray(value) || value.length === 0) return "";
    if (value.length === 1) return String(value[0]);
    return `${String(value[0])} +${value.length - 1}`;
  }
  if (def.editor === "range") {
    return formatRangeValue(value as { min?: number; max?: number }, def.unit, currencySymbol);
  }
  return String(value);
}

function FilterChip({
  def,
  value,
  onEdit,
  onRemove,
  countryOptions = [],
  regionOptions = [],
  primarySectors = [],
  secondarySectors = [],
}: {
  def: FilterDef;
  value: unknown;
  onEdit: () => void;
  onRemove: () => void;
  countryOptions?: FiIdOption[];
  regionOptions?: FiIdOption[];
  primarySectors?: FiSectorLookup[];
  secondarySectors?: FiSecondarySectorLookup[];
}) {
  const [hover, setHover] = useState(false);
  const { currency } = usePlatformCurrency();
  const currencySymbol = getCurrencySymbol(currency);
  const summary = summarize(def, value, countryOptions, regionOptions, currencySymbol);
  const tone = getFilterChipColor(def.id);
  const chipLabel =
    def.id === "primary_sector" || def.id === "secondary_sector"
      ? resolveSectorFilterChipLabel({ id: def.id, value: value as FilterState["value"] }, {
          primarySectors,
          secondarySectors,
        })
      : def.label;

  return (
    <span
      onClick={onEdit}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 7,
        background: tone.bg,
        border: `1px solid ${tone.border}`,
        borderRadius: 999,
        fontSize: 12.5,
        fontFamily: "var(--font-sans)",
        cursor: "pointer",
        userSelect: "none",
        height: 30,
        padding: "0 6px 0 12px",
        transition: "box-shadow 120ms",
        boxShadow: hover ? "0 1px 2px rgba(17,22,29,0.08)" : "none",
      }}
    >
      <span
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 6,
          color: tone.fg,
          fontWeight: 600,
        }}
      >
        <span>{chipLabel}</span>
        <span style={{ color: tone.fg, fontWeight: 800 }}>{summary}</span>
      </span>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onRemove();
        }}
        aria-label={`Remove ${def.label} filter`}
        style={{
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          width: 18,
          height: 18,
          flexShrink: 0,
          padding: 0,
          border: "none",
          borderRadius: "50%",
          background: hover ? tone.fg : "var(--t-panel)",
          cursor: "pointer",
          color: hover ? "#fff" : tone.fg,
          transition: "background 120ms, color 120ms",
        }}
      >
        <svg width="10" height="10" viewBox="0 0 12 12" fill="none">
          <path
            d="M3 3l6 6M9 3l-6 6"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      </button>
    </span>
  );
}

function CompanySearchPanel({
  query,
  onQueryChange,
  results,
  onPick,
  placeholder = "Search companies…",
  inputRef,
  showClearTarget,
  onClearTarget,
}: {
  query: string;
  onQueryChange: (query: string) => void;
  results: FiCompanySearchHit[];
  onPick: (item: FiCompanySearchHit) => void;
  placeholder?: string;
  inputRef?: React.Ref<HTMLInputElement>;
  showClearTarget?: boolean;
  onClearTarget?: () => void;
}) {
  return (
    <>
      <div style={{ position: "relative", marginBottom: 8 }}>
        <span
          style={{
            position: "absolute",
            left: 9,
            top: "50%",
            transform: "translateY(-50%)",
            lineHeight: 0,
            color: "var(--fg-4)",
          }}
        >
          <svg width="13" height="13" viewBox="0 0 16 16" fill="none">
            <circle cx="7" cy="7" r="4.75" stroke="currentColor" strokeWidth="1.4" />
            <path
              d="M10.5 10.5L13.5 13.5"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </svg>
        </span>
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder={placeholder}
          style={{
            width: "100%",
            boxSizing: "border-box",
            padding: "7px 10px 7px 30px",
            border: "1px solid var(--border-1)",
            borderRadius: "var(--r-md)",
            fontSize: "var(--fs-13)",
            fontFamily: "var(--font-sans)",
            color: "var(--fg-1)",
          }}
        />
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 1,
          maxHeight: 280,
          overflowY: "auto",
        }}
      >
        {results.length === 0 && (
          <div style={{ fontSize: 12, color: "var(--fg-4)", padding: "6px" }}>
            {query.trim().length < 2
              ? "Type at least 2 characters…"
              : "No companies match."}
          </div>
        )}
        {results.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onPick(item)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              width: "100%",
              textAlign: "left",
              padding: "6px 7px",
              border: "none",
              background: "transparent",
              borderRadius: 6,
              fontSize: "var(--fs-13)",
              color: "var(--fg-1)",
              cursor: "pointer",
              fontFamily: "var(--font-sans)",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = "var(--ax-gray-50)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = "transparent";
            }}
          >
            <CompanyAvatar name={item.name} logo={item.logo} size={18} />
            <span style={{ fontWeight: 600, flex: 1, minWidth: 0 }}>{item.name}</span>
            <svg
              width="11"
              height="11"
              viewBox="0 0 12 12"
              style={{ flexShrink: 0, color: "var(--ax-cyan-700)" }}
            >
              <path
                d="M6 2v8M2 6h8"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
          </button>
        ))}
      </div>
      {showClearTarget && onClearTarget && (
        <button
          type="button"
          onClick={onClearTarget}
          style={{
            marginTop: 8,
            width: "100%",
            padding: "6px 10px",
            border: "none",
            background: "transparent",
            color: "var(--fg-link)",
            fontSize: "var(--fs-12)",
            fontWeight: 600,
            cursor: "pointer",
            fontFamily: "var(--font-sans)",
            textAlign: "left",
          }}
        >
          Clear target
        </button>
      )}
    </>
  );
}

export interface FiControlBarProps {
  targetId: number | null;
  targetName: string | null;
  targetLogo: string | null;
  loading: boolean;
  onSelectTarget: (companyId: number, meta?: FiCompanySearchHit) => void;
  onClearTarget: () => void;
  filters: FilterState[];
  onAddFilter: (filter: FilterState) => void;
  onUpdateFilter: (filter: FilterState) => void;
  onRemoveFilter: (id: string) => void;
  primarySectorOptions: string[];
  secondarySectorOptions: string[];
  primarySectors: FiSectorLookup[];
  secondarySectors: FiSecondarySectorLookup[];
  regionOptions: FiIdOption[];
  countryOptions: FiIdOption[];
  peerCount: number;
  isDefaultMode: boolean;
  onResetToDefault: () => void;
  checkedSourceLabels: Set<FiMetricSourceType>;
  onToggleSourceLabel: (label: FiMetricSourceType) => void;
  addQuery: string;
  onAddQueryChange: (query: string) => void;
  addResults: FiCompanySearchHit[];
  onAddCompany: (companyId: number) => void;
  peerAggregateMode: FiPeerAggregateMode;
  onPeerAggregateModeChange: (mode: FiPeerAggregateMode) => void;
}

export function FiControlBar({
  targetId,
  targetName,
  targetLogo,
  loading,
  onSelectTarget,
  onClearTarget,
  filters,
  onAddFilter,
  onUpdateFilter,
  onRemoveFilter,
  primarySectorOptions,
  secondarySectorOptions,
  primarySectors,
  secondarySectors,
  regionOptions,
  countryOptions,
  peerCount,
  isDefaultMode,
  onResetToDefault,
  checkedSourceLabels,
  onToggleSourceLabel,
  addQuery,
  onAddQueryChange,
  addResults,
  onAddCompany,
  peerAggregateMode,
  onPeerAggregateModeChange,
}: FiControlBarProps) {
  const [targetPickerOpen, setTargetPickerOpen] = useState(false);
  const [targetSearchQuery, setTargetSearchQuery] = useState("");
  const [targetSearchResults, setTargetSearchResults] = useState<FiCompanySearchHit[]>([]);
  const [addFilterOpen, setAddFilterOpen] = useState(false);
  const [addCompanyOpen, setAddCompanyOpen] = useState(false);
  const [editingFilterId, setEditingFilterId] = useState<string | null>(null);
  const [pendingDef, setPendingDef] = useState<FilterDef | null>(null);

  const targetPickerRef = useRef<HTMLButtonElement>(null);
  const targetSearchInputRef = useRef<HTMLInputElement>(null);
  const addFilterRef = useRef<HTMLButtonElement>(null);
  const addCompanyRef = useRef<HTMLButtonElement>(null);
  const addCompanyInputRef = useRef<HTMLInputElement>(null);
  const chipRefs = useRef<Record<string, HTMLSpanElement | null>>({});
  const editingAnchorRef = useRef<HTMLElement | null>(null);

  const availableDefs = FIN_FILTER_DEFS.filter(
    (def) => API_FILTER_IDS.has(def.id) && !filters.some((f) => f.id === def.id)
  );
  const pendingDefResolved = pendingDef;
  const editingFilter = filters.find((f) => f.id === editingFilterId);
  const editingDef = editingFilter
    ? FIN_FILTER_DEFS.find((d) => d.id === editingFilter.id)
    : null;

  const filterOptionCounts: Partial<Record<string, number>> = {
    region: regionOptions.length,
    country: countryOptions.length,
    primary_sector: primarySectorOptions.length,
    secondary_sector: secondarySectorOptions.length,
  };

  const renderFilterEditor = (
    def: FilterDef,
    onApply: (value: FilterState["value"]) => void,
    options?: {
      initial?: FilterState["value"];
      onBack?: () => void;
      onRemove?: () => void;
      onDismiss?: () => void;
    }
  ) => {
    const dismiss = options?.onDismiss ?? (() => {});

    if (ID_FILTER_IDS.has(def.id)) {
      // Same name-based enum editor as the Companies filters; picked names are
      // mapped back to ids because the benchmark API filters by country id.
      const idOptions = idOptionsForDef(def);
      const initialNames = initialIdFilterValues(options?.initial)
        .map((id) => idOptions.find((o) => o.id === id)?.name)
        .filter((n): n is string => Boolean(n));
      return (
        <ListViewEnumEditor
          key={`${def.id}-${initialNames.join(",")}`}
          def={def}
          options={idOptions.map((o) => o.name)}
          value={initialNames}
          onApply={(names) =>
            onApply(
              names
                .map((n) => idOptions.find((o) => o.name === n)?.id)
                .filter((id): id is number => id != null)
            )
          }
          onBack={options?.onBack}
          onRemove={options?.onRemove}
          onDismiss={dismiss}
        />
      );
    }
    if (def.editor === "enum") {
      const initialValues = Array.isArray(options?.initial)
        ? (options.initial as string[])
        : [];
      return (
        <ListViewEnumEditor
          key={`${def.id}-${initialValues.join(",")}`}
          def={def}
          options={optionsForDef(def)}
          value={initialValues}
          onApply={(values) => onApply(values)}
          onBack={options?.onBack}
          onRemove={options?.onRemove}
          onDismiss={dismiss}
        />
      );
    }
    const initialRange =
      typeof options?.initial === "object" &&
      options.initial != null &&
      !Array.isArray(options.initial)
        ? (options.initial as { min?: number; max?: number })
        : null;

    return (
      <ListViewRangeEditor
        key={`${def.id}-${initialRange?.min ?? "x"}-${initialRange?.max ?? "x"}`}
        def={def}
        value={initialRange}
        onApply={(value) => {
          if (value) onApply(value);
        }}
        onBack={options?.onBack}
        onRemove={options?.onRemove}
        onDismiss={dismiss}
      />
    );
  };

  const optionsForDef = (def: FilterDef): string[] => {
    switch (def.id) {
      case "region":
        return regionOptions.map((option) => option.name);
      case "primary_sector":
        return primarySectorOptions;
      case "secondary_sector":
        return secondarySectorOptions;
      default:
        return def.options ?? [];
    }
  };

  const idOptionsForDef = (def: FilterDef): FiIdOption[] => {
    if (def.id !== "country") return [];
    // Defensive: de-dupe by id and drop invalid ids so a single click can't
    // ever end up "matching" (and visually checking) more than one option.
    const seen = new Set<number>();
    const deduped: FiIdOption[] = [];
    for (const option of countryOptions) {
      const id = Number(option.id);
      if (!Number.isFinite(id) || id <= 0 || seen.has(id)) continue;
      seen.add(id);
      deduped.push({ id, name: option.name });
    }
    return deduped;
  };

  const initialIdFilterValues = (value: unknown): number[] => {
    if (!Array.isArray(value)) return [];
    return value
      .map((item) => Number(item))
      .filter((n) => Number.isFinite(n) && n > 0);
  };

  useEffect(() => {
    if (targetSearchQuery.trim().length < 2) {
      setTargetSearchResults([]);
      return;
    }
    const timer = window.setTimeout(async () => {
      const items = await searchFiCompanies(targetSearchQuery);
      setTargetSearchResults(items);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [targetSearchQuery]);

  useEffect(() => {
    if (targetPickerOpen) {
      const t = window.setTimeout(() => targetSearchInputRef.current?.focus(), 0);
      return () => window.clearTimeout(t);
    }
    setTargetSearchQuery("");
    setTargetSearchResults([]);
  }, [targetPickerOpen]);

  useEffect(() => {
    if (addCompanyOpen) {
      const t = window.setTimeout(() => addCompanyInputRef.current?.focus(), 0);
      return () => window.clearTimeout(t);
    }
  }, [addCompanyOpen]);

  return (
    <div className="fi-control-root" style={{ marginBottom: 16 }}>
      <style>{FILTER_BAR_CSS}</style>
      <div
        style={{
          background: "var(--t-panel)",
          border: "1px solid var(--border-1)",
          borderRadius: "var(--r-lg)",
          padding: 12,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 10,
          }}
        >
          <span className="ax-eyebrow">Target</span>

          <button
            ref={targetPickerRef}
            type="button"
            disabled={loading}
            onClick={() => setTargetPickerOpen((v) => !v)}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              padding: "5px 12px 5px 6px",
              background: targetId ? "var(--ax-cyan-50)" : "var(--t-panel)",
              border: `1px solid ${targetId ? "var(--border-brand)" : "var(--border-2)"}`,
              borderRadius: 999,
              cursor: loading ? "default" : "pointer",
              fontFamily: "var(--font-sans)",
              height: 38,
              opacity: loading ? 0.7 : 1,
            }}
          >
            {targetId && targetName ? (
              <>
                <CompanyAvatar name={targetName} logo={targetLogo} />
                <span
                  style={{
                    fontWeight: 700,
                    fontSize: "var(--fs-14)",
                    color: "var(--fg-1)",
                  }}
                >
                  {targetName}
                </span>
              </>
            ) : (
              <span style={{ fontSize: "var(--fs-13)", color: "var(--fg-3)", fontWeight: 500 }}>
                Search companies…
              </span>
            )}
            <svg width="10" height="10" viewBox="0 0 12 12">
              <path
                d="M3 5l3 3 3-3"
                stroke="var(--fg-3)"
                strokeWidth="1.5"
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>

          {targetPickerOpen && (
            <AnchoredPopover
              dismissOnScroll
              anchorRef={targetPickerRef}
              onDismiss={() => setTargetPickerOpen(false)}
              width={300}
              offset={6}
              style={{
                background: "var(--t-panel)",
                border: "1px solid var(--border-1)",
                borderRadius: "var(--r-lg)",
                boxShadow: "var(--shadow-popover)",
                padding: 10,
              }}
            >
              <CompanySearchPanel
                inputRef={targetSearchInputRef}
                query={targetSearchQuery}
                onQueryChange={setTargetSearchQuery}
                results={targetSearchResults}
                placeholder="Search companies…"
                showClearTarget={Boolean(targetId)}
                onClearTarget={() => {
                  onClearTarget();
                  setTargetPickerOpen(false);
                }}
                onPick={(item) => {
                  onSelectTarget(item.id, item);
                  setTargetPickerOpen(false);
                }}
              />
            </AnchoredPopover>
          )}

          {targetId && (
            <>
              <span
                style={{
                  width: 1,
                  height: 20,
                  background: "var(--border-1)",
                  margin: "0 2px",
                }}
              />

              <span className="ax-eyebrow">Peer set</span>

              {filters.map((filter) => {
                const def = FIN_FILTER_DEFS.find((d) => d.id === filter.id);
                if (!def) return null;
                return (
                  <span
                    key={filter.id}
                    ref={(el) => {
                      chipRefs.current[filter.id] = el;
                    }}
                  >
                    <FilterChip
                      def={def}
                      value={filter.value}
                      countryOptions={countryOptions}
                      regionOptions={regionOptions}
                      primarySectors={primarySectors}
                      secondarySectors={secondarySectors}
                      onEdit={() => {
                        editingAnchorRef.current = chipRefs.current[filter.id];
                        setEditingFilterId(filter.id);
                      }}
                      onRemove={() => onRemoveFilter(filter.id)}
                    />
                  </span>
                );
              })}

              {editingFilterId && editingFilter && editingDef && (
                <AnchoredPopover
              dismissOnScroll
                  anchorRef={editingAnchorRef}
                  onDismiss={() => setEditingFilterId(null)}
                  bare
                  offset={6}
                >
                  {renderFilterEditor(
                    editingDef,
                    (value) => {
                      onUpdateFilter({ id: editingFilter.id, value });
                      setEditingFilterId(null);
                    },
                    {
                      initial: editingFilter.value,
                      onRemove: () => {
                        onRemoveFilter(editingFilter.id);
                        setEditingFilterId(null);
                      },
                      onDismiss: () => setEditingFilterId(null),
                    }
                  )}
                </AnchoredPopover>
              )}

              <button
                ref={addFilterRef}
                type="button"
                onClick={() => {
                  setAddFilterOpen((v) => !v);
                  setPendingDef(null);
                }}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "0 15px",
                  background: addFilterOpen ? "var(--ax-cyan-50)" : "var(--t-panel)",
                  border: `1px dashed ${addFilterOpen ? "var(--border-brand)" : "var(--border-2)"}`,
                  borderRadius: 999,
                  cursor: "pointer",
                  fontSize: "var(--fs-13)",
                  color: addFilterOpen ? "var(--ax-cyan-700)" : "var(--fg-2)",
                  fontWeight: 600,
                  fontFamily: "var(--font-sans)",
                  height: 38,
                }}
              >
                <svg width="11" height="11" viewBox="0 0 12 12">
                  <path
                    d="M6 2v8M2 6h8"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                </svg>
                Add filter
              </button>

              {addFilterOpen && (
                <FiFilterPicker
                  anchorRef={addFilterRef}
                  onDismiss={() => {
                    setAddFilterOpen(false);
                    setPendingDef(null);
                  }}
                  availableDefs={availableDefs}
                  activeDef={pendingDefResolved}
                  onPickDef={setPendingDef}
                  optionCounts={filterOptionCounts}
                  editorContent={
                    pendingDefResolved
                      ? renderFilterEditor(
                          pendingDefResolved,
                          (value) => {
                            onAddFilter({ id: pendingDefResolved.id, value });
                            setAddFilterOpen(false);
                            setPendingDef(null);
                          },
                          {
                            onBack: () => setPendingDef(null),
                            onDismiss: () => {
                              setAddFilterOpen(false);
                              setPendingDef(null);
                            },
                          }
                        )
                      : undefined
                  }
                />
              )}

              <button
                ref={addCompanyRef}
                type="button"
                onClick={() => setAddCompanyOpen((v) => !v)}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "0 15px",
                  background: "var(--ax-cyan-50)",
                  border: "1px solid var(--border-brand)",
                  borderRadius: 999,
                  cursor: "pointer",
                  fontSize: "var(--fs-13)",
                  color: "var(--ax-cyan-700)",
                  fontWeight: 600,
                  fontFamily: "var(--font-sans)",
                  height: 38,
                }}
              >
                <svg width="13" height="13" viewBox="0 0 16 16" fill="none">
                  <circle cx="6" cy="6" r="3" stroke="currentColor" strokeWidth="1.4" />
                  <path
                    d="M11.5 11.5l2.5 2.5M11.5 4.5v4M9.5 6.5h4"
                    stroke="currentColor"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                  />
                </svg>
                Add company
              </button>

              {addCompanyOpen && (
                <AnchoredPopover
              dismissOnScroll
                  anchorRef={addCompanyRef}
                  onDismiss={() => setAddCompanyOpen(false)}
                  width={300}
                  offset={6}
                  style={{
                    background: "var(--t-panel)",
                    border: "1px solid var(--border-1)",
                    borderRadius: "var(--r-lg)",
                    boxShadow: "var(--shadow-popover)",
                    padding: 10,
                  }}
                >
                  <CompanySearchPanel
                    inputRef={addCompanyInputRef}
                    query={addQuery}
                    onQueryChange={onAddQueryChange}
                    results={addResults}
                    placeholder="Search companies to add…"
                    onPick={(item) => {
                      onAddCompany(item.id);
                      onAddQueryChange("");
                    }}
                  />
                </AnchoredPopover>
              )}

              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 3,
                  padding: 3,
                  background: "var(--ax-gray-50)",
                  border: "1px solid var(--border-1)",
                  borderRadius: 999,
                  height: 38,
                  flexShrink: 0,
                }}
                title="Compare target against peer median or peer mean"
              >
                {(["median", "mean"] as const).map((mode) => {
                  const active = peerAggregateMode === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      disabled={loading || !targetId}
                      onClick={() => onPeerAggregateModeChange(mode)}
                      style={{
                        border: "none",
                        background: active ? "var(--t-panel)" : "transparent",
                        color: active ? "var(--fg-1)" : "var(--fg-3)",
                        fontSize: "var(--fs-12)",
                        fontWeight: 700,
                        height: 30,
                        padding: "0 14px",
                        borderRadius: 999,
                        cursor: loading || !targetId ? "default" : "pointer",
                        fontFamily: "var(--font-sans)",
                        boxShadow: active ? "var(--shadow-xs)" : "none",
                        textTransform: "capitalize",
                      }}
                    >
                      {mode}
                    </button>
                  );
                })}
              </div>

              <div
                style={{
                  marginLeft: "auto",
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                }}
              >
                <button
                  type="button"
                  disabled={isDefaultMode || loading}
                  onClick={onResetToDefault}
                  style={{
                    border: "none",
                    background: "transparent",
                    color: isDefaultMode ? "var(--fg-4)" : "var(--fg-link)",
                    fontSize: "var(--fs-12)",
                    fontWeight: 600,
                    cursor: isDefaultMode ? "default" : "pointer",
                    fontFamily: "var(--font-sans)",
                  }}
                >
                  Reset to default
                </button>
                <span style={{ fontSize: "var(--fs-13)", color: "var(--fg-3)" }}>
                  <strong style={{ color: "var(--fg-1)", fontWeight: 700 }}>{peerCount}</strong> peers
                </span>
              </div>
            </>
          )}
        </div>

        {targetId && (
          <div
            style={{
              marginTop: 10,
              paddingTop: 10,
              borderTop: "1px solid var(--ax-gray-100)",
            }}
          >
            <div
              className="ax-eyebrow"
              style={{ marginBottom: 10 }}
            >
              Data source
            </div>
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 10,
              }}
            >
              {FI_SOURCE_TYPES_UI_ORDER.map((label) => {
                  const checked = checkedSourceLabels.has(label);
                  const disabled = loading || (checked && checkedSourceLabels.size <= 1);
                  const color = sourceTypeColor(label);
                  return (
                    <label
                      key={label}
                      style={{
                        display: "flex",
                        alignItems: "flex-start",
                        gap: 10,
                        padding: "12px 14px",
                        borderRadius: "var(--r-lg)",
                        border: "1px solid var(--border-1)",
                        boxShadow: "var(--shadow-sm)",
                        background: "var(--t-panel)",
                        cursor: disabled ? "default" : "pointer",
                        opacity: !checked ? 0.55 : 1,
                        minWidth: 200,
                        flex: "1 1 200px",
                        maxWidth: 320,
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={disabled}
                        onChange={() => onToggleSourceLabel(label)}
                        style={{
                          marginTop: 3,
                          accentColor: color,
                          flexShrink: 0,
                        }}
                      />
                      <span style={{ minWidth: 0 }}>
                        <span
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 7,
                            fontSize: "var(--fs-13)",
                            fontWeight: 600,
                            color: "var(--fg-1)",
                          }}
                        >
                          <SourceTypeDot type={label} size={8} />
                          {label}
                        </span>
                        <span
                          style={{
                            display: "block",
                            marginTop: 3,
                            fontSize: 11,
                            lineHeight: 1.35,
                            color: "var(--fg-3)",
                          }}
                        >
                          {SOURCE_TYPE_DESCRIPTIONS[label]}
                        </span>
                      </span>
                    </label>
                  );
                })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
